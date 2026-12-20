/* eslint-disable @next/next/no-img-element -- tenant logo/product URLs are arbitrary external hosts; next/image would need a wildcard remote-pattern allowlist */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { adminClient } from '@/lib/platform/supabase-server';
import '../store.css';

export const dynamic = 'force-dynamic';

/** Tenant storefront — reached via <slug>.yourdomain.com rewrite (middleware)
 *  or directly at /store/<slug>. Resolves the domain row (theme/SEO/owner),
 *  then lists that owner's products from the existing catalogue. */
async function loadTenant(slug: string) {
  const admin = adminClient();
  if (!admin) return null;
  const { data: domain } = await admin.from('domains').select('*').eq('subdomain_slug', slug).maybeSingle();
  if (!domain) return null;
  const settings = (domain.settings_json || {}) as Record<string, string>;
  let products: any[] = []; let totalCount = 0;
  try {
    const q = admin.from('products').select('id,name,price,images,description', { count: 'exact' })
      .eq('user_id', domain.user_id).order('created_at', { ascending: false }).limit(24);
    const r = await q; products = r.data || []; totalCount = r.count || 0;
    if (!products.length) { // older schemas may not filter by owner — show catalogue with a note
      const r2 = await admin.from('products').select('id,name,price,images,description', { count: 'exact' }).limit(24);
      products = r2.data || []; totalCount = r2.count || 0;
    }
  } catch { /* products optional */ }
  return { domain, settings, products, totalCount };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = await loadTenant(slug).catch(() => null);
  const s = t?.settings || {};
  return {
    title: s.seo_title || s.store_name || `${slug} — Store`,
    description: s.seo_description || s.tagline || undefined,
  };
}

export default async function TenantStorePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = await loadTenant(slug);
  if (!t) notFound();
  const { settings, products, totalCount } = t;
  const accent = settings.theme_color || '#6d28d9';
  const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
  return (
    <main className="tenant-store" style={{ ['--tenant-accent' as string]: accent }}>
      <header className="tenant-head">
        {settings.logo_url ? <img src={settings.logo_url} alt="" className="tenant-logo" /> : null}
        <div><h1>{settings.store_name || slug}</h1>{settings.tagline && <p>{settings.tagline}</p>}</div>
        <span className="tenant-badge">{slug}.yourdomain.com</span>
      </header>
      {settings.announcement && <div className="tenant-announce">{settings.announcement}</div>}
      <section className="tenant-grid">
        {products.length === 0 && <p style={{ color: '#666' }}>No products published yet{auditNote(totalCount)}.</p>}
        {products.map((p: any) => (
          <article key={p.id} className="tenant-card">
            {p.images?.[0] && <img src={p.images[0]} alt={p.name} loading="lazy" />}
            <h3>{p.name}</h3><strong>{money(Number(p.price || 0))}</strong>
            {p.description && <p>{String(p.description).slice(0, 120)}</p>}
            <Link href="/products">View in main store →</Link>
          </article>
        ))}
      </section>
      <footer className="tenant-foot">Powered by YourDomain Commerce</footer>
    </main>
  );
}
function auditNote(_n: number) { return ''; }
