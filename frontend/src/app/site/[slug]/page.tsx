/* eslint-disable @next/next/no-img-element -- tenant logo/product URLs are arbitrary external hosts */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { adminClient, publicServerClient } from '@/lib/platform/supabase-server';
import { rootHost } from '@/lib/platform/constants';
import '../site.css';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
// Tenant settings must go live immediately after saving in the dashboard —
// never serve a cached Supabase response.
export const fetchCache = 'force-no-store';

interface BizProduct {
  id: string;
  name: string;
  price: number | string;
  images?: unknown;
  description?: string | null;
}

interface BusinessSettings {
  store_name?: string;
  tagline?: string;
  logo_url?: string;
  theme_color?: string;
  announcement?: string;
  seo_title?: string;
  seo_description?: string;
  business_headline?: string;
  business_tagline?: string;
  about?: string;
  services?: string;
  cta_label?: string;
  cta_url?: string;
  contact_email?: string;
  contact_phone?: string;
  contact_address?: string;
  contact_hours?: string;
  instagram_url?: string;
  facebook_url?: string;
  whatsapp_number?: string;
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

function contrastInk(hex: string): string {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255; const g = (n >> 8) & 255; const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#141414' : '#ffffff';
}

/** One service per line: `Service name | Short description` (description optional). */
function parseServices(raw?: string): { name: string; desc: string }[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 12)
    .map((line) => {
      const [name, ...rest] = line.split('|');
      return { name: name.trim().slice(0, 90), desc: rest.join('|').trim().slice(0, 320) };
    })
    .filter((s) => s.name);
}

