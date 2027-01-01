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
  // New business website sections (JSON strings)
  team_members: '', testimonials: '', portfolio: '', faq: '', pricing_packages: '',
  trust_badges: '', blog_posts: '',
  newsletter_provider: 'none', newsletter_list_id: '', newsletter_api_key: '', newsletter_double_optin: true,
  contact_form_enabled: true, contact_form_webhook: '', contact_form_email_to: '',
  portfolio_seo_title: '', portfolio_seo_description: '',
  blog_seo_title: '', blog_seo_description: '',
};

type FormState = typeof EMPTY_FORM;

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

/** JSON array editors: return (value, onChange) helpers */
function JsonArrayEditor<T extends Record<string, any>>({
  label, value, onChange, fields, itemLabel, help, maxItems = 12
}: {
  label: string; value: string; onChange: (v: string) => void;
  fields: { key: keyof T; label: string; type?: 'text' | 'textarea' | 'url' | 'number' | 'checkbox'; placeholder?: string; maxLength?: number }[];
  itemLabel: (item: T) => string; help?: string; maxItems?: number;
}) {
  const [items, setItems] = useState<T[]>(() => {
    try { return JSON.parse(value || '[]') as T[]; } catch { return []; }
  });
  useEffect(() => { onChange(JSON.stringify(items)); }, [items, onChange]);
  const add = () => setItems((prev) => [...prev, {} as T].slice(0, maxItems));
  const remove = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx));
  const update = (idx: number, field: keyof T, val: any) => setItems((prev) => prev.map((it, i) => i === idx ? { ...it, [field]: val } : it));

  return (
    <div>
      <label className="pf-label">{label} <span style={{ fontWeight: 400, fontSize: 11.5, color: 'var(--text-secondary)' }}>{items.length}/{maxItems}</span></label>
      {help && <p style={{ margin: '4px 0 8px', fontSize: 12, color: 'var(--text-secondary)' }}>{help}</p>}
      <div style={{ display: 'grid', gap: 10 }}>
        {items.map((item, i) => (
          <div key={i} style={{ border: '1px solid var(--border)', padding: 12, background: 'var(--bg)', display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 12.5 }}>{itemLabel(item) || `Item ${i + 1}`}</strong>
              <button type="button" className="pf-btn" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => remove(i)}>Remove</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              {fields.map((f) => (
                <div key={String(f.key)}>
                  <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginBottom: 4 }}>{f.label}</label>
                  {f.type === 'textarea' ? (
                    <textarea value={String(item[f.key] || '')} onChange={(e) => update(i, f.key, e.target.value)} placeholder={f.placeholder} maxLength={f.maxLength} rows={3} className="pf-textarea" style={{ minHeight: 60 }} />
                  ) : f.type === 'checkbox' ? (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                      <input type="checkbox" checked={Boolean(item[f.key])} onChange={(e) => update(i, f.key, e.target.checked)} />
                      <span style={{ fontSize: 12.5 }}>{f.label}</span>
                    </label>
                  ) : (
                    <input type={f.type || 'text'} value={String(item[f.key] || '')} onChange={(e) => update(i, f.key, e.target.value)} placeholder={f.placeholder} maxLength={f.maxLength} className="pf-input" />
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {items.length < maxItems && <button type="button" className="pf-btn" onClick={add} style={{ justifySelf: 'start' }}>+ Add {itemLabel({} as T) || 'item'}</button>}
      </div>
    </div>
  );
}

export default function StoreSettingsPage() {
  const { showToast } = useToast();
  const host = useRootHost();
  const [me, setMe] = useState<MePayload | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [previewTab, setPreviewTab] = useState<'shop' | 'site'>('shop');
  const [activeSection, setActiveSection] = useState<'shop' | 'business' | 'sections'>('shop');

  useEffect(() => {
    fetchMe().then((m) => {
      setMe(m);
      const row = m.domains.find((x) => x.is_primary) || m.domains[0];
      const d: Record<string, unknown> = row?.settings_json || {};
      const next: FormState = { ...EMPTY_FORM };
      (Object.keys(EMPTY_FORM) as (keyof FormState)[]).forEach((k) => {
        const val = d[k];
        if (typeof val === 'string' && val) {
          (next as Record<string, string | boolean>)[k] = val;
        } else if (typeof val === 'boolean') {
          (next as Record<string, string | boolean>)[k] = val;
        }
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
  const ink = useMemo(() => inkFor((form.theme_color as string) || '#141414'), [form.theme_color]);
  const previewServices = useMemo(() => parseServices(form.services as string), [form.services]);

  if (!me) return <Skeletons rows={1} />;

  const save = async () => {
    if (!(form.store_name as string).trim()) { showToast('Store name is required', 'warning'); return; }
    setSaving(true); setSaved(false);
    try {
      await platformJson('/api/platform/domains', { method: 'POST', body: JSON.stringify({ action: 'theme', settings: form }) });
      showToast('Both websites saved', 'success'); setSaved(true);
    } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); }
    finally { setSaving(false); }
  };
  const f = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => { setSaved(false); setForm({ ...form, [k]: e.target.value }); };
  const fJson = (k: keyof FormState) => (v: string) => { setSaved(false); setForm({ ...form, [k]: v }); };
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

      {/* Section tabs */}
      <div className="pf-card" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', background: 'var(--bg)' }}>
        {(['shop', 'business', 'sections'] as const).map((s) => (
          <button key={s} type="button" className={`pf-btn ${activeSection === s ? 'pf-btn-primary' : ''}`} onClick={() => setActiveSection(s)} style={{ padding: '8px 14px', fontSize: 12.5 }}>
            {s === 'shop' ? '🛒 Shopping site' : s === 'business' ? '🌐 Business site' : '🧩 Sections'}
          </button>
        ))}
      </div>

      {activeSection === 'shop' && (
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

            <div className="pf-card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button className="pf-btn pf-btn-primary" disabled={saving || !domainRow} onClick={save}>{saving ? 'Saving…' : 'Save both websites'}</button>
              {slug && <button type="button" className="pf-btn" onClick={openBusiness}>Visit business website ↗</button>}
              {slug && <button type="button" className="pf-btn" onClick={openStore}>Visit shopping website ↗</button>}
              {saved && <span style={{ fontSize: 12.5, color: 'var(--success)' }}>Saved — both websites are updated.</span>}
            </div>
          </div>

          <div className="pf-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div><div className="pf-label" style={{ marginBottom: 2 }}>Live preview</div><strong style={{ fontSize: 14 }}>{shownHost}</strong></div>
              <span className="pf-badge">Shopping site preview</span>
            </div>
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
          </div>
        </div>
      )}

      {activeSection === 'business' && (
        <div className="pf-grid pf-grid-2" style={{ alignItems: 'start' }}>
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <div>
                <h3 style={{ margin: '0 0 4px' }}>Business website — core content</h3>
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
              <div><div className="pf-label" style={{ marginBottom: 2 }}>Live preview</div><strong style={{ fontSize: 14 }}>{`${slug || 'yourbrand'}.${host}/site`}</strong></div>
              <span className="pf-badge">Business site preview</span>
            </div>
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
          </div>
        </div>
      )}

      {activeSection === 'sections' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0 }}>Business website — extra sections</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>Enable and configure additional content blocks. All data is stored as JSON and renders automatically on your business site.</p>
          </div>

          <div className="pf-grid pf-grid-2">
            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <h4 style={{ margin: 0 }}>Trust badges / Certifications</h4>
              <JsonArrayEditor
                label="Badges" value={form.trust_badges} onChange={fJson('trust_badges')}
                fields={[
                  { key: 'label', label: 'Label', placeholder: 'ISO 9001 Certified', maxLength: 60 },
                  { key: 'icon_url', label: 'Icon URL', type: 'url', placeholder: 'https://.../badge.svg', maxLength: 500 },
                  { key: 'link_url', label: 'Link URL (optional)', type: 'url', placeholder: 'https://...', maxLength: 500 },
                ]}
                itemLabel={(it) => it.label || 'Badge'}
                help="Shown as a horizontal strip of badge icons with labels."
              />
            </div>

            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <h4 style={{ margin: 0 }}>Portfolio / Gallery</h4>
              <JsonArrayEditor
                label="Projects" value={form.portfolio} onChange={fJson('portfolio')}
                fields={[
                  { key: 'title', label: 'Title', placeholder: 'Brand Identity for Acme Co.', maxLength: 100 },
                  { key: 'category', label: 'Category', placeholder: 'Branding', maxLength: 40 },
                  { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short description...', maxLength: 500 },
                  { key: 'image_url', label: 'Image URL', type: 'url', placeholder: 'https://.../project.jpg', maxLength: 500 },
                  { key: 'link_url', label: 'Link URL (optional)', type: 'url', placeholder: 'https://...', maxLength: 500 },
                ]}
                itemLabel={(it) => it.title || 'Project'}
                help="Grid of project cards with image, title, category, description and optional link."
              />
            </div>

            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <h4 style={{ margin: 0 }}>Testimonials</h4>
              <JsonArrayEditor
                label="Testimonials" value={form.testimonials} onChange={fJson('testimonials')}
                fields={[
                  { key: 'name', label: 'Name', placeholder: 'Priya Sharma', maxLength: 80 },
                  { key: 'role', label: 'Role', placeholder: 'Founder', maxLength: 60 },
                  { key: 'company', label: 'Company', placeholder: 'Acme Inc.', maxLength: 80 },
                  { key: 'content', label: 'Testimonial', type: 'textarea', placeholder: '"Absolutely loved working with them..."', maxLength: 800 },
                  { key: 'rating', label: 'Rating (1-5)', type: 'number', placeholder: '5', maxLength: 1 },
                  { key: 'avatar_url', label: 'Avatar URL', type: 'url', placeholder: 'https://.../avatar.jpg', maxLength: 500 },
                ]}
                itemLabel={(it) => it.name || 'Testimonial'}
                help="Quote cards with name, role, company, star rating and optional avatar."
              />
            </div>

            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <h4 style={{ margin: 0 }}>Team members</h4>
              <JsonArrayEditor
                label="Team" value={form.team_members} onChange={fJson('team_members')}
                fields={[
                  { key: 'name', label: 'Name', placeholder: 'Arjun Patel', maxLength: 80 },
                  { key: 'role', label: 'Role', placeholder: 'Creative Director', maxLength: 60 },
                  { key: 'bio', label: 'Bio', type: 'textarea', placeholder: 'Short bio...', maxLength: 500 },
                  { key: 'photo_url', label: 'Photo URL', type: 'url', placeholder: 'https://.../photo.jpg', maxLength: 500 },
                  { key: 'linkedin_url', label: 'LinkedIn URL', type: 'url', placeholder: 'https://linkedin.com/in/...', maxLength: 500 },
                  { key: 'twitter_url', label: 'Twitter/X URL', type: 'url', placeholder: 'https://x.com/...', maxLength: 500 },
                ]}
                itemLabel={(it) => it.name || 'Team member'}
                help="Circular photo cards with name, role, bio and social links."
              />
            </div>

            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <h4 style={{ margin: 0 }}>FAQ</h4>
              <JsonArrayEditor
                label="FAQ items" value={form.faq} onChange={fJson('faq')}
                fields={[
                  { key: 'question', label: 'Question', placeholder: 'What is your return policy?', maxLength: 200 },
                  { key: 'answer', label: 'Answer', type: 'textarea', placeholder: 'Our return policy allows...', maxLength: 1000 },
                  { key: 'category', label: 'Category', placeholder: 'Shipping', maxLength: 40 },
                ]}
                itemLabel={(it) => it.question || 'FAQ'}
                help="Accordion-style FAQ grouped by category."
              />
            </div>

            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <h4 style={{ margin: 0 }}>Pricing packages</h4>
              <JsonArrayEditor
                label="Packages" value={form.pricing_packages} onChange={fJson('pricing_packages')}
                fields={[
                  { key: 'name', label: 'Name', placeholder: 'Starter', maxLength: 60 },
                  { key: 'price', label: 'Price', type: 'number', placeholder: '4999', maxLength: 10 },
                  { key: 'period', label: 'Period', placeholder: '/month', maxLength: 20 },
                  { key: 'features', label: 'Features (one per line)', type: 'textarea', placeholder: 'Feature 1\nFeature 2\nFeature 3', maxLength: 1000 },
                  { key: 'cta_label', label: 'CTA label', placeholder: 'Get started', maxLength: 40 },
                  { key: 'cta_url', label: 'CTA URL', type: 'url', placeholder: 'https://...', maxLength: 500 },
                  { key: 'highlighted', label: 'Highlighted (most popular)', type: 'checkbox' },
                ]}
                itemLabel={(it) => it.name || 'Package'}
                help="Pricing cards with feature lists, one can be marked as highlighted."
              />
            </div>

            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <h4 style={{ margin: 0 }}>Blog / News posts</h4>
              <JsonArrayEditor
                label="Posts" value={form.blog_posts} onChange={fJson('blog_posts')}
                fields={[
                  { key: 'title', label: 'Title', placeholder: 'Our Summer Collection is Here', maxLength: 120 },
                  { key: 'slug', label: 'URL slug', placeholder: 'summer-collection-launch', maxLength: 100 },
                  { key: 'excerpt', label: 'Excerpt', type: 'textarea', placeholder: 'Short summary...', maxLength: 400 },
                  { key: 'content', label: 'Full content (HTML/markdown)', type: 'textarea', placeholder: 'Full article content...', maxLength: 10000 },
                  { key: 'cover_image', label: 'Cover image URL', type: 'url', placeholder: 'https://.../cover.jpg', maxLength: 500 },
                  { key: 'author', label: 'Author', placeholder: 'Nova Threads Team', maxLength: 80 },
                  { key: 'published_at', label: 'Published date (ISO)', placeholder: '2026-01-15T10:00:00Z', maxLength: 30 },
                  { key: 'tags', label: 'Tags (comma-separated)', placeholder: 'launch, summer, collection', maxLength: 200 },
                ]}
                itemLabel={(it) => it.title || 'Post'}
                help="Blog cards shown in a grid. Individual post pages at /blog/<slug> (to be implemented)."
              />
            </div>

            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <h4 style={{ margin: 0 }}>Newsletter signup</h4>
              <div>
                <label className="pf-label" htmlFor="newsletter-provider">Provider</label>
                <select id="newsletter-provider" className="pf-input" value={form.newsletter_provider} onChange={f('newsletter_provider')}>
                  <option value="none">Disabled</option>
                  <option value="mailchimp">Mailchimp</option>
                  <option value="convertkit">ConvertKit</option>
                  <option value="custom">Custom webhook</option>
                </select>
              </div>
              <div>
                <label className="pf-label" htmlFor="newsletter-list-id">List ID / Audience ID</label>
                <input id="newsletter-list-id" className="pf-input" value={form.newsletter_list_id} onChange={f('newsletter_list_id')} placeholder="abc123 (from your provider)" maxLength={200} />
              </div>
              <div>
                <label className="pf-label" htmlFor="newsletter-api-key">API Key (stored in settings — consider env var for production)</label>
                <input id="newsletter-api-key" className="pf-input" type="password" value={form.newsletter_api_key} onChange={f('newsletter_api_key')} placeholder="••••••••" maxLength={500} />
              </div>
              <div>
                <label className="pf-label" htmlFor="newsletter-double-optin">
                  <input id="newsletter-double-optin" type="checkbox" checked={form.newsletter_double_optin} onChange={(e) => f('newsletter_double_optin')(e as any)} />
                  Double opt-in (recommended)
                </label>
              </div>
            </div>

            <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
              <h4 style={{ margin: 0 }}>Contact form (functional)</h4>
              <div>
                <label className="pf-label" htmlFor="contact-form-enabled">
                  <input id="contact-form-enabled" type="checkbox" checked={form.contact_form_enabled} onChange={(e) => f('contact_form_enabled')(e as any)} />
                  Enable contact form on business website
                </label>
              </div>
              <div>
                <label className="pf-label" htmlFor="contact-form-webhook">Webhook URL (optional)</label>
                <input id="contact-form-webhook" className="pf-input" type="url" value={form.contact_form_webhook} onChange={f('contact_form_webhook')} placeholder="https://your-webhook-endpoint.com/contact" maxLength={500} />
              </div>
              <div>
                <label className="pf-label" htmlFor="contact-form-email-to">Email to notify (optional)</label>
                <input id="contact-form-email-to" className="pf-input" type="email" value={form.contact_form_email_to} onChange={f('contact_form_email_to')} placeholder="hello@yourbrand.com" maxLength={300} />
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>Form submits to /api/platform/contact which forwards to webhook and/or sends email. Includes honeypot spam protection.</p>
            </div>
          </div>

          <div className="pf-card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="pf-btn pf-btn-primary" disabled={saving || !domainRow} onClick={save}>{saving ? 'Saving…' : 'Save both websites'}</button>
            {slug && <button type="button" className="pf-btn" onClick={openBusiness}>Visit business website ↗</button>}
            {slug && <button type="button" className="pf-btn" onClick={openStore}>Visit shopping website ↗</button>}
            {saved && <span style={{ fontSize: 12.5, color: 'var(--success)' }}>Saved — both websites are updated.</span>}
          </div>
        </div>
      )}
    </div>
  );
}
