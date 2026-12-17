export interface AffiliatePartner {
  id: 'wise' | 'payoneer' | 'remitly' | 'safetywing';
  name: string;
  category: 'FX Transfers' | 'Remote Payouts' | 'Remittances' | 'Expat Insurance';
  tagline: string;
  ctaLabel: string;
  url: string;
  enabled: boolean;
}

export interface MonetizationConfig {
  adsense: {
    enabled: boolean;
    publisherId: string;
    slots: {
      topBanner: string;
      midContent: string;
      bottomBanner: string;
      sidebar: string;
    };
  };
  affiliates: {
    enabled: boolean;
    disclosure: string;
    partners: AffiliatePartner[];
  };
}

export const MONETIZATION: MonetizationConfig = {
  adsense: {
    enabled: false,
    publisherId: 'ca-pub-0000000000000000',
    slots: {
      topBanner: '1000000001',
      midContent: '1000000002',
      bottomBanner: '1000000003',
      sidebar: '1000000004',
    },
  },
  affiliates: {
    enabled: false,
    disclosure:
      'Affiliate disclosure: Some links below may earn TrueSalaryMap a commission at no extra cost to you.',
    partners: [
      {
        id: 'wise',
        name: 'Wise',
        category: 'FX Transfers',
        tagline: 'Move your salary across borders at the mid-market exchange rate with transparent low fees.',
        ctaLabel: 'Compare Wise Rates',
        url: 'https://wise.com/',
        enabled: false,
      },
      {
        id: 'payoneer',
        name: 'Payoneer',
        category: 'Remote Payouts',
        tagline: 'Receive USD, EUR, and GBP client or remote employer payouts directly into local bank accounts.',
        ctaLabel: 'Explore Payoneer',
        url: 'https://www.payoneer.com/',
        enabled: false,
      },
      {
        id: 'remitly',
        name: 'Remitly',
        category: 'Remittances',
        tagline: 'Fast international money transfers to family across MENA, South Asia, and Latin America.',
        ctaLabel: 'Check Remitly Transfers',
        url: 'https://www.remitly.com/',
        enabled: false,
      },
      {
        id: 'safetywing',
        name: 'SafetyWing',
        category: 'Expat Insurance',
        tagline: 'Flexible global medical insurance built for remote workers, expats, and digital nomads.',
        ctaLabel: 'Get a Nomad Quote',
        url: 'https://safetywing.com/',
        enabled: false,
      },
    ],
  },
};

export function getActiveAffiliates(ids?: AffiliatePartner['id'][]): AffiliatePartner[] {
  if (!MONETIZATION.affiliates.enabled) return [];
  return MONETIZATION.affiliates.partners.filter(
    (p) => p.enabled && (!ids || ids.includes(p.id))
  );
}
