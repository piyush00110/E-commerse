import { z } from 'zod';
import { slugError } from './constants';

export const planSchema = z.object({
  name: z.string().min(2).max(80),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/, 'Slug: lowercase, numbers, hyphens'),
  description: z.string().max(500).optional().nullable(),
  badge: z.string().max(40).optional().nullable(),
  billing_cycle: z.enum(['one_time', 'monthly', 'yearly', 'custom']),
  custom_duration_days: z.coerce.number().int().min(1).max(3650).optional().nullable(),
  price: z.coerce.number().min(0).max(10_000_000),
  currency: z.enum(['INR', 'USD']),
  compare_at_price: z.coerce.number().min(0).optional().nullable(),
  is_active: z.boolean().default(true),
  is_custom: z.boolean().default(false),
  sort_order: z.coerce.number().int().default(0),
  stripe_price_id: z.string().max(120).optional().nullable(),
  razorpay_plan_id: z.string().max(120).optional().nullable(),
  limits_json: z.record(z.string(), z.union([z.number(), z.boolean(), z.string()])).default({}),
  features_json: z.record(z.string(), z.union([z.boolean(), z.string(), z.number()])).default({}),
});

export const addonSchema = z.object({
  key: z.string().min(2).max(60).regex(/^[a-z0-9_]+$/),
  name: z.string().min(2).max(80),
  description: z.string().max(300).optional().nullable(),
  price_per_unit: z.coerce.number().min(0),
  unit_type: z.enum(['per_seat', 'per_gb', 'per_product', 'flat', 'per_1000_orders']),
  currency: z.enum(['INR', 'USD']).default('INR'),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().default(0),
});

export const couponSchema = z.object({
  code: z.string().min(3).max(40).transform((s) => s.toUpperCase()),
  description: z.string().max(300).optional().nullable(),
  discount_type: z.enum(['percentage', 'fixed']),
  discount_value: z.coerce.number().positive(),
  currency: z.enum(['INR', 'USD']).default('INR'),
  max_redemptions: z.coerce.number().int().positive().optional().nullable(),
  expires_at: z.string().optional().nullable(),
  is_active: z.boolean().default(true),
  plan_ids: z.array(z.string()).optional().nullable(),
}).refine((v) => v.discount_type !== 'percentage' || v.discount_value <= 100, { message: 'Percentage must be ≤ 100' });

export const checkoutSchema = z.object({
  provider: z.enum(['razorpay', 'stripe', 'manual']),
  plan_id: z.string().optional().nullable(),
  coupon_code: z.string().max(40).optional().nullable(),
  custom_config: z.object({
    base_plan_id: z.string().optional().nullable(),
    addons: z.record(z.string(), z.coerce.number().int().min(0).max(100000)).default({}),
    seats: z.coerce.number().int().min(0).optional(),
    storage_mb: z.coerce.number().min(0).optional(),
    max_products: z.coerce.number().min(0).optional(),
  }).default({ addons: {} }),
  subdomain_slug: z.string().optional().nullable(),
});

export const slugSchema = z.object({ slug: z.string().transform((s) => s.toLowerCase()) })
  .refine((v) => !slugError(v.slug), { message: 'Invalid or reserved slug' });

export const customDomainSchema = z.object({
  custom_domain: z.string().min(4).max(253)
    .regex(/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/i, 'Enter a valid domain like mybrand.com'),
});

export const verifyDomainSchema = z.object({ domain_id: z.string().uuid() });

export const adminUserPatchSchema = z.object({
  user_id: z.string().min(1),
  status: z.enum(['active', 'suspended', 'banned']).optional(),
  role: z.enum(['user', 'admin', 'super_admin']).optional(),
  plan_id: z.string().optional().nullable(),
  extend_days: z.coerce.number().int().min(-3650).max(3650).optional(),
  custom_config_json: z.record(z.string(), z.any()).optional(),
});

const settingScalar = z.union([z.string().max(8000), z.number(), z.boolean(), z.null()]);
const settingValue = z.union([
  settingScalar,
  z.array(z.union([z.string().max(500), z.number(), z.boolean()])).max(200),
]);
export const siteSettingsSchema = z.record(z.string().min(1).max(80), settingValue);

