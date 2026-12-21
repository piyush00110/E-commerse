/* eslint-disable @next/next/no-img-element -- tenant logo URLs are arbitrary external hosts */
'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/context/ToastContext';
import { fetchMe, platformJson, type MePayload } from '@/lib/platform/data';
import { tenantUrl } from '@/lib/platform/constants';
import { useRootHost } from '@/lib/platform/useRootHost';
import { Skeletons } from '@/components/platform/ui';

const EMPTY_FORM = {
  store_name: '', tagline: '', hero_title: '', hero_subtitle: '', logo_url: '',
  theme_color: '#141414', announcement: '', seo_title: '', seo_description: '',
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

export default function StoreSettingsPage() {
  const { showToast } = useToast();
  const host = useRootHost();
  const [me, setMe] = useState<MePayload | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchMe().then((m) => {
      setMe(m);
      const row = m.domains.find((x) => x.is_primary) || m.domains[0];
      const d: any = row?.settings_json || {};
      setForm({
        store_name: d.store_name || row?.subdomain_slug || (m.user.name || m.user.email.split('@')[0] || ''),
        tagline: d.tagline || '', hero_title: d.hero_title || '', hero_subtitle: d.hero_subtitle || '',
        logo_url: d.logo_url || '', theme_color: d.theme_color || '#141414', announcement: d.announcement || '',
        seo_title: d.seo_title || '', seo_description: d.seo_description || '',
      });
    }).catch((e) => showToast(e.message, 'error'));
  }, []); // eslint-disable-line

  const domainRow = me ? (me.domains.find((x) => x.is_primary) || me.domains[0]) : undefined;
  const slug = me?.domains.find((d) => d.subdomain_slug)?.subdomain_slug || '';
  const features = ((me?.subscription?.plan as any)?.features_json || {}) as Record<string, boolean>;
  const ink = useMemo(() => inkFor(form.theme_color || '#141414'), [form.theme_color]);

  if (!me) return <Skeletons rows={1} />;

  const save = async () => {
    if (!form.store_name.trim()) { showToast('Store name is required', 'warning'); return; }
    setSaving(true); setSaved(false);
    try {
      await platformJson('/api/platform/domains', { method: 'POST', body: JSON.stringify({ action: 'theme', settings: form }) });
      showToast('Store settings saved', 'success'); setSaved(true);
    } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); }
    finally { setSaving(false); }
  };
  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setSaved(false); setForm({ ...form, [k]: e.target.value }); };
  const openStore = () => { if (slug) window.open(tenantUrl(slug), '_blank', 'noopener'); };
  const shownHost = slug ? `${slug}.${host}` : `yourbrand.${host}`;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {!domainRow && (
        <div className="pf-card" style={{ borderColor: '#c9b28a', display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>Claim your free store subdomain first — then you can publish these theme settings.</span>
          <Link href="/dashboard/domains" className="pf-btn pf-btn-primary">Claim subdomain →</Link>
        </div>
      )}

      <div className="pf-grid pf-grid-2" style={{ alignItems: 'start' }}>
        <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
          <div>
            <h3 style={{ margin: '0 0 4px' }}>Brand &amp; storefront theme</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>Change your store name, colours and layout copy. Changes go live on <code>{shownHost}</code>.</p>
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
              <label className="pf-label" htmlFor="hero-title">Hero headline</label>
              <input id="hero-title" className="pf-input" value={form.hero_title} onChange={f('hero_title')} placeholder="New Season Edit" maxLength={120} />
            </div>
            <div>
              <label className="pf-label" htmlFor="hero-sub">Hero sub-headline</label>
              <input id="hero-sub" className="pf-input" value={form.hero_subtitle} onChange={f('hero_subtitle')} placeholder="Curated pieces for everyday style" maxLength={300} />
            </div>
          </div>
          <div>
            <label className="pf-label" htmlFor="logo-url">Logo URL</label>
            <input id="logo-url" className="pf-input" value={form.logo_url} onChange={f('logo_url')} placeholder="https://your-logo.png" />
          </div>
          <div>
            <label className="pf-label" htmlFor="theme-color">Accent colour</label>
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
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="pf-btn pf-btn-primary" disabled={saving || !domainRow} onClick={save}>{saving ? 'Saving…' : 'Save store settings'}</button>
            {slug && <button type="button" className="pf-btn" onClick={openStore}>Visit live store ↗</button>}
            {saved && <span style={{ fontSize: 12.5, color: 'var(--success)' }}>Saved — your storefront is updated.</span>}
          </div>
        </div>

        <div className="pf-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div><div className="pf-label" style={{ marginBottom: 2 }}>Live preview</div><strong style={{ fontSize: 14 }}>{shownHost}</strong></div>
            <span className="pf-badge">Updates as you type</span>
          </div>
          <div className="store-pv" style={{ ['--pv-accent' as string]: form.theme_color || '#141414', ['--pv-ink' as string]: ink }}>
            {form.announcement && <div className="store-pv-announce">{form.announcement}</div>}
            <div className="store-pv-head">
              <div className="store-pv-brand">
                {form.logo_url && <img src={form.logo_url} alt="" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />}
                <strong>{form.store_name || 'Your store'}</strong>
              </div>
              <span className="store-pv-nav">Collection · New in</span>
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
    </div>
  );
}
