export type AffiliateSlotName = 'insurance' | 'llc' | 'pos' | 'equipment';

export interface AffiliateOffer {
  /** Visible name of the partner. Leave blank to keep the slot off the page. */
  name: string;
  /** Full URL, including any tracking parameters. Leave blank to render nothing. */
  url: string;
  /** One short sentence explaining why the offer is relevant. */
  description: string;
  /** Optional display domain, shown for transparency. */
  domain?: string;
}

/**
 * Affiliate inventory is intentionally empty. A slot only renders when both
 * `name` and `url` are filled in. Never hard-code a partner URL in a page.
 */
export const affiliates: Record<AffiliateSlotName, AffiliateOffer> = {
  insurance: { name: '', url: '', description: '' },
  llc: { name: '', url: '', description: '' },
  pos: { name: '', url: '', description: '' },
  equipment: { name: '', url: '', description: '' },
};
