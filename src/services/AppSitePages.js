import { App } from 'eitri-shopping-vtex-shared'
import { openEitriApp } from './NavigationService'

// Apps que renderizam as páginas do próprio site (Deco v8: a home do app lê a release do Studio e
// abre qualquer path do site). Com `"sitePages": { "enabled": true }` na remote config (mesmo formato
// do `awin`), o resolver não tenta adivinhar a vitrine: entrega a URL do site para a home
// (`initParams.deeplink`), que já sabe abrir página, PDP, busca, conta, carrinho ou navegador.
// `deeplinkResolver.sitePages: "app"` (formato da 1.7.0 em review) segue aceito. Sem a chave nada muda.
export const appRendersSitePages = () => {
	const configs = App?.configs
	return configs?.sitePages?.enabled === true || configs?.deeplinkResolver?.sitePages === 'app'
}

const siteOrigin = () => {
	const host = App?.configs?.providerInfo?.host || App?.configs?.providerInfo?.domain
	if (typeof host !== 'string' || !host.trim()) return null
	const origin = host.trim().replace(/\/+$/, '')
	return /^https?:\/\//i.test(origin) ? origin : `https://${origin}`
}

const hostOf = url =>
	String(url)
		.replace(/^https?:\/\//i, '')
		.replace(/^www\./i, '')
		.split(/[/?#]/)[0]
		.toLowerCase()

const jsonFilters = value => {
	try {
		const parsed = JSON.parse(value)
		return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
	} catch (e) {
		return {}
	}
}

// Query do link por esquema na convenção do site: `filter`/`filters` em JSON (doc da Eitri,
// `{"cor":"preta"}`) vira `filter.cor=preta`; `filter.<chave>`, `order`/`O`/`sort` e UTMs seguem como
// estão; `title` sai (a página do site tem o próprio título).
export const siteListingQuery = params => {
	const output = new URLSearchParams()
	// `#fragmento` não é parâmetro: sem o corte ele grudava no último valor (`order=X#y`).
	for (const [key, value] of new URLSearchParams(String(params || '').split('#')[0]).entries()) {
		if (key === 'filter' || key === 'filters') {
			for (const [facet, values] of Object.entries(jsonFilters(value))) {
				for (const item of [].concat(values)) {
					if (item !== null && item !== undefined && String(item) !== '') output.append(`filter.${facet}`, String(item))
				}
			}
		} else if (key !== 'title') {
			output.append(key, value)
		}
	}
	return output.toString()
}

// Abre `<origem do site>/<path>?<query>` na home do app.
export const openAppSitePath = (path, params) => {
	// Push com a URL inteira no `value` (`https://www.loja.com.br/corrida`): mesma regra do link http.
	if (/^https?:\/\//i.test(String(path || ''))) {
		const query = siteListingQuery(params)
		return resolveDeeplinkToAppSitePage(`${path}${query ? `?${query}` : ''}`)
	}
	const origin = siteOrigin()
	const cleanPath = String(path || '')
		.split('#')[0]
		.replace(/^\/+|\/+$/g, '')
	if (!origin || !cleanPath) return false
	const query = siteListingQuery(params)
	openEitriApp('home', { deeplink: `${origin}/${cleanPath}${query ? `?${query}` : ''}` })
	return true
}

// URL http do domínio da loja: vai inteira para a home. Outro domínio segue o pipeline (navegador).
export const resolveDeeplinkToAppSitePage = deeplink => {
	if (!appRendersSitePages() || typeof deeplink !== 'string' || !deeplink) return false
	const origin = siteOrigin()
	const url = /^https?:\/\//i.test(deeplink) ? deeplink : `https://${deeplink}`
	if (!origin || hostOf(url) !== hostOf(origin)) return false
	openEitriApp('home', { deeplink: url })
	return true
}

// Esquema `category/<path>` e `landingpage/<nome>` viram o path do site.
export const resolveAppSiteScheme = (deeplink, params) => {
	if (!appRendersSitePages() || typeof deeplink !== 'string') return false
	const match = /^(category|landingpage)\/(.+)$/i.exec(deeplink)
	return match ? openAppSitePath(match[2], params) : false
}

// Último recurso do esquema: um path sem prefixo conhecido (ex.: `app://lancamentos`) é página do site.
// Vem antes do resolveCmsLandingPage: nesses apps as landing pages são páginas do site, não do CMS da VTEX.
export const resolveAppSiteFallback = (deeplink, params) => {
	// `app://?utm_source=x` chega com a query no lugar do path: não é página.
	if (!appRendersSitePages() || typeof deeplink !== 'string' || deeplink.includes('=')) return false
	return openAppSitePath(deeplink, params)
}
