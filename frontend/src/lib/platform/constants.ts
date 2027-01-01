import type { AddonModule, Plan, SiteSettings } from './types';

export const RESERVED_SLUGS = new Set([
  'admin','api','www','app','mail','login','register','signup','dashboard','support','help',
  'billing','checkout','cart','orders','products','seller','manage','shipping','delivery',
  'static','assets','public','cdn','assets','auth','oauth','webhook','webhooks','superadmin',
  'super-admin','root','system','platform','yourdomain','shop','store','test','demo','null',
  'undefined','onboarding','settings','account','profile','pricing','plans','subscribe',
]);

/** Production apex domain. Used when NEXT_PUBLIC_ROOT_DOMAIN is unset or still the template placeholder. */
export const PLATFORM_DOMAIN = 'piyush2007.com';

function configuredRootDomain(): string {
  const configured = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || '').trim()
    .replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '').toLowerCase();
  return configured && configured !== 'yourdomain.com' ? configured : '';
}

export const ROOT_DOMAIN = configuredRootDomain() || PLATFORM_DOMAIN;
export const TENANT_HOST_REWRITE_PREFIX = '/store';

/**
 * Host used to display / build tenant subdomains.
 * - Production: `NEXT_PUBLIC_ROOT_DOMAIN` (defaults to `piyush2007.com` -> `<slug>.piyush2007.com`)
 * - Local dev without a configured root: `<slug>.localhost:<port>` (the middleware
 *   already rewrites `*.localhost` to `/store/<slug>`).
 */
export function rootHost(): string {
  const configured = configuredRootDomain();
  if (configured) return configured;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))) {
    return `localhost${window.location.port ? `:${window.location.port}` : ''}`;
  }
  return PLATFORM_DOMAIN;
}

/** `<slug>.<root>` address shown in dashboards and used for tenant links. */
export function tenantHost(slug: string, root: string = rootHost()): string {
  return `${slug}.${root.replace(/:\d+$/, '')}`;
}

/** Address-bar host for a tenant store (adds the dev port on localhost). */
export function tenantAddress(slug: string, root: string = rootHost()): string {
  return `${slug}.${root}`;
}

/** Full clickable URL for a tenant storefront. */
export function tenantUrl(slug: string): string {
  const root = rootHost();
  if (typeof window === 'undefined') return `/store/${slug}`;
  const configured = configuredRootDomain();
  // Local dev: `<slug>.localhost:<port>` resolves in modern browsers; also keep
  // the /store/<slug> route as a guaranteed fallback when wildcard localhost is blocked.
  if (!configured && (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))) {
    return `${window.location.protocol}//${slug}.localhost${window.location.port ? `:${window.location.port}` : ''}`;
  }
  return `${window.location.protocol}//${tenantAddress(slug, root)}`;
}

/** Full URL for a tenant's custom/business website (hosted on the platform
 *  apex domain: `<root>/site/<slug>`). */
export function businessSiteUrl(slug: string): string {
  if (!slug) return '/pricing';
  if (typeof window === 'undefined') return `/site/${slug}`;
  const configured = configuredRootDomain();
  if (configured) return `${window.location.protocol}//${configured}/site/${slug}`;
  if (window.location.hostname !== 'localhost' && !window.location.hostname.endsWith('.localhost')) {
    return `${window.location.protocol}//${PLATFORM_DOMAIN}/site/${slug}`;
  }
  return `${window.location.origin}/site/${slug}`;
}

export function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 63);
}
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/.test(slug) && !RESERVED_SLUGS.has(slug);
}
export function slugError(slug: string): string | null {
  if (!slug) return 'Subdomain is required';
  if (RESERVED_SLUGS.has(slug)) return `"${slug}" is reserved`;
  if (!/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/.test(slug)) return 'Use 3–63 lowercase letters, numbers or hyphens. No leading/trailing hyphen.';
  return null;
}

