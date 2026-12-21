/* eslint-disable @next/next/no-img-element -- tenant logo URLs are arbitrary external hosts */
'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/context/ToastContext';
import { fetchMe, platformJson, type MePayload } from '@/lib/platform/data';
import { businessSiteUrl, tenantUrl } from '@/lib/platform/constants';
import { useRootHost } from '@/lib/platform/useRootHost';
import { Skeletons } from '@/components/platform/ui';

const EMPTY_FORM = {
  // Shopping storefront
  store_name: '', tagline: '', hero_title: '', hero_subtitle: '', logo_url: '',
  theme_color: '#141414', announcement: '', seo_title: '', seo_description: '',
  // Business website (second site included with every plan)
  business_headline: '', business_tagline: '', about: '', services: '',
  cta_label: '', cta_url: '',
  contact_email: '', contact_phone: '', contact_address: '', contact_hours: '',
  instagram_url: '', facebook_url: '', whatsapp_number: '',
};
const COLOR_PRESETS = ['#141414', '#7a1f1f', '#1f3a5f', '#2f4a3a', '#7a6a53', '#9a7b4f'];

/** Pick readable text colour (#141414 or #fff) for a background hex. */
function inkFor(hex: string): string {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? '#141414' : '#ffffff';
}

function parseServices(raw: string): { name: string; desc: string }[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 12)
    .map((line) => {
      const [name, ...rest] = line.split('|');
      return { name: name.trim(), desc: rest.join('|').trim() };
    })
    .filter((s) => s.name);
}

