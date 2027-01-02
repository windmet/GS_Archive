import { presentProducerAddressingText } from './ProducerAddressingText.js'
import { SEASONAL_SEASON_LABEL } from '../../shared/reading/ReadingCatalog.js'

// A story collection's name, shown alike by the page heading, the shell title and the breadcrumb.
// Birthday pages are named after their idol, in the reader's language, like every other page.
export function storyCollectionTitle(collection, idolName = () => '') {
  const subject = collection?.subject
  const name = subject?.kind === 'npc' ? subject.displayName : subject?.kind === 'idol' && (idolName(subject.code) || subject.displayName)
  return presentProducerAddressingText(name ? `${name} 生日档案` : collection?.title || '')
}

export function seasonalCampaignTitle(campaign) {
  return campaign ? `${campaign.year} ${SEASONAL_SEASON_LABEL[campaign.season] || campaign.season || ''}`.trim() : ''
}
