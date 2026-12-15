import Eitri from 'eitri-bifrost'
import { App, Vtex } from 'eitri-shopping-vtex-shared'
import { deeplinkActionsExecutor } from '../services/NotificationDeepLinkService'
import { resolveDeeplinkPath } from '../services/DeeplinkResolver'
import { resolveUriDeeplinkScheme } from '../services/UriDeeplinkSchemeResolver'
import { closeEitriApp } from '@/services/NavigationService'
import { nextUtmParams, organicCampaignDetails } from '../services/UtmService'

const ORGANIC_CAMPAIGN_DELAY_MS = 600
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

export default function Home(props) {
	useEffect(() => {
		startHome()
	}, [])

	const startHome = async () => {
		await loadConfigs()
		await resolveContent()
	}

	const loadConfigs = async () => {
		try {
			await App.tryAutoConfigure({ verbose: false })
		} catch (error) {
			console.error('Erro ao buscar configurações', error)
		}
	}

	const resolveContent = async () => {
		try {
			const startParams = await Eitri.getInitializationInfos()

			if (!startParams) {
				closeEitriApp()
				return
			}

			await processStartParams(startParams)
		} catch (error) {
			console.error('Erro ao resolver parâmetros de inicialização:', error)
			closeEitriApp()
		}
	}

	// Push/ação (action + value): UTMs vêm nos parâmetros de inicialização. Passa
	// pela mesma regra last click dos links (zera o que a campanha nova não traz).
	// Sem referrer: push não é visita vinda de site, e o referrer do processo
	// pode ser de um link antigo.
	async function resolveDeeplinkUtmParams(startParams) {
		const queryString = new URLSearchParams(
			Object.entries(startParams)
				.filter(([key]) => key.startsWith('utm_') || key.startsWith('utmi_'))
				.map(([key, value]) => [key, String(value)])
		).toString()
		if (!queryString) return
		const stored = (await Vtex.customer.getUtmParams()) || {}
		const params = nextUtmParams({ queryString, referrer: null, stored })
		if (params) await saveUtmParams(params)
	}

	function processParams(input) {
		const { action, value, title, utm, ...others } = input

		// Concatena os outros parâmetros com &
		const additionalParams = Object.entries(others)
			.map(([key, val]) => `${encodeURIComponent(key)}=${encodeURIComponent(val)}`)
			.join('&')

		const finalValue = additionalParams ? `${value}&${additionalParams}` : value

		return {
			...(action && { action }),
			value: finalValue,
			...(utm && { utm }),
			...(title && { title })
		}
	}

	const processStartParams = async startParams => {
		try {
			const { action, value, title, deeplink } = startParams
			if (deeplink) {
				if (deeplink.startsWith('http') || deeplink.startsWith('www')) {
					await resolveDeeplinkStartParams(deeplink)
					return
				} else {
					const queryParams = deeplink.split('?')[1]
					if (queryParams) {
						await resolveUtmParams(queryParams)
					}
					await resolveUriDeeplinkScheme(deeplink)
					return
				}
			}

			if (action && value) {
				await resolveDeeplinkUtmParams(startParams)

				let processedParameters = processParams(startParams)

				deeplinkActionsExecutor({
					action: processedParameters.action,
					value: processedParameters.value,
					title: processedParameters.title || ''
				})
			}

			closeEitriApp()
		} catch (error) {
			console.error('Erro ao processar os parametros de inicializacao', error)
			closeEitriApp()
		}
	}

	const resolveDeeplinkStartParams = async deeplink => {
		const [, queryParams] = deeplink?.split('?')

		try {
			await resolveUtmParams(queryParams)
		} catch (e) {
			console.error('Erro ao salvar os parâmetros UTM', e)
		}

		resolveDeeplinkPath(deeplink)
	}

	const resolveUtmParams = async queryParams => {
		const [referrer, stored] = await Promise.all([getDeeplinkReferrer(), Vtex.customer.getUtmParams()])
		const storeHost = App?.configs?.providerInfo?.host || App?.configs?.providerInfo?.domain
		const params = nextUtmParams({ queryString: queryParams, referrer, stored: stored || {}, storeHost })
		const campaign = organicCampaignDetails({ queryString: queryParams, referrer, storeHost })
		let saved = false
		try {
			if (params) saved = Boolean(await saveUtmParams(params))
		} finally {
			// O saveUtmParams avisa as abas pelo EventBus e cada uma manda o
			// campaign_details do vtex-shared (só com "ipart") logo em seguida.
			// O nosso precisa chegar depois deles, e o webview do resolver some
			// ao navegar (replace), então a espera é aqui, antes de navegar. Só
			// acontece na entrada orgânica que gravou algo (a primeira); se o
			// save falhou não houve broadcast e não há o que esperar.
			if (campaign && saved) await wait(ORGANIC_CAMPAIGN_DELAY_MS)
			logOrganicCampaign(campaign)
		}
	}

	// Entrada orgânica (sem UTM/gclid) informada ao GA4 como campanha da sessão;
	// o utmi_part sozinho não é lido pelo Firebase e a sessão cairia em (direct).
	const logOrganicCampaign = campaign => {
		if (!campaign) return
		Promise.resolve()
			.then(() => Eitri.exposedApis.fb.logEvent({ eventName: 'campaign_details', data: campaign }))
			.catch(e => console.error('Erro ao enviar a origem orgânica ao GA4', e))
	}

	// Referrer da abertura do link, exposto pelo app nativo a partir da 1.2.1.
	// Em versões antigas a função não existe e segue sem origem. O timeout evita
	// prender o usuário no "Carregando..." se o nativo não responder.
	const getDeeplinkReferrer = async () => {
		try {
			if (!Eitri.canIUse(28)) return null
			const read = async () => {
				const getReferrer = (await Eitri.modules())?.appState?.getDeeplinkReferrer
				return typeof getReferrer === 'function' ? getReferrer() : null
			}
			const timeout = new Promise(resolve => setTimeout(() => resolve(null), 1500))
			return await Promise.race([read(), timeout])
		} catch (e) {
			console.error('Erro ao obter o referrer do deeplink', e)
			return null
		}
	}

	const saveUtmParams = async params => {
		return Vtex.customer.saveUtmParams(params)
	}

	return (
		<Page className="bg-base-100">
			<View
				width="100vw"
				height="100vh"
				className="flex flex-col items-center justify-center gap-4">
				<Loading className="loading-spinner loading-lg text-primary" />
				<Text className="text-sm text-base-content/60">Carregando...</Text>
			</View>
		</Page>
	)
}
