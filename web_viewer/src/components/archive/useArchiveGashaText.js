import {uiLocale} from '../../localization/ui/UiLocaleStore.js'
import {translatedGashaName} from '../../presentation/GashaTitle.js'
export const gashaText=source=>translatedGashaName(source,uiLocale.value)
