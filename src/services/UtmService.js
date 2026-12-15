// Mesma limpeza que o site aplica às UTMs antes de irem para o pedido
// (decocms/apps-start, vtex/utils/segment.ts): tira o que não é Latin-1 e
// os caracteres / [ ] { } ( ) < > . de source, medium e campaign. Sem isso o
// app grava "n.mvcon.%5BMonteCarlo%5D..." e o site "nmvconMonteCarlo...", e a
// mesma campanha aparece com dois nomes no relatório de pedidos.
const SITE_SANITIZED_KEYS = ['utm_source', 'utm_medium', 'utm_campaign']

const sanitize = value => value.replace(/[^\x00-\xFF]/g, '').replace(/[/[\]{}()<>.]/g, '')

export const sanitizeUtmParams = params => {
	const result = {}
	for (const [key, value] of Object.entries(params || {})) {
		result[key] = SITE_SANITIZED_KEYS.includes(key) && typeof value === 'string' ? sanitize(value) : value
	}
	return result
}

// Lê as UTMs da query do link já decodificadas (%5B → [, + → espaço), como o
// navegador faz no site. O awc da Awin vira utm_campaign (formato esperado pelo
// checkout em awinService.js).
export const extractUtmParams = queryString => {
	const params = new URLSearchParams((queryString || '').split('#')[0])
	const utm = {}
	for (const [key, value] of params) {
		if (key.startsWith('utm')) utm[key] = value
	}
	const awc = params.get('awc')
	if (awc) utm.utm_campaign = awc
	return sanitizeUtmParams(utm)
}

// ---------------------------------------------------------------------------
// Atribuição last click (definido com o time de SEO/Mídia, 12/2026): cada
// entrada nova substitui a anterior. Entrada = link com utm_source, gclid ou
// gbraid, ou referrer externo (Google orgânico, Instagram...). Abertura direta
// ou link interno não apaga o que está guardado.
// - origem só vale http(s) externa; o domínio da loja (providerInfo.host, sem
//   www.) e os subdomínios dele são internos;
// - utmi_part = referrer desta entrada (ou null);
// - utm_source/medium/campaign que a entrada não traz vão como null explícito:
//   o vtex-shared monta o marketingData com {...Vtex.configs.segments, ...UTMs
//   guardadas}, e os segments (sessão VTEX) ainda têm a campanha anterior. Só
//   omitir a chave deixava o pedido com o utmSource do clique antigo (medido no
//   emulador: push guardado + Google orgânico → utmSource=push_app);
// - a validade de 30 dias vem do getUtmParams do vtex-shared (saveAt).
// Mesma regra da Home do app para a home do site, que não passa por aqui
// (eitri-shopping-monte-carlo, shared DeeplinkOriginService).
// Grava como utmi_part: o vtex-shared guarda como utm_ipart e manda utmIpart no
// marketingData; a VTEX não diferencia maiúsculas e o último campo vence, então
// vira utmiPart no pedido (testado na API de checkout).
const CAMPAIGN_ENTRY_KEYS = ['utm_source', 'gclid', 'gbraid']
const CAMPAIGN_KEYS = ['utm_source', 'utm_medium', 'utm_campaign']
const CLEARED_CAMPAIGN = Object.fromEntries(CAMPAIGN_KEYS.map(key => [key, null]))

