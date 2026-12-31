'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ShoppingBag, Heart, Eye, Star } from 'lucide-react';
import { ProductCard } from './ProductCard';
import { ProductSkeleton } from './ProductSkeleton';
import { formatPrice } from '@/lib/utils';

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  comparePrice?: number;
  images: string[];
  category: string;
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  inStock: boolean;
}

interface ProductGridProps {
  title?: string;
  subtitle?: string;
  category?: string;
  limit?: number;
  showViewAll?: boolean;
  viewAllLink?: string;
}

export function ProductGrid({ 
  title = 'Products', 
  subtitle,
  category,
  limit = 8,
  showViewAll = true,
  viewAllLink = '/products'
}: ProductGridProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams({ limit: limit.toString() });
        if (category) params.set('category', category);
        
        const response = await fetch(`/api/products?${params}`);
        if (!response.ok) throw new Error('Failed to fetch products');
        
        const data = await response.json();
        setProducts(data.data?.data || data.products || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load products');
        // Fallback to mock data for demo
        setProducts(getMockProducts());
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [category, limit]);

  if (error && products.length === 0) {
    return (
      <section className="product-grid-section" aria-labelledby={title.toLowerCase().replace(/\s+/g, '-')}>
        <div className="section-header">
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="product-error">
          <p>Unable to load products. Please try again later.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="product-grid-section" aria-labelledby={title.toLowerCase().replace(/\s+/g, '-')}>
      <div className="section-header">
        <div>
          <h2 id={title.toLowerCase().replace(/\s+/g, '-')}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {showViewAll && (
          <Link href={viewAllLink} className="view-all">View All <span aria-hidden="true">→</span></Link>
        )}
      </div>
      
      <div className="product-grid" role="list">
        {loading ? (
          Array.from({ length: limit }).map((_, i) => (
            <ProductSkeleton key={i} />
          ))
        ) : (
          products.map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05, duration: 0.4 }}
              role="listitem"
            >
              <ProductCard product={product} />
            </motion.div>
          ))
        )}
      </div>

      {products.length === 0 && !loading && (
        <div className="no-products">
          <p>No products found in this category.</p>
        </div>
      )}
    </section>
  );
}

function getMockProducts(): Product[] {
  return [
    {
      id: '1',
      name: 'Wireless Bluetooth Headphones',
      description: 'Premium noise-cancelling headphones with 30hr battery',
      price: 4999,
      comparePrice: 6999,
      images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80'],
      category: 'electronics',
      rating: 4.5,
      reviewCount: 128,
      isFeatured: true,
      inStock: true,
    },
    {
      id: '2',
      name: 'Classic Cotton T-Shirt',
      description: '100% organic cotton, relaxed fit',
      price: 599,
      comparePrice: 799,
      images: ['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&q=80'],
      category: 'fashion',
      rating: 4.2,
      reviewCount: 89,
      isFeatured: true,
      inStock: true,
    },
    {
      id: '3',
      name: 'Smart Watch Series 5',
      description: 'Fitness tracking, heart rate monitor, GPS',
      price: 12999,
      comparePrice: 15999,
      images: ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80'],
      category: 'electronics',
      rating: 4.7,
      reviewCount: 256,
      isFeatured: true,
      inStock: true,
    },
    {
      id: '4',
      name: 'Ceramic Coffee Mug Set',
      description: 'Set of 4 handcrafted ceramic mugs',
      price: 1299,
      images: ['https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=400&q=80'],
      category: 'home-kitchen',
      rating: 4.4,
      reviewCount: 67,
      isFeatured: false,
      inStock: true,
    },
    {
      id: '5',
      name: 'Running Shoes Pro',
      description: 'Lightweight responsive running shoes',
      price: 3499,
      comparePrice: 4499,
      images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80'],
      category: 'sports-outdoors',
      rating: 4.6,
      reviewCount: 178,
      isFeatured: true,
      inStock: true,
    },
    {
      id: '6',
      name: 'Skincare Essentials Kit',
      description: 'Complete daily skincare routine',
      price: 2199,
      images: ['https://images.unsplash.com/photo-1556228578-8c89e6adf883?w=400&q=80'],
      category: 'beauty',
      rating: 4.3,
      reviewCount: 92,
      isFeatured: false,
      inStock: true,
    },
    {
      id: '7',
      name: 'Mechanical Keyboard RGB',
      description: 'Hot-swappable switches, per-key RGB',
      price: 5499,
      comparePrice: 7999,
      images: ['https://images.unsplash.com/photo-1511467687858-23d96c32e4ae?w=400&q=80'],
      category: 'electronics',
      rating: 4.8,
      reviewCount: 203,
      isFeatured: true,
      inStock: true,
    },
    {
      id: '8',
      name: 'Denim Jacket Classic',
      description: 'Vintage wash denim jacket',
      price: 2499,
      comparePrice: 3299,
      images: ['https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400&q=80'],
      category: 'fashion',
      rating: 4.1,
      reviewCount: 45,
      isFeatured: false,
      inStock: true,
    },
  ].slice(0, limit);
}