export const themeSchema = z.object({
  store_name: z.string().min(1).max(120),
  tagline: z.string().max(200).optional().default(''),
  hero_title: z.string().max(120).optional().default(''),
  hero_subtitle: z.string().max(300).optional().default(''),
  logo_url: z.string().url().or(z.literal('')).optional().default(''),
  theme_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#141414'),
  announcement: z.string().max(300).optional().default(''),
  seo_title: z.string().max(120).optional().default(''),
  seo_description: z.string().max(300).optional().default(''),
  // Business website (the second site included with every plan)
  business_headline: z.string().max(140).optional().default(''),
  business_tagline: z.string().max(400).optional().default(''),
  about: z.string().max(4000).optional().default(''),
  services: z.string().max(4000).optional().default(''),
  cta_label: z.string().max(60).optional().default(''),
  cta_url: z.string().max(500).optional().default(''),
  contact_email: z.string().max(200).optional().default(''),
  contact_phone: z.string().max(60).optional().default(''),
  contact_address: z.string().max(400).optional().default(''),
  contact_hours: z.string().max(200).optional().default(''),
  instagram_url: z.string().max(300).optional().default(''),
  facebook_url: z.string().max(300).optional().default(''),
  whatsapp_number: z.string().max(40).optional().default(''),

  // New business website sections
  // Team members: JSON array of {name, role, bio, photo_url, linkedin_url, twitter_url}
  team_members: z.string().optional().default(''),
  // Testimonials: JSON array of {name, role, company, content, rating, avatar_url}
  testimonials: z.string().optional().default(''),
  // Portfolio/Gallery: JSON array of {title, description, image_url, link_url, category}
  portfolio: z.string().optional().default(''),
  // FAQ: JSON array of {question, answer, category}
  faq: z.string().optional().default(''),
  // Pricing packages: JSON array of {name, price, period, features[], cta_label, cta_url, highlighted}
  pricing_packages: z.string().optional().default(''),
  // Trust badges: JSON array of {label, icon_url, link_url}
  trust_badges: z.string().optional().default(''),
  // Newsletter: provider, list_id, api_key (stored encrypted or in env), double_opt_in
  newsletter_provider: z.enum(['mailchimp', 'convertkit', 'custom', 'none']).optional().default('none'),
  newsletter_list_id: z.string().max(200).optional().default(''),
  newsletter_api_key: z.string().max(500).optional().default(''),
  newsletter_double_optin: z.boolean().optional().default(true),
  // Blog posts: JSON array of {title, slug, excerpt, content, cover_image, author, published_at, tags[], seo_title, seo_description}
  blog_posts: z.string().optional().default(''),
  // Contact form settings
  contact_form_enabled: z.boolean().optional().default(true),
  contact_form_webhook: z.string().max(500).optional().default(''),
  contact_form_email_to: z.string().max(300).optional().default(''),
  // SEO for business site sections
  portfolio_seo_title: z.string().max(120).optional().default(''),
  portfolio_seo_description: z.string().max(300).optional().default(''),
  blog_seo_title: z.string().max(120).optional().default(''),
  blog_seo_description: z.string().max(300).optional().default(''),

  // Store settings + advanced theme editor fields
  timezone: z.string().max(80).optional().default('Asia/Kolkata'),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional().default('INR'),
  maintenance_mode: z.boolean().optional().default(false),
  maintenance_message: z.string().max(1000).optional().default(''),
  font_heading: z.string().max(60).optional().default('inter'),
  font_body: z.string().max(60).optional().default('system'),
  border_radius: z.string().max(20).optional().default('8px'),
  button_style: z.string().max(20).optional().default('filled'),
  dark_mode: z.boolean().optional().default(false),
  custom_css: z.string().max(50000).optional().default(''),

  // Store integration configuration notes/ids (saved with the store settings)
  integration_payment_notes: z.string().max(1000).optional().default(''),
  integration_email_from: z.string().max(300).optional().default(''),
  integration_shipping_origin: z.string().max(300).optional().default(''),
  integration_analytics_id: z.string().max(200).optional().default(''),
});