// `www.loja.com.br`, `https://www.loja.com.br/` → `loja.com.br`.
const storeDomain = storeHost =>
	String(storeHost || '')
		.trim()
		.replace(/^https?:\/\//i, '')
		.replace(/^www\./i, '')
		.split(/[/?#:]/)[0]
		.toLowerCase()

export const isExternalOrigin = (url, storeHost) => {
	if (!url) return false
	try {
		const { protocol, hostname } = new URL(url)
		const domain = storeDomain(storeHost)
		const isInternal = Boolean(domain) && (hostname === domain || hostname.endsWith(`.${domain}`))
		return (protocol === 'http:' || protocol === 'https:') && !isInternal
	} catch (_e) {
		return false
	}
}

// O Android entrega o referrer de app como android-app://<pacote>/<esquema>/<host>
// (ex.: app do Google); vira a URL web equivalente.
export const normalizeReferrer = value => {
	const raw = typeof value === 'string' ? value : value?.referrer ?? value?.url
	if (!raw) return null
	const appReferrer = /^android-app:\/\/[^/]+\/(https?)\/(.+)$/.exec(raw)
	const url = appReferrer ? `${appReferrer[1]}://${appReferrer[2]}` : raw
	try {
		return new URL(url).href
	} catch (_e) {
		return url
	}
}

// Já guardado exatamente assim: mesma origem, campanha zerada com null
// explícito (só a chave ausente não basta, ver acima) e nada além disso.
const STORED_KEYS = ['utm_ipart', ...CAMPAIGN_KEYS]
const isAlreadyStored = (next, stored) =>
	stored.utm_ipart === next.utmi_part &&
	CAMPAIGN_KEYS.every(key => stored[key] === next[key]) &&
	!Object.entries(stored).some(([key, value]) => !STORED_KEYS.includes(key) && value)

// Devolve o que salvar no storage de UTMs, ou null quando nada muda.
export const nextUtmParams = ({ queryString, referrer, stored = {}, storeHost }) => {
	const utm = extractUtmParams(queryString)
	const params = new URLSearchParams((queryString || '').split('#')[0])
	const isCampaignEntry = CAMPAIGN_ENTRY_KEYS.some(key => params.get(key))
	const origin = normalizeReferrer(referrer)
	const externalOrigin = isExternalOrigin(origin, storeHost) ? origin : null
	const hasUtm = Object.keys(utm).length > 0

	if (isCampaignEntry || externalOrigin) {
		const next = { ...CLEARED_CAMPAIGN, ...utm, utmi_part: externalOrigin }
		// Entrada orgânica igual à guardada (ex.: voltar pelo mesmo resultado do
		// Google): não regrava. Com campanha sempre grava, o que renova a janela.
		if (!isCampaignEntry && !hasUtm && isAlreadyStored(next, stored)) return null
		return next
	}
	// Sem clique novo, mas com utm*/utmi* no link (link interno, ex.: código de
	// vendedor): mescla, sem apagar a campanha guardada (igual o site).
	if (hasUtm) return { ...stored, ...utm }
	// Direta/interna sem nada: não apaga nem renova.
	return null
}

// ---------------------------------------------------------------------------
// Origem → campanha do GA4 (Firebase campaign_details)
// O Firebase só reconhece campanha quando o link tem UTM/gclid; o utmi_part não
// é lido pelo GA4 (o campaign_details que o vtex-shared manda leva só "ipart" e
// o SDK descarta). Sem isso a entrada orgânica cai como (direct) / (none).
// Mesma regra do GA4 na web: buscador → <buscador> / organic; outro site →
// <host> / referral (rede social também: o GA4 classifica como Organic Social
// pelo source, igual na web). Vale só para a entrada atual e só quando ela não
// traz campanha (UTM, gclid ou gbraid), que o Firebase já atribui sozinho.
// Na VTEX a entrada orgânica também substitui a campanha guardada (last click,
// nextUtmParams); o GA4 atribui por sessão.
const SEARCH_ENGINES = [
	// Só a busca (google.<tld> e www.google.<tld>); sites.google.com,
	// docs.google.com etc. são páginas de terceiros e ficam como referral.
	['google', /^(www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/],
	['bing', /(^|\.)bing\.com$/],
	['yahoo', /(^|\.)yahoo\.(com|co\.jp)$/],
	['duckduckgo', /(^|\.)duckduckgo\.com$/],
	['ecosia', /(^|\.)ecosia\.org$/],
	['yandex', /(^|\.)yandex\.(com|ru)$/],
	['baidu', /(^|\.)baidu\.com$/],
	['brave', /^search\.brave\.com$/]
]

export const organicCampaignDetails = ({ queryString, referrer, storeHost }) => {
	const params = new URLSearchParams((queryString || '').split('#')[0])
	const hasCampaign = CAMPAIGN_ENTRY_KEYS.some(key => params.get(key)) || Object.keys(extractUtmParams(queryString)).length > 0
	if (hasCampaign) return null

	const origin = normalizeReferrer(referrer)
	if (!isExternalOrigin(origin, storeHost)) return null

	const hostname = new URL(origin).hostname.toLowerCase()
	const engine = SEARCH_ENGINES.find(([, pattern]) => pattern.test(hostname))
	if (engine) return { source: engine[0], medium: 'organic', campaign: '(organic)' }
	return { source: hostname.replace(/^www\./, ''), medium: 'referral', campaign: '(referral)' }
}
