import { SITE } from './site';

const abs = (path: string) => new URL(path, SITE.url).href;

export const organizationLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  email: SITE.email,
  foundingDate: '2026',
  knowsAbout: ['Food truck costs', 'Mobile food permits', 'Food truck startup costs'],
});

export const websiteLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  inLanguage: 'en-US',
  publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url },
});

export const webApplicationLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Food Truck Startup Cost Calculator',
  url: `${SITE.url}/#calculator`,
  description:
    'Estimate food truck startup costs by build type, menu, state, and commissary access. Calculates monthly fixed costs and daily break-even volume.',
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'Any',
  browserRequirements: 'Requires JavaScript for interactive estimates. Static cost ranges are available without it.',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  featureList: [
    'Startup cost range by build type',
    'One-time cost breakdown',
    'Monthly fixed cost range',
    'Daily break-even volume',
    'Shareable result links',
  ],
  publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url },
});

export const webPageLd = (input: {
  type?: 'WebPage' | 'AboutPage' | 'ContactPage' | 'PrivacyPolicy';
  name: string;
  description: string;
  path: string;
}) => ({
  '@context': 'https://schema.org',
  '@type': input.type ?? 'WebPage',
  name: input.name,
  description: input.description,
  url: abs(input.path),
  inLanguage: 'en-US',
  isPartOf: { '@type': 'WebSite', name: SITE.name, url: SITE.url },
  publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url },
});

export const articleLd = (input: {
  headline: string;
  description: string;
  path: string;
  image: string;
  section?: string;
}) => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: input.headline,
  description: input.description,
  mainEntityOfPage: { '@type': 'WebPage', '@id': abs(input.path) },
  image: [`${SITE.url}${input.image}`],
  datePublished: '2026-12-03',
  dateModified: SITE.lastUpdated,
  inLanguage: 'en-US',
  articleSection: input.section ?? 'Food truck costs',
  author: { '@type': 'Organization', name: SITE.name, url: SITE.url },
  publisher: {
    '@type': 'Organization',
    name: SITE.name,
    url: SITE.url,
    logo: { '@type': 'ImageObject', url: `${SITE.url}/favicon.svg` },
  },
});

export const faqLd = (items: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
});

export const breadcrumbLd = (items: { href?: string; label: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.label,
    ...(item.href ? { item: abs(item.href) } : {}),
  })),
});

export const datasetLd = (input: {
  name: string;
  description: string;
  path: string;
  sourceOrganizations: string[];
}) => ({
  '@context': 'https://schema.org',
  '@type': 'Dataset',
  name: input.name,
  description: input.description,
  url: abs(input.path),
  temporalCoverage: '2026',
  inLanguage: 'en-US',
  isAccessibleForFree: true,
  license: 'https://creativecommons.org/licenses/by/4.0/',
  creator: { '@type': 'Organization', name: SITE.name, url: SITE.url },
  publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url },
  sourceOrganization: input.sourceOrganizations.map((name) => ({ '@type': 'Organization', name })),
  variableMeasured: [
    'State mobile food permit fee',
    'Licensing agency',
    'Renewal period',
    'Verification date',
  ],
  dateModified: SITE.lastUpdated,
});
