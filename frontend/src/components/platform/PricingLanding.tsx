'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fetchPlans, fetchAddons, fetchSettings, checkSlug } from '@/lib/platform/data';
import { billingLabel, formatMoney } from '@/lib/platform/constants';
import { useRootHost } from '@/lib/platform/useRootHost';
import { Skeletons } from '@/components/platform/ui';
import type { AddonModule, Plan, SiteSettings } from '@/lib/platform/types';

type SlugState = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

function planPerks(p: Plan): string[] {
  const l: any = p.limits_json || {};
  const f: any = p.features_json || {};
  const perks: string[] = [];
  perks.push(l.max_products < 0 ? 'Unlimited products' : `Up to ${l.max_products} products`);
  perks.push(`${l.max_seats ?? 1} team ${Number(l.max_seats ?? 1) === 1 ? 'seat' : 'seats'}`);
  perks.push(`${Math.max(1, Math.round((l.storage_mb || 0) / 1024))} GB storage`);
  perks.push(l.max_orders_per_month < 0 ? 'Unlimited orders' : `${Number(l.max_orders_per_month || 0).toLocaleString()} orders / month`);
  if (f.custom_domain) perks.push('Custom domain + SSL');
  if (f.white_label) perks.push('White-label branding');
  if (f.analytics) perks.push('Analytics & reports');
  if (f.priority_support) perks.push('Priority support');
  return perks;
}

const FEATURES = [
  { n: '01', title: 'Two websites, one brand', desc: 'Every plan gives you a custom business website (headline, about, services, contact details) plus a complete online shopping store — both editable from one dashboard and linked to each other.' },
  { n: '02', title: 'Your own store name', desc: 'Rebrand both websites with your logo, store name, tagline, announcement bar and accent colour — no code.' },
  { n: '03', title: 'Free subdomain, custom domain ready', desc: 'Every store gets <your-brand>.' + 'yourdomain in seconds. Add your own .com with SSL verification when you upgrade.' },
  { n: '04', title: 'Payments built in', desc: 'Accept UPI, cards, net-banking and wallets with Razorpay, or international cards with Stripe. Orders activate instantly.' },
  { n: '05', title: 'Plans that fit your stage', desc: 'Start on Starter, scale on Growth, go unlimited with Scale — or build a custom plan with exactly the seats and storage you need.' },
  { n: '06', title: 'Seller & admin dashboards', desc: 'Track usage, invoices, domains and upgrades from your dashboard. Run the whole platform from a dedicated super-admin panel.' },
  { n: '07', title: 'Invoices & audit trail', desc: 'Download PDF invoices for every payment, apply coupons, and keep every admin and domain action logged.' },
];

const STEPS = [
  { n: '1', title: 'Pick a plan', desc: 'Choose a preset or build a custom plan with live pricing. Coupons apply at checkout.' },
  { n: '2', title: 'Claim your address', desc: 'Pick an available subdomain like yourbrand.' + 'yourdomain.com — or connect a custom domain.' },
  { n: '3', title: 'Make it yours', desc: 'Set your store name, logo, hero copy, accent colour and SEO in Dashboard → Store Theme.' },
  { n: '4', title: 'Start selling', desc: 'Your storefront goes live immediately. Add products, share your link and get paid.' },
];

const FAQS = [
  { q: 'What do I get with every plan?', a: 'Every plan includes two linked websites: a custom business website (your headline, about story, services and contact details) and a full online shopping website with products, cart and checkout. You also get a free subdomain, SSL, and a dashboard to customise both websites and manage billing.' },
  { q: 'Do I get my own website address?', a: 'Yes. Every store gets a free subdomain (for example yourbrand.yourdomain.com) that works as soon as you claim it. On eligible plans you can also connect a custom domain you already own — we check your DNS records server-side and activate SSL automatically.' },
  { q: 'Can I change my website name and branding?', a: 'Absolutely. Dashboard → Store Theme lets you change your store name, tagline, hero headline, logo URL, announcement bar, accent colour and SEO title/description with a live preview. Changes appear on your storefront immediately after saving.' },
  { q: 'How do payments work?', a: 'Checkout uses Razorpay (UPI, cards, net-banking, wallets) or Stripe (international cards). Your plan is activated automatically by the payment webhook — even if you close the browser after paying.' },
  { q: 'Can I upgrade, downgrade or cancel?', a: 'Yes. Upgrade any time with a new checkout; downgrades are scheduled for the end of your current billing period so you never lose time you paid for. You can cancel from Dashboard → My Plan.' },
  { q: 'What if I need a custom mix of seats, storage and products?', a: 'Use the Custom Plan Builder to pick a base and add exactly the seats, storage blocks, product slots and modules you need, with transparent live pricing and server-side price verification.' },
  { q: 'Do I need technical skills?', a: 'No. Sign up, pick a plan, claim your subdomain and customise from the dashboard. Everything runs in the browser.' },
];

