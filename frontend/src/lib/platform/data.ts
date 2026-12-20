'use client';
import { supabase } from '@/lib/supabase';
import { DEMO_ADDONS, DEMO_PLANS, DEMO_SETTINGS } from './constants';
import type { AddonModule, Coupon, DomainRow, Plan, SiteSettings, Subscription, SubscriptionOrder } from './types';

/** Client data access. Falls back to demo presets when the platform tables
 *  are not migrated yet, so the UI is demonstrable before `supabase db push`. */
export async function fetchPlans(): Promise<{ plans: Plan[]; demo: boolean }> {
  try {
    const { data, error } = await supabase.from('plans').select('*').eq('is_active', true).order('sort_order');
    if (error || !data?.length) return { plans: DEMO_PLANS, demo: true };
    return { plans: data as Plan[], demo: false };
  } catch { return { plans: DEMO_PLANS, demo: true }; }
}
export async function fetchAllPlans(): Promise<Plan[]> {
  try {
    const { data } = await supabase.from('plans').select('*').order('sort_order');
    return data?.length ? (data as Plan[]) : DEMO_PLANS;
  } catch { return DEMO_PLANS; }
}
export async function fetchAddons(): Promise<AddonModule[]> {
  try {
    const { data, error } = await supabase.from('addon_modules').select('*').eq('is_active', true).order('sort_order');
    if (error || !data?.length) return DEMO_ADDONS;
    return data as AddonModule[];
  } catch { return DEMO_ADDONS; }
}
export async function fetchSettings(): Promise<SiteSettings> {
  try {
    const { data } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle();
    if (!data) return DEMO_SETTINGS;
    return { ...DEMO_SETTINGS, ...(data.settings_json || data) } as SiteSettings;
  } catch { return DEMO_SETTINGS; }
}

export async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || '';
}
export async function platformFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return fetch(path, { ...init, headers });
}
export async function platformJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await platformFetch(path, init);
  const body = await res.json().catch(() => ({} as T));
  if (!res.ok) throw new Error((body as { error?: string }).error || `Request failed (${res.status})`);
  return body as T;
}

export interface MePayload {
  user: { id: string; email: string; name?: string; role: string; status?: string };
  subscription: (Subscription & { plan?: Plan | null }) | null;
  domains: DomainRow[];
  orders: SubscriptionOrder[];
  usage: { products: number; seats: number; storage_mb: number; orders_this_month: number };
  demo?: boolean;
}

export async function fetchMe(): Promise<MePayload> {
  return platformJson<MePayload>('/api/platform/me');
}

export async function validateCoupon(code: string, planId?: string | null, subtotal = 0): Promise<Coupon> {
  const res = await fetch('/api/platform/coupons/validate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, plan_id: planId, subtotal }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Invalid coupon');
  return body.coupon as Coupon;
}

export async function checkSlug(slug: string): Promise<{ available: boolean; error?: string }> {
  const res = await fetch(`/api/platform/domains/check-slug?slug=${encodeURIComponent(slug)}`);
  return res.json().catch(() => ({ available: false, error: 'Check failed' }));
}

/** Impersonation (admin) stores a short-lived flag; server still enforces admin on every API call. */
export function startImpersonation(userId: string) {
  try { sessionStorage.setItem('pf_impersonate', userId); } catch { /* ignore */ }
}
export function stopImpersonation() {
  try { sessionStorage.removeItem('pf_impersonate'); } catch { /* ignore */ }
}
export function impersonatedUserId(): string | null {
  try { return sessionStorage.getItem('pf_impersonate'); } catch { return null; }
}
