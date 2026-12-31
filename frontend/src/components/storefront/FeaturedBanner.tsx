'use client';
import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

interface Banner {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  position: 'left' | 'right' | 'center';
}

const BANNERS: Banner[] = [
  {
    id: '1',
    image: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=800&q=80',
    title: 'Season Sale',
    subtitle: 'Up to 50% off on selected items',
    ctaText: 'Shop Sale',
    ctaLink: '/products?sale=true',
    position: 'left',
  },
  {
    id: '2',
    image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800&q=80',
    title: 'New Arrivals',
    subtitle: 'Fresh styles just landed',
    ctaText: 'Explore New',
    ctaLink: '/products?sort=newest',
    position: 'right',
  },
];

export function FeaturedBanner() {
  return (
    <section className="featured-banners" aria-label="Featured promotions">
      <div className="banner-grid">
        {BANNERS.map((banner) => (
          <Link
            key={banner.id}
            href={banner.ctaLink}
            className={`banner-card ${banner.position}`}
            style={{ backgroundImage: `url(${banner.image})` }}
            aria-label={`${banner.title}: ${banner.subtitle}`}
          >
            <div className="banner-overlay" />
            <div className="banner-content">
              <span className="banner-tag">Promotion</span>
              <h3>{banner.title}</h3>
              <p>{banner.subtitle}</p>
              <span className="banner-cta">
                {banner.ctaText}
                <ArrowRight size={16} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}