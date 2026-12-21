'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Truck, ShieldCheck, RotateCcw, Headphones, ArrowRight } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import CountdownTimer from '../components/CountdownTimer';
import { GridSkeleton } from '../components/Skeleton';
import { productAPI, categoryAPI } from '../services/api';
import type { Product, Category } from '../types';

const HERO_SLIDES = [
  {
    tag: 'New Season · The Edit',
    title: 'THE SEASON EDIT',
    subtitle: 'Considered pieces for everyday style — fashion, tech, home and beauty, curated in one place.',
    primary: { label: 'Shop the collection', href: '/products' },
    secondary: { label: 'Explore deals', href: '/products' },
  },
  {
    tag: 'Big Fashion Festival',
    title: 'UP TO 70% OFF',
    subtitle: 'Limited-time prices across top brands. Free delivery on orders over $50, always.',
    primary: { label: 'Shop the sale', href: '/products' },
    secondary: { label: 'View all brands', href: '/products' },
  },
  {
    tag: 'Everyday Essentials',
    title: 'BUILT FOR DAILY LIFE',
    subtitle: 'Top-rated electronics, home and beauty picks — with easy 14-day returns.',
    primary: { label: 'Shop essentials', href: '/products?category=electronics' },
    secondary: { label: 'Browse categories', href: '/products' },
  },
];

const FALLBACK_CATEGORIES: Category[] = [
  { _id: 'c1', name: 'Fashion', slug: 'fashion' },
  { _id: 'c2', name: 'Electronics', slug: 'electronics' },
  { _id: 'c3', name: 'Home & Kitchen', slug: 'home-kitchen' },
  { _id: 'c4', name: 'Beauty', slug: 'beauty' },
  { _id: 'c5', name: 'Sports', slug: 'sports-outdoors' },
  { _id: 'c6', name: 'Books', slug: 'books' },
];

const TRUST_ITEMS = [
  { Icon: Truck, title: 'Free Shipping', desc: 'On orders over $50' },
  { Icon: ShieldCheck, title: 'Secure Payments', desc: '256-bit SSL encryption' },
  { Icon: RotateCcw, title: 'Easy Returns', desc: '14-day return policy' },
  { Icon: Headphones, title: '24/7 Support', desc: 'Dedicated help centre' },
];

const BRANDS = ['Nike', 'Samsung', 'Apple', 'Adidas', 'Sony', 'Puma', 'Dell', 'OnePlus'];

const money = (n: number) => `$${(n ?? 0).toFixed(2)}`;

