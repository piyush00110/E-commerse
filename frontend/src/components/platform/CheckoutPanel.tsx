'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/context/ToastContext';
import { platformJson, validateCoupon, checkSlug } from '@/lib/platform/data';
import { calculatePrice } from '@/lib/platform/pricing';
import { formatMoney } from '@/lib/platform/constants';
import { useRootHost } from '@/lib/platform/useRootHost';
import type { AddonModule, Coupon, CustomConfig, Plan } from '@/lib/platform/types';
import { supabase } from '@/lib/supabase';

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((res) => {
    if (window.Razorpay) return res(true);
    const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => res(true); s.onerror = () => res(false); document.body.appendChild(s);
  });
}

export function CheckoutPanel({ plan, customConfig, addons, compact, initialSlug }: { plan: Plan | null; customConfig?: CustomConfig; addons: AddonModule[]; compact?: boolean; initialSlug?: string }) {
  const router = useRouter(); const { showToast } = useToast();
  const host = useRootHost();
  const [provider, setProvider] = useState<'razorpay' | 'stripe'>('razorpay');
  const [couponCode, setCouponCode] = useState(''); const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [slug, setSlug] = useState(initialSlug || ''); const [slugState, setSlugState] = useState<'idle' | 'checking' | 'ok' | 'bad'>(initialSlug ? 'checking' : 'idle');
  const [busy, setBusy] = useState(false);
  const cfg: CustomConfig = customConfig || { base_plan_id: plan?.id || null, addons: {} };
  const breakdown = calculatePrice(plan, cfg, addons, coupon);

  const applyCoupon = async () => {
    try { const c = await validateCoupon(couponCode, plan?.id, breakdown.subtotal); setCoupon(c); showToast('Coupon applied', 'success'); }
    catch (e) { setCoupon(null); showToast(e instanceof Error ? e.message : 'Invalid coupon', 'error'); }
  };
  const check = async (value: string) => {
    const clean = value.toLowerCase().replace(/[^a-z0-9-]/g, '');
    setSlug(clean); if (!clean) { setSlugState('idle'); return; }
    setSlugState('checking');
    const r = await checkSlug(clean); setSlugState(r.available ? 'ok' : 'bad');
  };
  useEffect(() => { if (initialSlug) check(initialSlug); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pay = async () => {
    setBusy(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) { showToast('Please sign in first, then return to checkout.', 'warning'); router.push(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`); return; }
      const res = await platformJson<Record<string, any>>('/api/platform/checkout', {
        method: 'POST', body: JSON.stringify({ provider, plan_id: plan?.id || cfg.base_plan_id || null, coupon_code: coupon?.code || null, custom_config: cfg, subdomain_slug: slug || null }),
      });
      if (res.activated) { showToast('Plan activated 🎉', 'success'); router.push('/dashboard'); return; }
      if (provider === 'stripe' && res.checkout_url) { window.location.href = res.checkout_url; return; }
      if (provider === 'razorpay' && res.razorpay) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) throw new Error('Could not load Razorpay checkout');
        const cfgRes = await fetch('/api/payments/razorpay/config').then((r) => r.json()).catch(() => ({}));
        const rzp = new window.Razorpay({
          key: cfgRes.key_id || cfgRes.keyId || '', amount: res.razorpay.amount, currency: res.razorpay.currency,
          order_id: res.razorpay.order_id, name: host.split(':')[0], description: plan ? `${plan.name} plan` : 'Custom plan',
          handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
            try {
              await platformJson('/api/platform/checkout/verify', { method: 'POST', body: JSON.stringify({ order_id: res.order.id, razorpay_payment_id: response.razorpay_payment_id, razorpay_order_id: response.razorpay_order_id, razorpay_signature: response.razorpay_signature }) });
              showToast('Payment successful — plan activated', 'success'); router.push('/dashboard');
            } catch (e) { showToast(e instanceof Error ? e.message : 'Verification failed', 'error'); }
          },
        });
        rzp.open(); return;
      }
      showToast('Checkout started', 'info');
    } catch (e) { showToast(e instanceof Error ? e.message : 'Checkout failed', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="pf-card" style={{ display: 'grid', gap: 14 }}>
      <h3 style={{ margin: 0 }}>Checkout summary</h3>
      <div style={{ fontSize: 14, display: 'grid', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{plan ? plan.name : 'Custom plan'}</span><span>{formatMoney(breakdown.base, breakdown.currency)}</span></div>
        {breakdown.addons.map((l) => <div key={l.key} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{l.name} × {l.qty}</span><span>{formatMoney(l.total, breakdown.currency)}</span></div>)}
        {breakdown.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', color: 'green' }}><span>Coupon {coupon?.code}</span><span>-{formatMoney(breakdown.discount, breakdown.currency)}</span></div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 16 }}><span>Total</span><span>{formatMoney(breakdown.total, breakdown.currency)}</span></div>
      </div>
      {!compact && <>
        <div><label className="pf-label">Your subdomain</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input className="pf-input" placeholder="mybrand" value={slug} onChange={(e) => check(e.target.value)} />
            <span style={{ fontSize: 13, color: slugState === 'ok' ? 'var(--success)' : slugState === 'bad' ? 'var(--error)' : 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{slugState === 'checking' ? 'Checking…' : slugState === 'ok' ? '✓ Available' : slugState === 'bad' ? 'Unavailable' : `.${host}`}</span>
          </div>
          <span style={{ display: 'block', marginTop: 6, fontSize: 12, color: 'var(--text-secondary)' }}>Your live store address: <strong>{slug || 'yourbrand'}.{host}</strong>{slug ? '' : ' (auto-assigned if left blank)'}</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input className="pf-input" placeholder="Coupon code" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} />
          <button className="pf-btn" onClick={applyCoupon}>Apply</button>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['razorpay', 'stripe'] as const).map((p) => <button key={p} type="button" className={`pf-btn ${provider === p ? 'pf-btn-primary' : ''}`} onClick={() => setProvider(p)}>{p === 'razorpay' ? 'Razorpay (INR/UPI)' : 'Stripe (Card)'}</button>)}
        </div>
      </>}
      <button className="pf-btn pf-btn-primary" disabled={busy || slugState === 'bad'} onClick={pay} style={{ justifyContent: 'center' }}>
        {busy ? 'Processing…' : breakdown.total === 0 ? 'Activate free plan' : `Pay ${formatMoney(breakdown.total, breakdown.currency)}`}
      </button>
      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Secure payment via {provider === 'razorpay' ? 'Razorpay' : 'Stripe'}. Webhooks activate your plan automatically.</span>
    </div>
  );
}
