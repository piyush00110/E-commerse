/* eslint-disable @next/next/no-img-element -- tenant logo/product URLs are arbitrary external hosts */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { adminClient, publicServerClient } from '@/lib/platform/supabase-server';
import { rootHost } from '@/lib/platform/constants';
import '../store.css';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
// Tenant settings must go live immediately after saving in the dashboard —
// never serve a cached Supabase response.
export const fetchCache = 'force-no-store';

interface TenantProduct {
  id: string;
  name: string;
  price: number | string;
  images?: unknown;
  description?: string | null;
}

interface TenantSettings {
  store_name?: string;
  tagline?: string;
  hero_title?: string;
  hero_subtitle?: string;
  logo_url?: string;
  theme_color?: string;
  announcement?: string;
  seo_title?: string;
  seo_description?: string;
}

function parseImages(images: unknown): string[] {
  if (Array.isArray(images)) return images.filter((x): x is string => typeof x === 'string' && !!x);
  if (typeof images === 'string' && images.trim()) {
    try {
      const parsed = JSON.parse(images);
      if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string' && !!x);
    } catch { /* single URL string */ }
    if (/^https?:\/\//.test(images)) return [images];
  }
  return [];
}

/** Pick a readable ink colour (#111 or #fff) for text sitting on the accent colour. */
function contrastInk(hex: string): string {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255; const g = (n >> 8) & 255; const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#141414' : '#ffffff';
}

/** Tenant storefront — reached via <slug>.<root> rewrite (middleware) or
 *  directly at /store/<slug>. Resolves the domain row (theme/SEO/owner) and
 *  renders that owner's catalogue in the AJIO editorial theme. */
async function loadTenant(slug: string) {
  const admin = adminClient() || publicServerClient();
  if (!admin) return null;
  const { data: domain } = await admin.from('domains').select('*').eq('subdomain_slug', slug).maybeSingle();
  if (!domain) return null;
  const settings = ((domain.settings_json || {}) as TenantSettings);
  let products: TenantProduct[] = []; let totalCount = 0;
  try {
    // Global product catalogue (products are not owner-scoped in this schema).
    const r = await admin.from('products').select('id,name,price,images,description', { count: 'exact' })
      .order('created_at', { ascending: false }).limit(24);
    products = (r.data || []) as TenantProduct[]; totalCount = r.count || 0;
  } catch { /* products optional */ }
  let whiteLabel = false;
  try {
    const { data: features } = await admin.rpc('tenant_features', { p_user: domain.user_id });
    whiteLabel = !!(features as { white_label?: boolean } | null)?.white_label;
  } catch { /* treat as non white-label */ }
  return { domain, settings, products, totalCount, whiteLabel };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = await loadTenant(slug).catch(() => null);
  if (!t) return { title: 'Store not found', robots: { index: false, follow: false } };
  const s = t.settings || {};
  const storeName = s.store_name || slug;
  return {
    title: s.seo_title || `${storeName} — Online Store`,
    description: s.seo_description || s.tagline || `Shop the latest collection at ${storeName}.`,
    openGraph: {
      title: s.seo_title || storeName,
      description: s.seo_description || s.tagline || undefined,
      type: 'website',
    },
  };
}

export default async function TenantStorePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = await loadTenant(slug);
  if (!t) notFound();
  const { settings, products, totalCount, whiteLabel } = t;
  const accent = /^#[0-9a-fA-F]{6}$/.test(settings.theme_color || '') ? (settings.theme_color as string) : '#141414';
  const accentInk = contrastInk(accent);
  const storeName = settings.store_name || slug;
  const heroTitle = settings.hero_title || storeName;
  const heroSubtitle = settings.hero_subtitle || settings.tagline || 'A curated collection, thoughtfully selected.';
  const configuredRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || '').trim();
  const root = rootHost();
  // Canonical platform origin for catalogue/checkout links (tenant product pages
  // live on the main storefront, not under the tenant subdomain rewrite).
  const platformOrigin = process.env.NEXT_PUBLIC_SITE_URL
    ? process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, '')
    : configuredRoot
      ? `https://${root.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}`
      : 'http://localhost:3000';
  const siteUrl = configuredRoot ? platformOrigin : (process.env.NEXT_PUBLIC_SITE_URL || '/');
  // The owner's companion business website (included with every plan).
  const businessUrl = configuredRoot
    ? `https://${configuredRoot.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}/site/${slug}`
    : `${platformOrigin}/site/${slug}`;
  const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
  const heroImages = products.map((p) => parseImages(p.images)[0]).filter(Boolean);
  const heroImage = heroImages[0];

  return (
    <main className="tenant-store" style={{ ['--tenant-accent' as string]: accent, ['--tenant-accent-ink' as string]: accentInk }}>
      {settings.announcement && <div className="ts-announce">{settings.announcement}</div>}

      <header className="ts-head">
        <Link href="/" className="ts-brand">
          {settings.logo_url ? <img src={settings.logo_url} alt="" className="ts-logo" /> : null}
          <span className="ts-wordmark">{storeName}</span>
        </Link>
        <nav className="ts-nav" aria-label="Store navigation">
          <a href="#products">Collection</a>
          <a href="/products">All Products</a>
          <a href="/cart">Cart</a>
          <a href="/account">Account</a>
          <a href={businessUrl}>Our Story</a>
          <a href={platformOrigin}>Main store</a>
        </nav>
      </header>

      <section className="ts-hero">
        <div className="ts-hero-copy">
          <span className="ts-eyebrow">New Season · {storeName}</span>
          <h1>{heroTitle}</h1>
          <p>{heroSubtitle}</p>
          <a className="ts-btn" href="#products">Shop the collection</a>
        </div>
        <div className="ts-hero-media">
          {heroImage ? <img src={heroImage} alt={storeName} /> : <div className="ts-monogram">{storeName.charAt(0).toUpperCase()}</div>}
        </div>
      </section>

      <div className="ts-promise" aria-label="Store promises">
        <div>Secure Checkout</div>
        <div>Fast Delivery</div>
        <div>Easy Returns</div>
      </div>

      <section className="ts-section" id="products">
        <div className="ts-section-head">
          <div>
            <span className="ts-eyebrow">Curated for you</span>
            <h2>The Collection</h2>
          </div>
          <span className="ts-count">{totalCount || products.length} {totalCount === 1 ? 'piece' : 'pieces'}</span>
        </div>
        <div className="ts-grid">
          {products.length === 0 && <p className="ts-empty">No products published yet. New arrivals are on the way.</p>}
          {products.map((p) => {
            const imgs = parseImages(p.images);
            const price = Number(p.price || 0);
            return (
              <a key={p.id} href={`/products/${p.id}`} className="ts-card">
                <div className="ts-card-media">
                  {imgs[0] ? <img src={imgs[0]} alt={p.name} loading="lazy" /> : <div className="ts-monogram" style={{ fontSize: '2.4rem' }}>{p.name.charAt(0).toUpperCase()}</div>}
                </div>
                <div className="ts-card-body">
                  <h3 className="ts-card-name">{p.name}</h3>
                  {p.description && <p className="ts-card-desc">{String(p.description).slice(0, 120)}</p>}
                  <strong className="ts-card-price">{money(price)}</strong>
                  <span className="ts-card-link">View product →</span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      <footer className="ts-foot">
        <span>© {new Date().getFullYear()} {storeName}</span>
        {!whiteLabel && <span>Powered by <a href={siteUrl} target="_blank" rel="noopener noreferrer">{root}</a></span>}
      </footer>
    </main>
  );
}
