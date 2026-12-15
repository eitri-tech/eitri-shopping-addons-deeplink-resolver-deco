import Eitri from 'eitri-bifrost'
import { closeEitriApp, navigateHome, navigateSearch, navigateToCategory, openProductBySlug } from './NavigationService'

// Push por ação (`action` + `value`): os demais dados da push viram query do `value` só na
// `category`, a única ação que lê query (`/calcados?map=c` + `&order=...`). UTMs (`utm_*`,
// `utmi_*`) nunca entram: já foram gravadas antes e, coladas no valor, viravam parte do termo
// (`search` com `utm_source=push` buscava "shirts&utm_source=push").
export const pushActionContent = ({ action, value, title, utm, ...others }) => {
	const extras =
		action === 'category'
			? Object.entries(others)
					.filter(([key]) => !key.startsWith('utm_') && !key.startsWith('utmi_'))
					.map(([key, val]) => `${encodeURIComponent(key)}=${encodeURIComponent(val)}`)
					.join('&')
			: ''
	return { action, value: extras ? `${value}&${extras}` : value, title: title || '' }
}

export const deeplinkActionsExecutor = content => {
	if (!content || !content.action) {
		console.error('Deeplink action inválida ou ausente:', content)
		return false
	}

	const { action, value, title = '' } = content

	try {
		switch (action) {
			case 'search':
				navigateSearch(value)
				break
			case 'collection':
				navigateHome(value, title, 'productClusterIds')
				break
			case 'category':
				navigateToCategory(value, title)
				break
			case 'brand':
				navigateHome(value, title, 'brand')
				break
			case 'product':
				openProductBySlug(value)
				break
			default:
				console.error(`Unknown action type: ${action}`)
				closeEitriApp()
				return false
		}
	} catch (error) {
		console.error('Erro ao executar deeplink:', error)
		return false
	}
}