const HomePage: React.FC = () => {
  const [featured, setFeatured] = useState<Product[]>([]);
  const [deals, setDeals] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [recent, setRecent] = useState<Product[]>([]);
  const [dealEndDates, setDealEndDates] = useState<Date[]>([]);
  const [loading, setLoading] = useState(true);
  const [heroIdx, setHeroIdx] = useState(0);
  const router = useRouter();

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('recentlyViewed') || '[]');
      setRecent(Array.isArray(stored) ? stored.slice(0, 8) : []);
    } catch { setRecent([]); }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setHeroIdx((i) => (i + 1) % HERO_SLIDES.length), 6500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [prodRes, catRes, allRes] = await Promise.all([
          productAPI.getFeatured(),
          categoryAPI.getAll(),
          productAPI.getAll({ limit: 50, sort: '-created_at' }),
        ]);
        const fetched: Product[] = allRes.data.data || [];
        setFeatured(prodRes.data.data || []);
        setCategories(catRes.data.data || []);
        setAllProducts(fetched);
        const discounted = fetched
          .filter((p) => p.comparePrice && p.comparePrice > p.price)
          .sort((a, b) => (((b.comparePrice || 0) - b.price) / (b.comparePrice || 1)) - (((a.comparePrice || 0) - a.price) / (a.comparePrice || 1)))
          .slice(0, 8);
        setDeals(discounted);
        setDealEndDates(discounted.map(() => new Date(Date.now() + 6 * 3600000)));
      } catch (err) {
        console.error('Failed to load home data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="aj-home" style={{ padding: '24px 16px' }}>
        <div className="skeleton" style={{ width: '100%', height: 320, borderRadius: 4 }} />
        <div style={{ marginTop: 28 }}><GridSkeleton count={4} /></div>
      </div>
    );
  }

  const slide = HERO_SLIDES[heroIdx];
  const heroProduct = featured[heroIdx % Math.max(1, featured.length)] || featured[0] || allProducts[0];
  const gridProducts = (featured.length ? featured : allProducts).slice(0, 8);
  const catList = (categories.length ? categories : FALLBACK_CATEGORIES).slice(0, 8);

  return (
    <div className="aj-home">
      {/* ============ HERO ============ */}
      <section className="aj-hero" aria-label="Featured edit">
        <div className="aj-hero-inner" key={heroIdx}>
          <div className="aj-hero-copy">
            <span className="aj-eyebrow aj-eyebrow-light">{slide.tag}</span>
            <h1 className="aj-hero-title">{slide.title}</h1>
            <p className="aj-hero-sub">{slide.subtitle}</p>
            <div className="aj-hero-actions">
              <Link href={slide.primary.href} className="aj-btn-solid">{slide.primary.label}</Link>
              <Link href={slide.secondary.href} className="aj-btn-line">Explore more</Link>
            </div>
            <div className="aj-hero-meta">
              <span>Free shipping over $50</span>
              <span>14-day returns</span>
              <span>100% original</span>
            </div>
          </div>
          <div className="aj-hero-media">
            {heroProduct?.images?.[0] ? (
              <ProductImage
                src={heroProduct.images[0]}
                alt={heroProduct.name}
                width={560}
                height={620}
                sizes="(max-width: 900px) 80vw, 460px"
                objectFit="cover"
                priority
                style={{ width: '100%', height: '100%', display: 'block' }}
              />
            ) : (
              <div className="aj-hero-placeholder">NEW<br />SEASON</div>
            )}
          </div>
        </div>
        <div className="aj-hero-dots">
          {HERO_SLIDES.map((s, i) => (
            <button
              key={s.title}
              type="button"
              className={`aj-dot ${i === heroIdx ? 'is-active' : ''}`}
              aria-label={`Show slide ${i + 1}: ${s.title}`}
              onClick={() => setHeroIdx(i)}
            />
          ))}
        </div>
      </section>

      {/* ============ TRUST STRIP ============ */}
      <section className="aj-trust">
        {TRUST_ITEMS.map(({ Icon, title, desc }) => (
          <div key={title} className="aj-trust-item">
            <Icon size={22} strokeWidth={1.5} />
            <div>
              <strong>{title}</strong>
              <span>{desc}</span>
            </div>
          </div>
        ))}
      </section>

      {/* ============ CATEGORIES ============ */}
      <section className="aj-section">
        <div className="aj-section-head">
          <div>
            <span className="aj-eyebrow">Browse</span>
            <h2>Shop by Category</h2>
          </div>
          <Link href="/products" className="aj-text-link">View all <ArrowRight size={14} /></Link>
        </div>
        <div className="aj-cat-grid">
          {catList.map((cat) => (
            <Link key={cat._id || cat.slug} href={`/products?category=${encodeURIComponent(cat.slug)}`} className="aj-cat-card">
              <div className="aj-cat-media">
                {cat.image ? (
                  <ProductImage src={cat.image} alt={cat.name} width={240} height={280} sizes="(max-width: 700px) 45vw, 200px" objectFit="cover" style={{ width: '100%', height: '100%' }} />
                ) : (
                  <span className="aj-cat-monogram">{cat.name.charAt(0)}</span>
                )}
              </div>
              <div className="aj-cat-label">{cat.name}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* ============ DEALS ============ */}
      {deals.length > 0 && (
        <section className="aj-deals">
          <div className="aj-section-head" style={{ padding: 0 }}>
            <div>
              <span className="aj-eyebrow aj-eyebrow-light">Limited time</span>
              <h2 style={{ color: '#fff' }}>Deals of the Day</h2>
            </div>
            <div className="aj-deals-timer">
              <CountdownTimer endDate={dealEndDates[0] || new Date()} size="small" />
            </div>
          </div>
          <div className="aj-deals-row">
            {deals.map((product) => {
              const comp = product.comparePrice || 0;
              const off = comp > 0 ? Math.round(((comp - product.price) / comp) * 100) : 0;
              return (
                <Link key={product._id} href={`/products/${product._id}`} className="aj-deal-card">
                  <div className="aj-deal-media">
                    <ProductImage src={product.images?.[0]} alt={product.name} width={300} height={220} sizes="(max-width: 700px) 55vw, 200px" objectFit="cover" style={{ width: '100%', height: '100%' }} />
                    {off > 0 && <span className="aj-deal-off">-{off}%</span>}
                  </div>
                  <div className="aj-deal-body">
                    <div className="aj-deal-name">{product.name}</div>
                    <div className="aj-deal-price">{money(product.price)} {comp > product.price && <s>{money(comp)}</s>}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ============ TRENDING ============ */}
      {gridProducts.length > 0 && (
        <section className="aj-section">
          <div className="aj-section-head">
            <div>
              <span className="aj-eyebrow">Curated for you</span>
              <h2>Trending Now</h2>
            </div>
            <Link href="/products" className="aj-text-link">See all <ArrowRight size={14} /></Link>
          </div>
          <div className="aj-product-grid">
            {gridProducts.map((product, idx) => (
              <ProductCard key={product._id} product={product} badge={idx === 0 ? 'bestseller' : idx === 1 ? 'amazons_choice' : null} />
            ))}
          </div>
        </section>
      )}

      {/* ============ PROMO PAIR ============ */}
      <section className="aj-section">
        <div className="aj-promo-grid">
          <Link href="/products?category=fashion" className="aj-promo">
            <span className="aj-eyebrow">The Wardrobe Edit</span>
            <h3>FASHION<br />ESSENTIALS</h3>
            <span className="aj-promo-link">Shop fashion <ArrowRight size={14} /></span>
          </Link>
          <Link href="/products?category=electronics" className="aj-promo aj-promo-alt">
            <span className="aj-eyebrow">The Tech Edit</span>
            <h3>SMART<br />UPGRADES</h3>
            <span className="aj-promo-link">Shop electronics <ArrowRight size={14} /></span>
          </Link>
        </div>
      </section>

      {/* ============ BRANDS ============ */}
      <section className="aj-brands">
        <span className="aj-eyebrow" style={{ display: 'block', textAlign: 'center', marginBottom: 16 }}>Brands you love</span>
        <div className="aj-brands-row">
          {BRANDS.map((b) => <span key={b} className="aj-brand">{b}</span>)}
        </div>
      </section>

      {/* ============ RECENTLY VIEWED ============ */}
      {recent.length > 0 && (
        <section className="aj-section">
          <div className="aj-section-head">
            <div>
              <span className="aj-eyebrow">Pick up where you left</span>
              <h2>Recently Viewed</h2>
            </div>
          </div>
          <div className="aj-recent-row">
            {recent.map((p) => (
              <button key={p._id} type="button" className="aj-recent-card" onClick={() => router.push(`/products/${p._id}`)}>
                <div className="aj-recent-media">
                  <ProductImage src={p.images?.[0]} alt={p.name} width={220} height={260} sizes="180px" objectFit="cover" style={{ width: '100%', height: '100%' }} />
                </div>
                <div className="aj-recent-name">{p.name}</div>
                <div className="aj-recent-price">{money(p.price)}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ============ SELL YOUR BRAND (SaaS funnel) ============ */}
      <section className="aj-sell">
        <div className="aj-sell-copy">
          <span className="aj-eyebrow aj-eyebrow-light">For businesses</span>
          <h2>Your brand. Your store.<br />Your domain.</h2>
          <p>Launch a premium online store under your own name with a free subdomain, custom theme and secure payments. Plans from ₹999/month.</p>
        </div>
        <div className="aj-sell-actions">
          <Link href="/pricing" className="aj-btn-solid">View plans</Link>
          <Link href="/builder" className="aj-btn-line">Build a custom plan</Link>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
