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
  // New sections
  team_members?: string;
  testimonials?: string;
  portfolio?: string;
  faq?: string;
  pricing_packages?: string;
  trust_badges?: string;
  newsletter_provider?: string;
  newsletter_list_id?: string;
  newsletter_api_key?: string;
  newsletter_double_optin?: boolean;
  blog_posts?: string;
  contact_form_enabled?: boolean;
  contact_form_webhook?: string;
  contact_form_email_to?: string;
  portfolio_seo_title?: string;
  portfolio_seo_description?: string;
  blog_seo_title?: string;
  blog_seo_description?: string;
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

/** Parse JSON array fields safely, returning empty array on error. */
function parseJsonArray<T>(raw?: string): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

interface TeamMember { name: string; role: string; bio?: string; photo_url?: string; linkedin_url?: string; twitter_url?: string; }
interface Testimonial { name: string; role?: string; company?: string; content: string; rating?: number; avatar_url?: string; }
interface PortfolioItem { title: string; description?: string; image_url: string; link_url?: string; category?: string; }
interface FaqItem { question: string; answer: string; category?: string; }
interface PricingPackage { name: string; price: number; period?: string; features: string[]; cta_label?: string; cta_url?: string; highlighted?: boolean; }
interface TrustBadge { label: string; icon_url?: string; link_url?: string; }
interface BlogPost { title: string; slug: string; excerpt: string; content: string; cover_image?: string; author?: string; published_at?: string; tags?: string[]; seo_title?: string; seo_description?: string; }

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

  // Parse new sections
  const team = parseJsonArray<TeamMember>(settings.team_members);
  const testimonials = parseJsonArray<Testimonial>(settings.testimonials);
  const portfolio = parseJsonArray<PortfolioItem>(settings.portfolio);
  const faq = parseJsonArray<FaqItem>(settings.faq);
  const pricingPackages = parseJsonArray<PricingPackage>(settings.pricing_packages);
  const trustBadges = parseJsonArray<TrustBadge>(settings.trust_badges);
  const blogPosts = parseJsonArray<BlogPost>(settings.blog_posts);
  const contactFormEnabled = settings.contact_form_enabled !== false;
  const contactFormWebhook = (settings.contact_form_webhook || '').trim();
  const contactFormEmailTo = (settings.contact_form_email_to || '').trim();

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

      {/* Trust Badges / Certifications */}
      {trustBadges.length > 0 && (
        <section className="bz-wrap bz-section" id="trust" aria-label="Trust badges">
          <div className="bz-trust-grid" style={{ display: 'flex', gap: 24, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
            {trustBadges.map((b, i) => (
              <a key={i} href={b.link_url || '#'} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none', color: 'inherit' }}>
                {b.icon_url && <img src={b.icon_url} alt={b.label} style={{ height: 36, width: 'auto' }} />}
                <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{b.label}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Portfolio / Gallery */}
      {portfolio.length > 0 && (
        <section className="bz-wrap bz-section" id="portfolio">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">Our work</span>
              <h2>Portfolio</h2>
            </div>
          </div>
          <div className="bz-portfolio" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
            {portfolio.map((item, i) => (
              <article key={i} style={{ border: '1px solid var(--bz-line)', background: 'var(--bz-paper)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                {item.image_url && (
                  <a href={item.link_url || '#'} style={{ aspectRatio: '4/3', display: 'block', overflow: 'hidden' }}>
                    <img src={item.image_url} alt={item.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.4s ease' }} onMouseOver={(e) => { e.currentTarget.style.transform = 'scale(1.03)'; }} onMouseOut={(e) => { e.currentTarget.style.transform = 'scale(1)'; }} />
                  </a>
                )}
                <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  {item.category && <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--tenant-accent)' }}>{item.category}</span>}
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{item.title}</h3>
                  {item.description && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--bz-muted)' }}>{item.description}</p>}
                  {item.link_url && <a href={item.link_url} className="bz-text-link" style={{ alignSelf: 'flex-start', marginTop: 4 }}>View project →</a>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Testimonials */}
      {testimonials.length > 0 && (
        <section className="bz-wrap bz-section" id="testimonials">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">What clients say</span>
              <h2>Testimonials</h2>
            </div>
          </div>
          <div className="bz-testimonials" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
            {testimonials.map((t, i) => (
              <article key={i} className="bz-service" style={{ position: 'relative' }}>
                <div style={{ fontSize: 24, lineHeight: 1, color: 'var(--tenant-accent)', opacity: 0.15, fontFamily: 'Georgia, serif' }}>&quot;</div>
                <p style={{ margin: '4px 0 14px', fontSize: 14, lineHeight: 1.7, color: 'var(--bz-ink)' }}>{t.content}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {t.avatar_url && <img src={t.avatar_url} alt={t.name} style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }} />}
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{t.name}</div>
                    {(t.role || t.company) && <div style={{ fontSize: 12, color: 'var(--bz-muted)' }}>{[t.role, t.company].filter(Boolean).join(' · ')}</div>}
                    {t.rating && <div style={{ marginTop: 4, color: '#f59e0b', fontSize: 13 }}>{'★'.repeat(t.rating)}</div>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Team */}
      {team.length > 0 && (
        <section className="bz-wrap bz-section" id="team">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">Our people</span>
              <h2>Meet the team</h2>
            </div>
          </div>
          <div className="bz-team" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18 }}>
            {team.map((m, i) => (
              <article key={i} className="bz-service" style={{ textAlign: 'center' }}>
                {m.photo_url && <img src={m.photo_url} alt={m.name} style={{ width: 110, height: 110, borderRadius: '50%', objectFit: 'cover', marginBottom: 12, border: '3px solid var(--bz-line)' }} />}
                <h3 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{m.name}</h3>
                {m.role && <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--tenant-accent)', marginBottom: 8 }}>{m.role}</div>}
                {m.bio && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--bz-muted)' }}>{m.bio}</p>}
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 10 }}>
                  {m.linkedin_url && <a href={m.linkedin_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--bz-muted)', fontSize: 16 }}>in</a>}
                  {m.twitter_url && <a href={m.twitter_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--bz-muted)', fontSize: 16 }}>✦</a>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Pricing Packages */}
      {pricingPackages.length > 0 && (
        <section className="bz-wrap bz-section" id="pricing">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">Choose your plan</span>
              <h2>Pricing</h2>
            </div>
          </div>
          <div className="bz-pricing" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18, alignItems: 'start' }}>
            {pricingPackages.map((pkg, i) => (
              <article key={i} style={{ border: `1px solid ${pkg.highlighted ? 'var(--tenant-accent)' : 'var(--bz-line)'}`, background: pkg.highlighted ? 'var(--bz-stone)' : 'var(--bz-paper)', padding: 24, display: 'flex', flexDirection: 'column', position: 'relative' }}>
                {pkg.highlighted && <div style={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)', background: 'var(--tenant-accent)', color: 'var(--tenant-accent-ink)', fontSize: 10.5, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', padding: '4px 12px', borderRadius: 999 }}>Most Popular</div>}
                <h3 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{pkg.name}</h3>
                <div style={{ marginBottom: 12 }}>
                  <span style={{ fontSize: 'clamp(2rem, 4vw, 2.8rem)', fontWeight: 800, letterSpacing: '-0.02em' }}>{money(pkg.price)}</span>
                  {pkg.period && <span style={{ fontSize: 13, color: 'var(--bz-muted)', marginLeft: 4 }}>/{pkg.period}</span>}
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  {pkg.features.map((f, fi) => (
                    <li key={fi} style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.5 }}>
                      <span style={{ color: 'var(--success, #15803d)', fontWeight: 700, flexShrink: 0 }}>✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {pkg.cta_label && pkg.cta_url && (
                  <a href={pkg.cta_url} className="bz-btn" style={{ alignSelf: pkg.highlighted ? 'center' : 'flex-start', marginTop: 16, background: pkg.highlighted ? 'var(--tenant-accent)' : 'transparent', color: pkg.highlighted ? 'var(--tenant-accent-ink)' : 'var(--bz-ink)', borderColor: pkg.highlighted ? 'var(--tenant-accent)' : 'var(--bz-ink)' }}>{pkg.cta_label}</a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* FAQ */}
      {faq.length > 0 && (
        <section className="bz-wrap bz-section" id="faq">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">Common questions</span>
              <h2>FAQ</h2>
            </div>
          </div>
          <details className="bz-faq" style={{ maxWidth: 800, margin: '0 auto' }}>
            {(() => {
              const categories = [...new Set(faq.map((f) => f.category || 'General'))];
              return categories.map((cat) => (
                <div key={cat} style={{ borderTop: '1px solid var(--bz-line)', paddingTop: 16 }}>
                  {categories.length > 1 && <h4 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--tenant-accent)' }}>{cat}</h4>}
                  {faq.filter((f) => (f.category || 'General') === cat).map((f, i) => (
                    <details key={i} style={{ borderBottom: '1px solid var(--bz-line)', paddingBottom: 12, marginBottom: 12 }}>
                      <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 600, fontSize: 14, lineHeight: 1.4, padding: '8px 0' }}>{f.question}<span style={{ fontSize: 18, lineHeight: 1, color: 'var(--tenant-accent)', transition: 'transform 0.2s' }}>+</span></summary>
                      <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.7, color: 'var(--bz-muted)' }}>{f.answer}</p>
                    </details>
                  ))}
                </div>
              ));
            })()}
          </details>
        </section>
      )}

      {/* Blog / News */}
      {blogPosts.length > 0 && (
        <section className="bz-wrap bz-section" id="blog">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">Latest updates</span>
              <h2>Blog &amp; News</h2>
            </div>
          </div>
          <div className="bz-blog" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
            {blogPosts.slice(0, 6).map((post, i) => (
              <article key={i} style={{ border: '1px solid var(--bz-line)', background: 'var(--bz-paper)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                {post.cover_image && <img src={post.cover_image} alt={post.title} style={{ aspectRatio: '16/9', width: '100%', objectFit: 'cover' }} />}
                <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  {post.tags && post.tags.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {post.tags.slice(0, 3).map((tag, ti) => <span key={ti} style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--tenant-accent)', background: 'var(--bz-stone)', padding: '2px 8px', borderRadius: 2 }}>{tag}</span>)}
                    </div>
                  )}
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1.3 }}>{post.title}</h3>
                  {post.excerpt && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--bz-muted)' }}>{post.excerpt}</p>}
                  {post.published_at && <time style={{ fontSize: 11.5, color: 'var(--bz-muted)' }}>{new Date(post.published_at).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}</time>}
                  <a href={`/blog/${post.slug}`} className="bz-text-link" style={{ alignSelf: 'flex-start', marginTop: 4 }}>Read more →</a>
                </div>
              </article>
            ))}
            {blogPosts.length > 6 && <a href="/blog" className="bz-btn bz-btn-ghost" style={{ gridColumn: '1 / -1', justifySelf: 'center', marginTop: 8 }}>View all posts →</a>}
          </div>
        </section>
      )}

      {/* Newsletter Signup */}
      {((settings.newsletter_provider || 'none') !== 'none' && settings.newsletter_list_id) && (
        <section className="bz-wrap bz-section" id="newsletter" style={{ background: 'var(--bz-stone)', borderRadius: 2, margin: '0 -40px', padding: '48px 40px' }}>
          <div style={{ maxWidth: 560, margin: '0 auto', textAlign: 'center' }}>
            <span className="bz-eyebrow">Stay updated</span>
            <h2 style={{ margin: '10px 0 8px', fontSize: 'clamp(1.5rem, 3vw, 2.2rem)', fontWeight: 800, letterSpacing: '0.02em', textTransform: 'uppercase' }}>Join our newsletter</h2>
            <p style={{ margin: '0 0 20px', color: 'var(--bz-muted)', lineHeight: 1.6 }}>Get the latest stories, product drops and exclusive offers delivered to your inbox.</p>
            <form id="newsletter-form" style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <input type="email" name="email" placeholder="your@email.com" required style={{ flex: 1, minWidth: 220, padding: '14px 18px', fontSize: 14, border: '1px solid var(--bz-line)', background: 'var(--bz-paper)', color: 'var(--bz-ink)', borderRadius: 2 }} />
              <button type="submit" className="bz-btn">Subscribe</button>
            </form>
            <p style={{ margin: '12px 0 0', fontSize: 11.5, color: 'var(--bz-muted)' }}>By subscribing you agree to our Privacy Policy. Unsubscribe anytime.</p>
          </div>
          <script
            dangerouslySetInnerHTML={{
              __html: `
                (function() {
                  const form = document.getElementById('newsletter-form');
                  if (!form) return;
                  form.addEventListener('submit', async function(e) {
                    e.preventDefault();
                    const email = form.querySelector('input[name=email]').value;
                    const btn = form.querySelector('button[type=submit]');
                    const original = btn.textContent;
                    btn.textContent = 'Subscribing...'; btn.disabled = true;
                    try {
                      const res = await fetch('/api/platform/newsletter', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email, list_id: ${JSON.stringify(settings.newsletter_list_id || '')}, provider: ${JSON.stringify(settings.newsletter_provider || '')}, double_optin: ${settings.newsletter_double_optin ? 'true' : 'false'} })
                      });
                      if (res.ok) { btn.textContent = 'Subscribed!'; btn.style.background = '#15803d'; form.reset(); }
                      else { btn.textContent = 'Try again'; setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 2000); }
                    } catch { btn.textContent = 'Error'; setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 2000); }
                  });
                })();
              `
            }}
          />
        </section>
      )}

      {/* Contact Form (functional) */}
      {contactFormEnabled && hasContact && (
        <section className="bz-wrap bz-section" id="contact-form">
          <div className="bz-section-head">
            <div>
              <span className="bz-eyebrow">Send a message</span>
              <h2>Contact form</h2>
            </div>
          </div>
          <form id="contact-form" style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 }}>Name *</label>
                <input type="text" name="name" required style={{ width: '100%', padding: '12px 14px', fontSize: 14, border: '1px solid var(--bz-line)', background: 'var(--bz-paper)', color: 'var(--bz-ink)', borderRadius: 2 }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 }}>Email *</label>
                <input type="email" name="email" required style={{ width: '100%', padding: '12px 14px', fontSize: 14, border: '1px solid var(--bz-line)', background: 'var(--bz-paper)', color: 'var(--bz-ink)', borderRadius: 2 }} />
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 }}>Subject</label>
              <input type="text" name="subject" style={{ width: '100%', padding: '12px 14px', fontSize: 14, border: '1px solid var(--bz-line)', background: 'var(--bz-paper)', color: 'var(--bz-ink)', borderRadius: 2 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 }}>Message *</label>
              <textarea name="message" rows={5} required style={{ width: '100%', padding: '12px 14px', fontSize: 14, border: '1px solid var(--bz-line)', background: 'var(--bz-paper)', color: 'var(--bz-ink)', borderRadius: 2, resize: 'vertical', fontFamily: 'inherit' }}></textarea>
            </div>
            {/* Honeypot */}
            <input type="checkbox" name="website" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />
            <button type="submit" className="bz-btn" style={{ justifySelf: 'start' }}>Send message</button>
            <p id="contact-form-status" style={{ fontSize: 12.5, minHeight: 20 }}></p>
          </form>
          <script
            dangerouslySetInnerHTML={{
              __html: `
                (function() {
                  const form = document.getElementById('contact-form');
                  const status = document.getElementById('contact-form-status');
                  if (!form) return;
                  form.addEventListener('submit', async function(e) {
                    e.preventDefault();
                    if (form.querySelector('input[name=website]').checked) return; // honeypot
                    const data = Object.fromEntries(new FormData(form).entries());
                    const btn = form.querySelector('button[type=submit]');
                    const original = btn.textContent;
                    btn.textContent = 'Sending...'; btn.disabled = true; status.textContent = '';
                    try {
                      const res = await fetch('/api/platform/contact', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(data)
                      });
                      if (res.ok) { status.textContent = "Message sent — we'll get back to you soon."; status.style.color = '#15803d'; form.reset(); }
                      else { const j = await res.json().catch(() => ({})); status.textContent = j.error || 'Failed to send, please try again.'; status.style.color = '#dc2626'; }
                    } catch { status.textContent = 'Network error, please try again.'; status.style.color = '#dc2626'; }
                    finally { btn.textContent = original; btn.disabled = false; }
                  });
                })();
              `
            }}
          />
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
