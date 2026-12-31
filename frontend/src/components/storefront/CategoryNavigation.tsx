'use client';
import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';

interface Category {
  id: string;
  name: string;
  slug: string;
  image: string;
  productCount: number;
}

const CATEGORIES: Category[] = [
  { id: '1', name: 'Electronics', slug: 'electronics', image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&q=80', productCount: 1240 },
  { id: '2', name: 'Fashion', slug: 'fashion', image: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&q=80', productCount: 2100 },
  { id: '3', name: 'Home & Kitchen', slug: 'home-kitchen', image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&q=80', productCount: 890 },
  { id: '4', name: 'Books', slug: 'books', image: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&q=80', productCount: 560 },
  { id: '5', name: 'Beauty', slug: 'beauty', image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400&q=80', productCount: 670 },
  { id: '6', name: 'Sports & Outdoors', slug: 'sports-outdoors', image: 'https://images.unsplash.com/photo-1461896836934-36e37c630a19?w=400&q=80', productCount: 430 },
];

export function CategoryNavigation() {
  return (
    <section className="category-navigation" aria-labelledby="categories-heading">
      <div className="section-header">
        <h2 id="categories-heading">Shop by Category</h2>
        <Link href="/products" className="view-all">View All Categories <span aria-hidden="true">→</span></Link>
      </div>
      <div className="category-grid" role="list">
        {CATEGORIES.map((category, index) => (
          <motion.article
            key={category.id}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1, duration: 0.5 }}
            className="category-card"
            role="listitem"
            whileHover={{ y: -8, scale: 1.02 }}
          >
            <Link href={`/products?category=${category.slug}`} className="category-link" aria-label={`${category.name} - ${category.productCount} products`}>
              <div className="category-image" style={{ backgroundImage: `url(${category.image})` }} aria-hidden="true" />
              <div className="category-overlay">
                <h3>{category.name}</h3>
                <p>{category.productCount.toLocaleString()} products</p>
              </div>
            </Link>
          </motion.article>
        ))}
      </div>
    </section>
  );
}