export default function PricingPage() {
  const router = useRouter();
  const host = useRootHost();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [addons, setAddons] = useState<AddonModule[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [demo, setDemo] = useState(false);
  const [slug, setSlug] = useState('');
  const [slugState, setSlugState] = useState<SlugState>('idle');
  const [slugMsg, setSlugMsg] = useState('');

  useEffect(() => {
    fetchPlans().then((r) => { setPlans(r.plans); setDemo(r.demo); }).catch(() => undefined);
    fetchAddons().then(setAddons).catch(() => undefined);
    fetchSettings().then(setSettings).catch(() => undefined);
  }, []);

  const activeAddons = useMemo(() => addons.slice(0, 6), [addons]);
  const featuredPlan = plans[1] || plans[0];

  const onSlugChange = (v: string) => {
    const clean = v.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 63);
    setSlug(clean); setSlugState('idle'); setSlugMsg('');
  };
  const verifySlug = async () => {
    if (!slug) { setSlugState('invalid'); setSlugMsg('Pick a store address first — letters, numbers and hyphens.'); return; }
    setSlugState('checking'); setSlugMsg('');
    try {
      const r = await checkSlug(slug);
      if (r.available) { setSlugState('available'); setSlugMsg(`${slug}.${host} is available — choose a plan below to claim it.`); }
      else { setSlugState(r.error && r.error !== 'Already taken' ? 'invalid' : 'taken'); setSlugMsg(r.error || 'That address is already taken. Try another.'); }
    } catch { setSlugState('idle'); setSlugMsg('Could not check availability right now — please try again.'); }
  };
  const claim = async () => {
    if (slugState === 'available') {
      document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    await verifySlug();
  };
  const subscribeHref = (planId?: string | null) => {
    const params = new URLSearchParams();
    if (planId) params.set('plan', planId);
    if (slug && slugState !== 'taken' && slugState !== 'invalid') params.set('slug', slug);
    const qs = params.toString();
    return `/subscribe${qs ? `?${qs}` : ''}`;
  };

  const claimMsgColor = slugState === 'available' ? 'var(--success)' : slugState === 'taken' || slugState === 'invalid' ? 'var(--error)' : 'var(--text-secondary)';

  return (
    <div className="pf-landing">
      <div className="pf-wrap">
        {/* NAV */}
        <header className="pf-landing-nav">
          <Link href="/" className="pf-brand"><span>{(settings?.seo_title || 'S').charAt(0).toUpperCase()}</span>{settings?.seo_title?.split('—')[0]?.trim() || 'Store Builder'}</Link>
          <nav>
            <a href="#features">Features</a>
            <a href="#plans">Plans</a>
            <a href="#how">How it works</a>
            <a href="#faq">FAQ</a>
            <Link href="/builder">Custom plan</Link>
            <Link href="/login?redirect=/dashboard" className="pf-btn" style={{ padding: '9px 16px' }}>Sign in</Link>
          </nav>
        </header>

        {/* HERO */}
        <section className="pf-hero">
          <span className="pf-hero-eyebrow">Sell online · Your brand · Your domain</span>
          <h1 className="pf-hero-title">{settings?.hero_title || 'Launch your own online store in minutes'}</h1>
          <p className="pf-hero-sub">{settings?.hero_subtitle || 'Pick a plan, claim your subdomain, make it yours and start selling — payments, hosting and SSL included.'}</p>
          {settings?.announcement_banner && <div className="pf-badge pf-badge-warn" style={{ marginBottom: 16 }}>{settings.announcement_banner}</div>}

          <div className="pf-claim">
            <form className="pf-claim-row" onSubmit={(e) => { e.preventDefault(); claim(); }}>
              <label className="pf-claim-field">
                <span style={{ color: 'var(--text-secondary)', fontSize: 13, marginRight: 4 }}>https://</span>
                <input value={slug} onChange={(e) => onSlugChange(e.target.value)} placeholder="yourbrand" aria-label="Choose your store subdomain" autoComplete="off" spellCheck={false} />
                <span className="pf-claim-suffix">.{host}</span>
              </label>
              <button type="submit" className="pf-btn pf-btn-primary" disabled={slugState === 'checking'}>
                {slugState === 'checking' ? 'Checking…' : slugState === 'available' ? 'Choose a plan ↓' : 'Claim your address'}
              </button>
            </form>
            <div className="pf-claim-msg" style={{ color: claimMsgColor }} role="status" aria-live="polite">
              {slugMsg || 'Free with every plan. You can rename it or connect a custom domain later.'}
            </div>
          </div>

          <div className="pf-hero-stats">
            <div><strong>3 min</strong><span>To go live</span></div>
            <div><strong>0 code</strong><span>No-code setup</span></div>
            <div><strong>SSL</strong><span>Included on every store</span></div>
            <div><strong>Razorpay + Stripe</strong><span>Secure payments</span></div>
          </div>
        </section>

        {/* PLANS */}
        <section className="pf-section" id="plans">
          <div className="pf-section-head">
            <div>
              <span className="pf-hero-eyebrow">Business plans</span>
              <h2>Choose your plan</h2>
              <p>Simple pricing with real limits. Every plan includes two linked websites (custom business site + online shopping store), a subdomain, SSL and the seller dashboard.</p>
            </div>
            {demo && <span className="pf-badge pf-badge-warn">Demo catalogue — run the migration to load live plans from the DB</span>}
          </div>
          {!plans.length ? <Skeletons rows={2} /> : (
            <div className="pf-plan-grid">
              {plans.map((p) => {
                const isFeatured = featuredPlan?.id === p.id;
                return (
                  <div key={p.id} className={`pf-plan ${isFeatured ? 'pf-plan-featured' : ''}`}>
                    {p.badge && <span className="pf-plan-badge">{p.badge}</span>}
                    <div className="pf-plan-name">{p.name}</div>
                    <div className="pf-plan-price">
                      {formatMoney(p.price, p.currency)}
                      <small>{billingLabel(p.billing_cycle, p.custom_duration_days)}</small>
                    </div>
                    {p.compare_at_price ? <div className="pf-plan-compare">{formatMoney(p.compare_at_price, p.currency)}</div> : null}
                    <p className="pf-plan-desc">{p.description || 'Everything you need to start selling.'}</p>
                    <ul className="pf-plan-list">
                      {planPerks(p).map((perk) => <li key={perk}>{perk}</li>)}
                    </ul>
                    <Link href={subscribeHref(p.id)} className={`pf-btn ${isFeatured ? 'pf-btn-primary' : ''}`}>Get {p.name}</Link>
                  </div>
                );
              })}
            </div>
          )}
          <p style={{ marginTop: 20, fontSize: 13.5, color: 'var(--text-secondary)' }}>
            Need a different mix? <Link href="/builder" style={{ fontWeight: 700 }}>Build a custom plan →</Link>
            {' '}· Already have an account? <Link href="/login?redirect=/dashboard" style={{ fontWeight: 700 }}>Sign in</Link>
          </p>
        </section>

        {/* ADD-ONS */}
        {activeAddons.length > 0 && (
          <section className="pf-section" id="addons">
            <div className="pf-section-head">
              <div>
                <span className="pf-hero-eyebrow">Scale as you grow</span>
                <h2>Optional add-ons</h2>
                <p>Bolt extra seats, storage, product slots or modules onto any plan in the Custom Plan Builder.</p>
              </div>
            </div>
            <div className="pf-addon-grid">
              {activeAddons.map((a) => (
                <div key={a.id} className="pf-addon">
                  <div><strong>{a.name}</strong><span>{a.description || a.unit_type.replace(/_/g, ' ')}</span></div>
                  <em>{a.price_per_unit === 0 ? 'Free' : `${formatMoney(a.price_per_unit, a.currency)}+`}</em>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* FEATURES */}
        <section className="pf-section" id="features">
          <div className="pf-section-head">
            <div>
              <span className="pf-hero-eyebrow">Everything included</span>
              <h2>Built to sell from day one</h2>
              <p>A premium, AJIO-inspired storefront with the tools and controls a modern brand needs.</p>
            </div>
          </div>
          <div className="pf-feature-grid">
            {FEATURES.map((f) => (
              <div key={f.n} className="pf-feature">
                <span className="pf-feature-num">{f.n}</span>
                <strong>{f.title}</strong>
                <p>{f.desc.replace('yourdomain', host)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="pf-section" id="how">
          <div className="pf-section-head">
            <div>
              <span className="pf-hero-eyebrow">How it works</span>
              <h2>From idea to live store in 4 steps</h2>
            </div>
          </div>
          <div className="pf-step-grid">
            {STEPS.map((s) => (
              <div key={s.n} className="pf-step">
                <b>{s.n}</b>
                <strong>{s.title}</strong>
                <p>{s.desc.replace('yourdomain.com', host)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="pf-section" id="faq">
          <div className="pf-section-head">
            <div>
              <span className="pf-hero-eyebrow">Questions</span>
              <h2>Frequently asked</h2>
            </div>
          </div>
          <div className="pf-faq">
            {FAQS.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a.replace(/yourdomain\.com/g, host)}</p>
              </details>
            ))}
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="pf-cta-band">
          <div>
            <h2>Your store is one click away</h2>
            <p>Claim your subdomain, pick a plan and make the storefront unmistakably yours. Cancel or upgrade any time.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="pf-btn pf-btn-solid-inv" onClick={() => router.push(subscribeHref())}>Get started</button>
            <Link href="/builder" className="pf-btn">Build a custom plan</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
