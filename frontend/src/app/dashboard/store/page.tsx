'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { fetchMe, platformJson, type MePayload } from '@/lib/platform/data';
import { Skeletons } from '@/components/platform/ui';

export default function StoreSettingsPage() {
  const { showToast } = useToast();
  const [me, setMe] = useState<MePayload | null>(null);
  const [form, setForm] = useState({ store_name: '', tagline: '', logo_url: '', theme_color: '#6d28d9', announcement: '', seo_title: '', seo_description: '' });
  useEffect(() => {
    fetchMe().then((m) => {
      setMe(m);
      const d: any = (m.domains.find((x) => x.is_primary) || m.domains[0])?.settings_json || {};
      setForm({ store_name: d.store_name || '', tagline: d.tagline || '', logo_url: d.logo_url || '', theme_color: d.theme_color || '#6d28d9', announcement: d.announcement || '', seo_title: d.seo_title || '', seo_description: d.seo_description || '' });
    }).catch((e) => showToast(e.message, 'error'));
  }, []); // eslint-disable-line
  if (!me) return <Skeletons rows={1} />;
  const features = (me.subscription?.plan as any)?.features_json || {};
  const save = async () => { try { await platformJson('/api/platform/domains', { method: 'POST', body: JSON.stringify({ action: 'theme', settings: form }) }); showToast('Store settings saved', 'success'); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } };
  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="pf-grid pf-grid-2">
      <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
        <h3 style={{ margin: 0 }}>Storefront theme, logo &amp; SEO</h3>
        {features.white_label === false && <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Workspace controls below still apply; platform footer/brand removal needs a white-label plan.</p>}
        <div><label className="pf-label">Store name</label><input className="pf-input" value={form.store_name} onChange={f('store_name')} /></div>
        <div><label className="pf-label">Tagline</label><input className="pf-input" value={form.tagline} onChange={f('tagline')} /></div>
        <div><label className="pf-label">Logo URL</label><input className="pf-input" value={form.logo_url} onChange={f('logo_url')} placeholder="https://…" /></div>
        <div><label className="pf-label">Theme color</label><input type="color" value={form.theme_color} onChange={f('theme_color')} style={{ width: 64, height: 40 }} /> <span>{form.theme_color}</span></div>
        <div><label className="pf-label">Announcement banner</label><input className="pf-input" value={form.announcement} onChange={f('announcement')} /></div>
        <button className="pf-btn pf-btn-primary" onClick={save}>Save store settings</button>
      </div>
      <div className="pf-card" style={{ display: 'grid', gap: 12, height: 'fit-content' }}>
        <h3 style={{ margin: 0 }}>SEO metadata</h3>
        <div><label className="pf-label">SEO title</label><input className="pf-input" value={form.seo_title} onChange={f('seo_title')} /></div>
        <div><label className="pf-label">SEO description</label><textarea className="pf-textarea" rows={4} value={form.seo_description} onChange={f('seo_description')} /></div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Applied on your tenant storefront at <code>&lt;slug&gt;.yourdomain.com</code> (title/description/OpenGraph).</p>
      </div>
    </div>
  );
}
