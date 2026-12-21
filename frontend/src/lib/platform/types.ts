export type BillingCycle = 'one_time' | 'monthly' | 'yearly' | 'custom';
export type Currency = 'INR' | 'USD';
export type UserRole = 'user' | 'super_admin' | 'admin';
export type UserStatus = 'active' | 'suspended' | 'banned' | 'pending';
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'cancelled' | 'expired' | 'paused';
export type OrderStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'cancelled';
export type VerificationStatus = 'pending' | 'verified' | 'failed';
export type PaymentProvider = 'razorpay' | 'stripe' | 'manual';

export interface PlanLimits {
  max_products: number; // -1 = unlimited
  max_seats: number;
  storage_mb: number;
  max_orders_per_month: number;
  [key: string]: number | boolean | string;
}
export interface PlanFeatures {
  custom_domain: boolean;
  white_label: boolean;
  analytics: boolean;
  priority_support: boolean;
  [key: string]: boolean | string | number;
}

export interface Plan {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  badge: string | null;
  billing_cycle: BillingCycle;
  custom_duration_days: number | null;
  price: number;
  currency: Currency;
  compare_at_price: number | null;
  limits_json: PlanLimits;
  features_json: PlanFeatures;
  is_active: boolean;
  is_custom?: boolean;
  sort_order: number;
  stripe_price_id?: string | null;
  razorpay_plan_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AddonModule {
  id: string;
  key: string;
  name: string;
  description: string | null;
  price_per_unit: number;
  unit_type: 'per_seat' | 'per_gb' | 'per_product' | 'flat' | 'per_1000_orders';
  currency: Currency;
  is_active: boolean;
  sort_order: number;
}

export interface CustomConfig {
  base_plan_id?: string | null;
  addons: Record<string, number>; // addon key -> quantity
  seats?: number;
  storage_mb?: number;
  max_products?: number;
}

export interface Subscription {
  id: string;
  user_id: string;
  plan_id: string | null;
  custom_config_json: CustomConfig | null;
  status: SubscriptionStatus;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  payment_provider: PaymentProvider | null;
  provider_subscription_id: string | null;
  created_at?: string;
}

export interface SubscriptionOrder {
  id: string;
  user_id: string;
  subscription_id: string | null;
  plan_id?: string | null;
  amount: number;
  currency: Currency;
  coupon_id: string | null;
  coupon_code?: string | null;
  discount_amount?: number;
  payment_provider: PaymentProvider;
  payment_id: string | null;
  provider_order_id?: string | null;
  status: OrderStatus;
  invoice_url: string | null;
  created_at?: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  currency: Currency;
  max_redemptions: number | null;
  redeemed_count: number;
  expires_at: string | null;
  is_active: boolean;
  plan_ids?: string[] | null;
}

export interface DomainRow {
  id: string;
  user_id: string;
  subdomain_slug: string | null;
  custom_domain: string | null;
  verification_status: VerificationStatus;
  ssl_status: 'pending' | 'active' | 'failed';
  is_primary: boolean;
  verification_token: string | null;
  settings_json?: Partial<TenantStoreSettings> & Record<string, string>;
  created_at?: string;
}

export interface SiteSettings {
  hero_title: string;
  hero_subtitle: string;
  announcement_banner: string | null;
  footer_text: string;
  seo_title: string;
  seo_description: string;
  maintenance_mode: boolean;
  support_email: string;
  [key: string]: string | boolean | null;
}

export interface TenantStoreSettings {
  store_name: string;
  tagline: string;
  hero_title?: string;
  hero_subtitle?: string;
  logo_url: string;
  theme_color: string;
  announcement: string;
  seo_title: string;
  seo_description: string;
}
