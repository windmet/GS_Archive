import { uiLocale } from '../../localization/ui/UiLocaleStore.js'
import { eventTitle } from '../../presentation/EventTitle.js'

export const eventText = (source, compact = false) => eventTitle(source, uiLocale.value, compact)
