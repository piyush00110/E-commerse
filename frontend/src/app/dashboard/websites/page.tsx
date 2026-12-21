'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/context/ToastContext';
import { fetchMe, type MePayload } from '@/lib/platform/data';
import { businessSiteUrl, tenantUrl } from '@/lib/platform/constants';
import { useRootHost } from '@/lib/platform/useRootHost';
import { Skeletons } from '@/components/platform/ui';

export default function MyWebsitesPage() {
  const { showToast } = useToast();
  const host = useRootHost();
  const [me, setMe] = useState<MePayload | null>(null);

  useEffect(() => { fetchMe().then(setMe).catch((e) => showToast(e.message, 'error')); }, []); // eslint-disable-line

  if (!me) return <Skeletons rows={2} />;
  const row = me.domains.find((d) => d.subdomain_slug);
  const slug = row?.subdomain_slug || '';
  const s: any = row?.settings_json || {};
  const storeName = s.store_name || slug || 'Your brand';

  if (!slug) {
    return (
      <div className="pf-card" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
        <h3 style={{ margin: 0 }}>Claim your web address to publish both websites</h3>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>
          Every plan includes <strong>two linked websites</strong>: a custom business website and an online shopping store.
          Choose your free subdomain first and both go live instantly.
        </p>
        <Link href="/dashboard/domains" className="pf-btn pf-btn-primary">Claim my subdomain →</Link>
      </div>
    );
  }

  const shopUrl = tenantUrl(slug);
  const siteUrl = businessSiteUrl(slug);
  const checklist = [
    { label: 'Store / brand name', done: !!s.store_name },
    { label: 'Logo or brand mark', done: !!s.logo_url },
    { label: 'Accent colour', done: !!s.theme_color },
    { label: 'Business headline & tagline', done: !!(s.business_headline || s.business_tagline) },
    { label: 'About us story', done: !!s.about },
    { label: 'Services / offerings', done: !!s.services },
    { label: 'Contact details', done: !!(s.contact_email || s.contact_phone || s.contact_address) },
    { label: 'Social / WhatsApp links', done: !!(s.instagram_url || s.facebook_url || s.whatsapp_number) },
  ];
  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="pf-card" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="pf-badge">2 websites included</span>
        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Both websites share your brand name, logo, accent colour and contact details — edit everything in one place from Store Theme.
        </span>
      </div>

      <div className="pf-grid pf-grid-2">
        <div className="pf-card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="pf-label" style={{ margin: 0 }}>Website 1 · Custom website</span>
            <span className="pf-badge">Business site</span>
          </div>
          <h3 style={{ margin: 0 }}>{storeName} — Official Website</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            Your brand&apos;s home online: headline, about your story, services you offer, contact details, social links and a featured
            selection from your store.
          </p>
          <code style={{ fontSize: 12.5, wordBreak: 'break-all' }}>{host}/site/{slug}</code>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            {s.business_headline || s.business_tagline || s.about || s.services
              ? 'Customised with your business details.'
              : 'Not detailed yet — add your headline, about, services and contact details.'}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="pf-btn pf-btn-primary" onClick={() => window.open(siteUrl, '_blank', 'noopener')}>Open business website ↗</button>
            <Link href="/dashboard/store" className="pf-btn">Customise ↗</Link>
          </div>
        </div>

        <div className="pf-card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="pf-label" style={{ margin: 0 }}>Website 2 · Shopping website</span>
            <span className="pf-badge">Online store</span>
          </div>
          <h3 style={{ margin: 0 }}>{storeName} — Online Store</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            Your full e-commerce storefront: hero banner, product collection, product pages, cart and secure checkout — all on your
            subdomain, and ready for a custom domain.
          </p>
          <code style={{ fontSize: 12.5, wordBreak: 'break-all' }}>{slug}.{host}</code>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            {s.hero_title || s.hero_subtitle
              ? `Hero: ${s.hero_title || s.hero_subtitle}`
              : 'Hero copy not set yet — add a headline and sub-headline in Store Theme.'}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="pf-btn pf-btn-primary" onClick={() => window.open(shopUrl, '_blank', 'noopener')}>Open shopping website ↗</button>
            <Link href="/dashboard/store" className="pf-btn">Customise ↗</Link>
          </div>
        </div>
      </div>

      <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>Customisation checklist</h3>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{doneCount} of {checklist.length} complete</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
          {checklist.map((c) => (
            <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, padding: '8px 10px', border: '1px solid var(--border)' }}>
              <span aria-hidden style={{ color: c.done ? 'var(--success, #15803d)' : 'var(--text-secondary)', fontWeight: 800 }}>{c.done ? '✓' : '○'}</span>
              <span>{c.label}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/dashboard/store" className="pf-btn pf-btn-primary">Fill in website details</Link>
          <Link href="/dashboard/domains" className="pf-btn">Manage domains</Link>
        </div>
      </div>
    </div>
  );
}
