import Eitri from 'eitri-bifrost'
import { closeEitriApp, navigateHome, navigateSearch, navigateToCategory, openProductBySlug } from './NavigationService'
import { appRendersSitePages, openAppSitePath } from './AppSitePages'

// `value` da ação category: path do site, com a query (`?`) ou os parâmetros extras da push (`&`).
const openCategoryAsSitePage = value => {
	const [path, ...query] = String(value || '').split(/[?&]/)
	return openAppSitePath(path, query.join('&'))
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
				if (!appRendersSitePages() || !openCategoryAsSitePage(value)) navigateToCategory(value, title)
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