export default function StoreSettingsPage() {
  const { showToast } = useToast();
  const host = useRootHost();
  const [me, setMe] = useState<MePayload | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [previewTab, setPreviewTab] = useState<'shop' | 'site'>('shop');

  useEffect(() => {
    fetchMe().then((m) => {
      setMe(m);
      const row = m.domains.find((x) => x.is_primary) || m.domains[0];
      const d: any = row?.settings_json || {};
      const next: typeof EMPTY_FORM = { ...EMPTY_FORM };
      (Object.keys(EMPTY_FORM) as (keyof typeof EMPTY_FORM)[]).forEach((k) => {
        if (typeof d[k] === 'string' && d[k]) next[k] = d[k];
      });
      next.store_name = next.store_name || row?.subdomain_slug || (m.user.name || m.user.email.split('@')[0] || '');
      next.theme_color = next.theme_color || '#141414';
      next.contact_email = next.contact_email || m.user.email || '';
      setForm(next);
    }).catch((e) => showToast(e.message, 'error'));
  }, []); // eslint-disable-line

  const domainRow = me ? (me.domains.find((x) => x.is_primary) || me.domains[0]) : undefined;
  const slug = me?.domains.find((d) => d.subdomain_slug)?.subdomain_slug || '';
  const features = ((me?.subscription?.plan as any)?.features_json || {}) as Record<string, boolean>;
  const ink = useMemo(() => inkFor(form.theme_color || '#141414'), [form.theme_color]);
  const previewServices = useMemo(() => parseServices(form.services), [form.services]);

  if (!me) return <Skeletons rows={1} />;

  const save = async () => {
    if (!form.store_name.trim()) { showToast('Store name is required', 'warning'); return; }
    setSaving(true); setSaved(false);
    try {
      await platformJson('/api/platform/domains', { method: 'POST', body: JSON.stringify({ action: 'theme', settings: form }) });
      showToast('Both websites saved', 'success'); setSaved(true);
    } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); }
    finally { setSaving(false); }
  };
  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setSaved(false); setForm({ ...form, [k]: e.target.value }); };
  const openStore = () => { if (slug) window.open(tenantUrl(slug), '_blank', 'noopener'); };
  const openBusiness = () => { if (slug) window.open(businessSiteUrl(slug), '_blank', 'noopener'); };
  const shownHost = slug ? `${slug}.${host}` : `yourbrand.${host}`;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {!domainRow && (
        <div className="pf-card" style={{ borderColor: '#c9b28a', display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>Claim your free store subdomain first — then you can publish both your websites.</span>
          <Link href="/dashboard/domains" className="pf-btn pf-btn-primary">Claim subdomain →</Link>
        </div>
      )}

      <div className="pf-card" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="pf-label" style={{ margin: 0 }}>Included with your plan</span>
        <span className="pf-badge">2 websites</span>
        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>One customization controls both your <strong>business website</strong> and your <strong>shopping storefront</strong> — same brand, colour and contact details, published instantly.</span>
      </div>

      <div className="pf-grid pf-grid-2" style={{ alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
            <div>
              <h3 style={{ margin: '0 0 4px' }}>Shopping website — brand &amp; storefront</h3>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>Change your store name, colours and shop copy. Changes go live on <code>{shownHost}</code> and on your business website.</p>
            </div>
            {!features.white_label && (
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: 0 }}>White-label branding (removing the platform footer mark) is included on Growth and above — or add the White-label module in the Custom Plan Builder.</p>
            )}
            <div>
              <label className="pf-label" htmlFor="store-name">Store name</label>
              <input id="store-name" className="pf-input" value={form.store_name} onChange={f('store_name')} placeholder="My Brand" maxLength={120} />
            </div>
            <div>
              <label className="pf-label" htmlFor="tagline">Tagline</label>
              <input id="tagline" className="pf-input" value={form.tagline} onChange={f('tagline')} placeholder="Modern essentials, made to last" maxLength={200} />
            </div>
            <div className="pf-grid pf-grid-2" style={{ gap: 12 }}>
              <div>
                <label className="pf-label" htmlFor="hero-title">Shop hero headline</label>
                <input id="hero-title" className="pf-input" value={form.hero_title} onChange={f('hero_title')} placeholder="New Season Edit" maxLength={120} />
              </div>
              <div>
                <label className="pf-label" htmlFor="hero-sub">Shop hero sub-headline</label>
                <input id="hero-sub" className="pf-input" value={form.hero_subtitle} onChange={f('hero_subtitle')} placeholder="Curated pieces for everyday style" maxLength={300} />
              </div>
            </div>
            <div>
              <label className="pf-label" htmlFor="logo-url">Logo URL</label>
              <input id="logo-url" className="pf-input" value={form.logo_url} onChange={f('logo_url')} placeholder="https://your-logo.png" />
            </div>
            <div>
              <label className="pf-label" htmlFor="theme-color">Accent colour (both websites)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <input id="theme-color" type="color" value={form.theme_color} onChange={f('theme_color')} style={{ width: 48, height: 40, padding: 2, border: '1px solid var(--border)', background: 'var(--bg)', cursor: 'pointer' }} />
                <code style={{ fontSize: 13 }}>{form.theme_color}</code>
                <div style={{ display: 'flex', gap: 6, marginLeft: 4 }}>
                  {COLOR_PRESETS.map((c) => (
                    <button key={c} type="button" aria-label={`Use colour ${c}`} onClick={() => { setSaved(false); setForm({ ...form, theme_color: c }); }}
                      style={{ width: 24, height: 24, background: c, border: form.theme_color.toLowerCase() === c.toLowerCase() ? '2px solid var(--text)' : '1px solid var(--border)', cursor: 'pointer' }} />
                  ))}
                </div>
              </div>
            </div>
            <div>
              <label className="pf-label" htmlFor="announcement">Announcement bar</label>
              <input id="announcement" className="pf-input" value={form.announcement} onChange={f('announcement')} placeholder="Free shipping on orders over ₹999" maxLength={300} />
            </div>
            <div className="pf-grid pf-grid-2" style={{ gap: 12 }}>
              <div>
                <label className="pf-label" htmlFor="seo-title">SEO title</label>
                <input id="seo-title" className="pf-input" value={form.seo_title} onChange={f('seo_title')} maxLength={120} />
              </div>
              <div>
                <label className="pf-label" htmlFor="seo-desc">SEO description</label>
                <textarea id="seo-desc" className="pf-textarea" rows={2} value={form.seo_description} onChange={f('seo_description')} maxLength={300} />
              </div>
            </div>
          </div>

          <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
            <div>
              <h3 style={{ margin: '0 0 4px' }}>Business website — full details</h3>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                Your second included website: a branded business site with story, services and contact details, linked to your online store at <code>/site/{slug || 'your-slug'}</code>.
              </p>
            </div>
            <div>
              <label className="pf-label" htmlFor="biz-headline">Business headline</label>
              <input id="biz-headline" className="pf-input" value={form.business_headline} onChange={f('business_headline')} placeholder="Thoughtfully made, for everyday living" maxLength={140} />
            </div>
            <div>
              <label className="pf-label" htmlFor="biz-tagline">Business tagline</label>
              <textarea id="biz-tagline" className="pf-textarea" rows={2} value={form.business_tagline} onChange={f('business_tagline')} placeholder="A short introduction shown under the headline on your business website." maxLength={400} />
            </div>
            <div>
              <label className="pf-label" htmlFor="biz-about">About us</label>
              <textarea id="biz-about" className="pf-textarea" rows={4} value={form.about} onChange={f('about')} placeholder={'Tell visitors your story, what you stand for and why they should shop with you.\n\nSeparate paragraphs with a blank line.'} maxLength={4000} />
            </div>
            <div>
              <label className="pf-label" htmlFor="biz-services">Services / offerings</label>
              <textarea id="biz-services" className="pf-textarea" rows={4} value={form.services} onChange={f('services')} placeholder={'Personal styling | One-to-one sessions tailored to you\nMade to measure | Perfect fit, crafted for you\nGift wrapping | Beautifully packed, ready to give'} maxLength={4000} />
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>One service per line. Use <code>Service name | Short description</code> — description is optional. Up to 12 services.</p>
            </div>
            <div className="pf-grid pf-grid-2" style={{ gap: 12 }}>
              <div>
                <label className="pf-label" htmlFor="cta-label">Button label</label>
                <input id="cta-label" className="pf-input" value={form.cta_label} onChange={f('cta_label')} placeholder="Book a consultation" maxLength={60} />
              </div>
              <div>
                <label className="pf-label" htmlFor="cta-url">Button link</label>
                <input id="cta-url" className="pf-input" value={form.cta_url} onChange={f('cta_url')} placeholder="https://… or leave empty for Contact section" maxLength={500} />
              </div>
            </div>
            <div className="pf-grid pf-grid-2" style={{ gap: 12 }}>
              <div>
                <label className="pf-label" htmlFor="contact-email">Contact email</label>
                <input id="contact-email" className="pf-input" type="email" value={form.contact_email} onChange={f('contact_email')} placeholder="hello@yourbrand.com" maxLength={200} />
              </div>
              <div>
                <label className="pf-label" htmlFor="contact-phone">Phone</label>
                <input id="contact-phone" className="pf-input" value={form.contact_phone} onChange={f('contact_phone')} placeholder="+91 98765 43210" maxLength={60} />
              </div>
              <div>
                <label className="pf-label" htmlFor="contact-whatsapp">WhatsApp number</label>
                <input id="contact-whatsapp" className="pf-input" value={form.whatsapp_number} onChange={f('whatsapp_number')} placeholder="919876543210 (country code, digits only)" maxLength={40} />
              </div>
              <div>
                <label className="pf-label" htmlFor="contact-hours">Opening hours</label>
                <input id="contact-hours" className="pf-input" value={form.contact_hours} onChange={f('contact_hours')} placeholder="Mon–Sat, 10:00–19:00" maxLength={200} />
              </div>
            </div>
            <div>
              <label className="pf-label" htmlFor="contact-address">Address</label>
              <textarea id="contact-address" className="pf-textarea" rows={2} value={form.contact_address} onChange={f('contact_address')} placeholder="Shop 12, Main Market, Your City" maxLength={400} />
            </div>
            <div className="pf-grid pf-grid-2" style={{ gap: 12 }}>
              <div>
                <label className="pf-label" htmlFor="instagram-url">Instagram URL</label>
                <input id="instagram-url" className="pf-input" value={form.instagram_url} onChange={f('instagram_url')} placeholder="https://instagram.com/yourbrand" maxLength={300} />
              </div>
              <div>
                <label className="pf-label" htmlFor="facebook-url">Facebook URL</label>
                <input id="facebook-url" className="pf-input" value={form.facebook_url} onChange={f('facebook_url')} placeholder="https://facebook.com/yourbrand" maxLength={300} />
              </div>
            </div>
          </div>

          <div className="pf-card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="pf-btn pf-btn-primary" disabled={saving || !domainRow} onClick={save}>{saving ? 'Saving…' : 'Save both websites'}</button>
            {slug && <button type="button" className="pf-btn" onClick={openBusiness}>Visit business website ↗</button>}
            {slug && <button type="button" className="pf-btn" onClick={openStore}>Visit shopping website ↗</button>}
            {saved && <span style={{ fontSize: 12.5, color: 'var(--success)' }}>Saved — both websites are updated.</span>}
          </div>
        </div>

        <div className="pf-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div><div className="pf-label" style={{ marginBottom: 2 }}>Live preview</div><strong style={{ fontSize: 14 }}>{previewTab === 'shop' ? shownHost : `${slug || 'yourbrand'}.${host}/site`}</strong></div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className={`pf-btn ${previewTab === 'shop' ? 'pf-btn-primary' : ''}`} onClick={() => setPreviewTab('shop')} style={{ padding: '7px 12px', fontSize: 11 }}>Shopping site</button>
              <button type="button" className={`pf-btn ${previewTab === 'site' ? 'pf-btn-primary' : ''}`} onClick={() => setPreviewTab('site')} style={{ padding: '7px 12px', fontSize: 11 }}>Business site</button>
            </div>
          </div>
          {previewTab === 'shop' ? (
            <div className="store-pv" style={{ ['--pv-accent' as string]: form.theme_color || '#141414', ['--pv-ink' as string]: ink }}>
              {form.announcement && <div className="store-pv-announce">{form.announcement}</div>}
              <div className="store-pv-head">
                <div className="store-pv-brand">
                  {form.logo_url && <img src={form.logo_url} alt="" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />}
                  <strong>{form.store_name || 'Your store'}</strong>
                </div>
                <span className="store-pv-nav">Collection · Our Story</span>
              </div>
              <div className="store-pv-hero">
                <div>
                  <span className="store-pv-eyebrow">New Season · {form.store_name || 'Your store'}</span>
                  <h4>{form.hero_title || form.store_name || 'Your headline'}</h4>
                  <p>{form.hero_subtitle || form.tagline || 'Add a short line about what makes your store special.'}</p>
                  <span className="store-pv-btn">Shop the collection</span>
                </div>
                <div className="store-pv-media">{(form.store_name || 'S').charAt(0).toUpperCase()}</div>
              </div>
              <div className="store-pv-grid">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="store-pv-item"><div className="store-pv-img" /><div className="store-pv-line" /><div className="store-pv-line short" /></div>
                ))}
              </div>
            </div>
          ) : (
            <div className="store-pv" style={{ ['--pv-accent' as string]: form.theme_color || '#141414', ['--pv-ink' as string]: ink }}>
              {form.announcement && <div className="store-pv-announce">{form.announcement}</div>}
              <div className="store-pv-head">
                <div className="store-pv-brand">
                  {form.logo_url && <img src={form.logo_url} alt="" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />}
                  <strong>{form.store_name || 'Your brand'}</strong>
                </div>
                <span className="store-pv-nav">About · Contact · Shop online</span>
              </div>
              <div className="store-pv-hero">
                <div>
                  <span className="store-pv-eyebrow">{form.store_name || 'Your brand'} · Official Website</span>
                  <h4>{form.business_headline || form.store_name || 'Your business headline'}</h4>
                  <p>{form.business_tagline || form.tagline || 'Tell visitors what your brand does and why they should shop with you.'}</p>
                  <span className="store-pv-btn">Shop the collection</span>
                  {form.cta_label && <span className="store-pv-btn" style={{ marginLeft: 8, background: 'transparent', color: 'var(--pv-ink)', border: '1px solid var(--pv-ink)' }}>{form.cta_label}</span>}
                </div>
                <div className="store-pv-media">{(form.store_name || 'B').charAt(0).toUpperCase()}</div>
              </div>
              {previewServices.length > 0 && (
                <div style={{ display: 'grid', gap: 8, padding: '4px 18px 18px' }}>
                  <span className="store-pv-eyebrow">Our services</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
                    {previewServices.slice(0, 4).map((s, i) => (
                      <div key={`${s.name}-${i}`} style={{ border: '1px solid var(--border)', padding: '10px 10px', background: 'var(--bg)' }}>
                        <strong style={{ display: 'block', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.name}</strong>
                        {s.desc && <span style={{ fontSize: 10.5, color: 'var(--text-secondary)', lineHeight: 1.45, display: 'block', marginTop: 4 }}>{s.desc.slice(0, 70)}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {(form.contact_email || form.contact_phone || form.contact_address) && (
                <div style={{ padding: '0 18px 18px', display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11, color: 'var(--text-secondary)' }}>
                  {form.contact_email && <span>✉ {form.contact_email}</span>}
                  {form.contact_phone && <span>☎ {form.contact_phone}</span>}
                  {form.contact_address && <span>⌖ {form.contact_address.slice(0, 48)}</span>}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