function safeHref(value: string | undefined, fallback: string): string {
  const v = (value || '').trim();
  return /^(https?:\/\/|\/|#|mailto:|tel:)/i.test(v) ? v : fallback;
}

async function loadSite(slug: string) {
  const admin = adminClient() || publicServerClient();
  if (!admin) return null;
  const { data: domain } = await admin.from('domains').select('*').eq('subdomain_slug', slug).maybeSingle();
  if (!domain) return null;
  const settings = (domain.settings_json || {}) as BusinessSettings;
  let products: BizProduct[] = [];
  try {
    const r = await admin.from('products').select('id,name,price,images,description')
      .order('created_at', { ascending: false }).limit(4);
    products = (r.data || []) as BizProduct[];
  } catch { /* products optional */ }
  let whiteLabel = false;
  try {
    const { data: features } = await admin.rpc('tenant_features', { p_user: domain.user_id });
    whiteLabel = !!(features as { white_label?: boolean } | null)?.white_label;
  } catch { /* treat as non white-label */ }
  return { domain, settings, products, whiteLabel };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = await loadSite(slug).catch(() => null);
  if (!t) return { title: 'Website not found', robots: { index: false, follow: false } };
  const s = t.settings;
  const storeName = s.store_name || slug;
  const headline = s.business_headline || s.seo_title || `${storeName} — Official Website`;
  const description = s.business_tagline || s.tagline || s.seo_description || `Discover ${storeName} — our story, services and online store.`;
  return {
    title: headline,
    description,
    openGraph: { title: headline, description, type: 'website' },
  };
}

export default async function TenantBusinessSitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = await loadSite(slug);
  if (!t) notFound();
  const { settings, products, whiteLabel } = t;
  const accent = /^#[0-9a-fA-F]{6}$/.test(settings.theme_color || '') ? (settings.theme_color as string) : '#141414';
  const accentInk = contrastInk(accent);
  const storeName = settings.store_name || slug;

  const configuredRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || '').trim();
  const root = rootHost();
  const platformOrigin = process.env.NEXT_PUBLIC_SITE_URL
    ? process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, '')
    : configuredRoot
      ? `https://${root.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}`
      : 'http://localhost:3000';
  const siteOrigin = configuredRoot ? platformOrigin : (process.env.NEXT_PUBLIC_SITE_URL || '/');
  // Canonical shopping storefront URL (subdomain in production, /store path locally).
  const storeUrl = configuredRoot
    ? `https://${slug}.${configuredRoot.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}`
    : `${platformOrigin}/store/${slug}`;

  const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

  const services = parseServices(settings.services);
  const headline = settings.business_headline || storeName;
  const blurb = settings.business_tagline || settings.tagline || `Welcome to ${storeName} — our story, our services and our online store in one place.`;
  const aboutText = (settings.about || '').trim();
  const aboutParas = aboutText
    ? aboutText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    : [`Welcome to ${storeName}. This is our official home online — get to know who we are and what we do, then explore our full collection in the online store.`];

  const email = (settings.contact_email || '').trim();
  const phone = (settings.contact_phone || '').trim();
  const address = (settings.contact_address || '').trim();
  const hours = (settings.contact_hours || '').trim();
  const instagram = safeHref(settings.instagram_url, '');
  const facebook = safeHref(settings.facebook_url, '');
  const whatsappDigits = (settings.whatsapp_number || '').replace(/\D/g, '');
  const hasContact = Boolean(email || phone || address || hours || instagram || facebook || whatsappDigits);

  const ctaLabel = (settings.cta_label || '').trim() || (hasContact ? 'Contact us' : '');
  const ctaHref = safeHref(settings.cta_url, '#contact');
  const heroProductImage = products.map((p) => parseImages(p.images)[0]).filter(Boolean)[0];

  return (
    <main className="biz-site" style={{ ['--tenant-accent' as string]: accent, ['--tenant-accent-ink' as string]: accentInk }}>
      {settings.announcement && <div className="bz-announce">{settings.announcement}</div>}

      <header className="bz-wrap bz-head">
        <a href="#top" className="bz-brand">
          {settings.logo_url ? <img src={settings.logo_url} alt="" className="bz-logo" /> : null}
          <span className="bz-wordmark">{storeName}</span>
        </a>
        <nav className="bz-nav" aria-label="Business website navigation">
          {services.length > 0 && <a href="#services">Services</a>}
          <a href="#about">About</a>
          {hasContact && <a href="#contact">Contact</a>}
          <a href={storeUrl} className="bz-shop-link">Shop online ↗</a>
        </nav>
      </header>

      <section className="bz-wrap bz-hero" id="top">
        <div className="bz-hero-copy">
          <span className="bz-eyebrow">{storeName} · Official Website</span>
          <h1>{headline}</h1>
          <p>{blurb}</p>
          <div className="bz-hero-actions">
            <a className="bz-btn" href={storeUrl}>Shop the collection</a>
            {ctaLabel && <a className="bz-btn bz-btn-ghost" href={ctaHref}>{ctaLabel}</a>}
          </div>
        </div>
        <div className="bz-hero-media">
          {heroProductImage
            ? <img src={heroProductImage} alt={storeName} />
            : <div className="bz-monogram">{storeName.charAt(0).toUpperCase()}</div>}
        </div>
      </section>

      <div className="bz-strip">
        <div className="bz-wrap bz-strip-grid" aria-label="Why shop with us">
          <div>Official Brand Website</div>
          <div>Secure Online Store</div>
          <div>Direct Customer Support</div>
        </div>
      </div>

      {products.length > 0 && (
        <section className="bz-wrap bz-section" id="store">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">Available now</span>
              <h2>From our online store</h2>
            </div>
            <a className="bz-text-link" href={storeUrl}>Visit the full store →</a>
          </div>
          <div className="bz-products">
            {products.map((p) => {
              const imgs = parseImages(p.images);
              return (
                <a key={p.id} href={`${platformOrigin}/products/${p.id}`} className="bz-product">
                  <div className="bz-product-media">
                    {imgs[0]
                      ? <img src={imgs[0]} alt={p.name} loading="lazy" />
                      : <span className="bz-mono-sm">{p.name.charAt(0).toUpperCase()}</span>}
                  </div>
                  <div className="bz-product-body">
                    <h3 className="bz-product-name">{p.name}</h3>
                    <strong className="bz-product-price">{money(Number(p.price || 0))}</strong>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {services.length > 0 && (
        <section className="bz-wrap bz-section" id="services">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">What we do</span>
              <h2>Our services</h2>
            </div>
            <a className="bz-text-link" href={storeUrl}>Shop online →</a>
          </div>
          <div className="bz-services">
            {services.map((s, i) => (
              <article key={`${s.name}-${i}`} className="bz-service">
                <span className="bz-service-num">{String(i + 1).padStart(2, '0')}</span>
                <h3>{s.name}</h3>
                {s.desc && <p>{s.desc}</p>}
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="bz-wrap bz-section" id="about">
        <div className="bz-about">
          <div className="bz-about-copy">
            <span className="bz-eyebrow">Our story</span>
            <h2 style={{ margin: '6px 0 20px', fontSize: 'clamp(1.35rem, 2.6vw, 2rem)', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              About {storeName}
            </h2>
            {aboutParas.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <aside className="bz-about-card">
            <h3>Ready to shop?</h3>
            <p>Browse our latest collection, place an order securely online and get it delivered to your door.</p>
            <a className="bz-btn" href={storeUrl}>Go to online store ↗</a>
            {hasContact && <a className="bz-text-link" href="#contact" style={{ alignSelf: 'flex-start' }}>Contact us →</a>}
          </aside>
        </div>
      </section>

      {hasContact && (
        <section className="bz-wrap bz-section" id="contact">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">Get in touch</span>
              <h2>Contact us</h2>
            </div>
          </div>
          <div className="bz-contact-grid">
            {email && (
              <a className="bz-contact-item" href={`mailto:${email}`}>
                <span className="bz-label">Email</span>
                <strong>{email}</strong>
              </a>
            )}
            {phone && (
              <a className="bz-contact-item" href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
                <span className="bz-label">Phone</span>
                <strong>{phone}</strong>
              </a>
            )}
            {address && (
              <div className="bz-contact-item">
                <span className="bz-label">Address</span>
                <strong>{address}</strong>
              </div>
            )}
            {hours && (
              <div className="bz-contact-item">
                <span className="bz-label">Hours</span>
                <strong>{hours}</strong>
              </div>
            )}
            {instagram && (
              <a className="bz-contact-item" href={instagram} target="_blank" rel="noopener noreferrer">
                <span className="bz-label">Instagram</span>
                <strong>Follow us ↗</strong>
              </a>
            )}
            {facebook && (
              <a className="bz-contact-item" href={facebook} target="_blank" rel="noopener noreferrer">
                <span className="bz-label">Facebook</span>
                <strong>Visit our page ↗</strong>
              </a>
            )}
          </div>
          <div className="bz-contact-actions">
            {email && <a className="bz-btn" href={`mailto:${email}`}>Email us</a>}
            {whatsappDigits && <a className="bz-btn bz-btn-ghost" href={`https://wa.me/${whatsappDigits}`} target="_blank" rel="noopener noreferrer">WhatsApp us</a>}
            <a className="bz-btn bz-btn-ghost" href={storeUrl}>Shop online ↗</a>
          </div>
        </section>
      )}

      <footer className="bz-foot">
        <div className="bz-wrap bz-foot-row">
          <span>© {new Date().getFullYear()} {storeName}</span>
          <div className="bz-foot-links">
            <a href="#top">Business website</a>
            <a href={storeUrl}>Online store</a>
            {hasContact && <a href="#contact">Contact</a>}
          </div>
          {!whiteLabel && (
            <span>Powered by <a href={siteOrigin} target="_blank" rel="noopener noreferrer">{root}</a></span>
          )}
        </div>
      </footer>
    </main>
  );
}