export const DEMO_PLANS: Plan[] = [
  {
    id: 'demo-starter', name: 'Starter', slug: 'starter', description: 'For a first store', badge: null,
    billing_cycle: 'monthly', custom_duration_days: null, price: 999, currency: 'INR', compare_at_price: 1499,
    limits_json: { max_products: 50, max_seats: 1, storage_mb: 1024, max_orders_per_month: 100 },
    features_json: { custom_domain: false, white_label: false, analytics: false, priority_support: false },
    is_active: true, sort_order: 1,
  },
  {
    id: 'demo-growth', name: 'Growth', slug: 'growth', description: 'For scaling brands', badge: 'Most Popular',
    billing_cycle: 'monthly', custom_duration_days: null, price: 2499, currency: 'INR', compare_at_price: 3499,
    limits_json: { max_products: 1000, max_seats: 5, storage_mb: 10240, max_orders_per_month: 5000 },
    features_json: { custom_domain: true, white_label: true, analytics: true, priority_support: false },
    is_active: true, sort_order: 2,
  },
  {
    id: 'demo-scale', name: 'Scale', slug: 'scale', description: 'High volume, unlimited everything', badge: 'Best value',
    billing_cycle: 'yearly', custom_duration_days: null, price: 19999, currency: 'INR', compare_at_price: 29999,
    limits_json: { max_products: -1, max_seats: 25, storage_mb: 102400, max_orders_per_month: -1 },
    features_json: { custom_domain: true, white_label: true, analytics: true, priority_support: true },
    is_active: true, sort_order: 3,
  },
];

export const DEMO_ADDONS: AddonModule[] = [
  { id: 'demo-a1', key: 'extra_seats', name: 'Extra team seats', description: 'Per seat / month', price_per_unit: 299, unit_type: 'per_seat', currency: 'INR', is_active: true, sort_order: 1 },
  { id: 'demo-a2', key: 'extra_storage', name: 'Extra storage (per 10 GB)', description: 'Per 10 GB block', price_per_unit: 499, unit_type: 'per_gb', currency: 'INR', is_active: true, sort_order: 2 },
  { id: 'demo-a3', key: 'extra_products', name: 'Extra product slots (per 500)', description: 'Block of 500 products', price_per_unit: 399, unit_type: 'per_product', currency: 'INR', is_active: true, sort_order: 3 },
  { id: 'demo-a4', key: 'custom_domain', name: 'Custom domain', description: 'Connect your own domain + SSL', price_per_unit: 0, unit_type: 'flat', currency: 'INR', is_active: true, sort_order: 4 },
  { id: 'demo-a5', key: 'white_label', name: 'White-label branding', description: 'Remove platform branding', price_per_unit: 799, unit_type: 'flat', currency: 'INR', is_active: true, sort_order: 5 },
  { id: 'demo-a6', key: 'advanced_analytics', name: 'Advanced analytics', description: 'Reports & exports', price_per_unit: 599, unit_type: 'flat', currency: 'INR', is_active: true, sort_order: 6 },
];

export const DEMO_SETTINGS: SiteSettings = {
  hero_title: 'Launch your store in minutes',
  hero_subtitle: 'Pick a plan, claim your subdomain, and start selling — on us or on your own domain.',
  announcement_banner: '',
  footer_text: '© ShopSmart — Built for commerce.',
  seo_title: 'ShopSmart — E-Commerce & SaaS Plans',
  seo_description: 'Create your online store with flexible plans.',
  maintenance_mode: false,
  support_email: 'support@shopsmart.store',
};

export function formatMoney(amount: number, currency: string = 'INR'): string {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency', currency, maximumFractionDigits: amount % 1 ? 2 : 0,
    }).format(amount);
  } catch { return `${currency} ${amount}`; }
}
export function billingLabel(cycle: string, days?: number | null): string {
  if (cycle === 'monthly') return '/mo';
  if (cycle === 'yearly') return '/yr';
  if (cycle === 'one_time') return ' one-time';
  return days ? ` / ${days}d` : '';
}
