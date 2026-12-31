'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { ShoppingBag, Heart, Eye, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatPrice } from '@/lib/utils';
import { useCart } from '@/hooks/storefront/useCart';
import { useWishlist } from '@/hooks/storefront/useWishlist';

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

interface ProductCardProps {
  product: Product;
  variant?: 'default' | 'compact' | 'featured';
  onQuickView?: () => void;
}

export function ProductCard({ product, variant = 'default', onQuickView }: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [showQuickView, setShowQuickView] = useState(false);
  const { addToCart, loading: cartLoading } = useCart();
  const { toggleWishlist, isInWishlist, loading: wishlistLoading } = useWishlist();
  const isWishlisted = isInWishlist(product.id);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await addToCart(product.id, 1);
  };

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWishlist(product.id);
  };

  const handleQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onQuickView) onQuickView();
    setShowQuickView(true);
  };

  const discount = product.comparePrice 
    ? Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100)
    : 0;

  return (
    <article className={`product-card ${variant} ${isHovered ? 'hovered' : ''}`} 
      onMouseEnter={() => setIsHovered(true)} 
      onMouseLeave={() => setIsHovered(false)}
      role="listitem"
    >
      <div className="product-image-wrapper">
        <Link href={`/products/${product.id}`} className="product-image-link" aria-label={`View ${product.name}`}>
          <img 
            src={product.images[0]} 
            alt={product.name}
            loading="lazy"
            className="product-image"
          />
        </Link>

        {/* Badges */}
        <div className="product-badges">
          {discount > 0 && <span className="badge sale">-{discount}%</span>}
          {product.isFeatured && <span className="badge featured">Featured</span>}
          {!product.inStock && <span className="badge out-of-stock">Out of Stock</span>}
        </div>

        {/* Quick Actions on Hover */}
        <div className="quick-actions">
          <button
            onClick={handleQuickView}
            className="quick-action-btn"
            aria-label={`Quick view ${product.name}`}
            disabled={cartLoading || wishlistLoading}
          >
            <Eye size={18} />
          </button>
          <motion.button
            onClick={handleToggleWishlist}
            className={`quick-action-btn wishlist ${isWishlisted ? 'active' : ''}`}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            disabled={wishlistLoading}
            whileTap={{ scale: 0.9 }}
          >
            <Heart size={18} fill={isWishlisted ? 'currentColor' : 'none'} />
          </motion.button>
        </div>
      </div>

      <div className="product-info">
        <div className="product-category">
          <Link href={`/products?category=${product.category}`}>{product.category}</Link>
        </div>
        
        <h3 className="product-name">
          <Link href={`/products/${product.id}`}>{product.name}</Link>
        </h3>

        <div className="product-rating">
          <div className="stars" aria-label={`${product.rating} out of 5 stars`}>
            {[...Array(5)].map((_, i) => (
              <Star
                key={i}
                size={14}
                className={i < Math.floor(product.rating) ? 'filled' : i < product.rating ? 'half' : ''}
                fill={i < Math.floor(product.rating) ? 'currentColor' : 'none'}
              />
            ))}
          </div>
          <span className="review-count">({product.reviewCount})</span>
        </div>

        <div className="product-price">
          <span className="current-price">{formatPrice(product.price)}</span>
          {product.comparePrice && (
            <span className="compare-price">{formatPrice(product.comparePrice)}</span>
          )}
        </div>

        <div className="product-actions">
          <button
            onClick={handleAddToCart}
            className="add-to-cart-btn"
            disabled={!product.inStock || cartLoading}
            aria-label={product.inStock ? `Add ${product.name} to cart` : 'Out of stock'}
          >
            {cartLoading ? (
              <span className="btn-loading">
                <svg className="spinner" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="30 30" strokeLinecap="round" /></svg>
                Adding...
              </span>
            ) : (
              <>
                <ShoppingBag size={18} />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Quick View Modal */}
      <AnimatePresence>
        {showQuickView && (
          <div className="quick-view-modal" role="dialog" aria-modal="true" aria-labelledby="quick-view-title">
            <div className="quick-view-overlay" onClick={() => setShowQuickView(false)} />
            <div className="quick-view-content">
              <button 
                onClick={() => setShowQuickView(false)} 
                className="quick-view-close"
                aria-label="Close quick view"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
              <div className="quick-view-grid">
                <div className="quick-view-images">
                  <img src={product.images[0]} alt={product.name} />
                </div>
                <div className="quick-view-details">
                  <h2 id="quick-view-title">{product.name}</h2>
                  <div className="quick-view-rating">
                    <div className="stars">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} size={16} className={i < Math.floor(product.rating) ? 'filled' : ''} fill="currentColor" />
                      ))}
                    </div>
                    <span>{product.reviewCount} reviews</span>
                  </div>
                  <div className="quick-view-price">
                    <span className="current-price">{formatPrice(product.price)}</span>
                    {product.comparePrice && <span className="compare-price">{formatPrice(product.comparePrice)}</span>}
                  </div>
                  <p className="quick-view-description">{product.description}</p>
                  <div className="quick-view-actions">
                    <button
                      onClick={handleAddToCart}
                      className="add-to-cart-btn primary"
                      disabled={!product.inStock || cartLoading}
                    >
                      <ShoppingBag size={18} />
                      <span>Add to Cart</span>
                    </button>
                    <button
                      onClick={handleToggleWishlist}
                      className={`add-to-cart-btn secondary wishlist ${isWishlisted ? 'active' : ''}`}
                      disabled={wishlistLoading}
                    >
                      <Heart size={18} fill={isWishlisted ? 'currentColor' : 'none'} />
                      <span>{isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}</span>
                    </button>
                  </div>
                  <div className="quick-view-meta">
                    <p><strong>Category:</strong> {product.category}</p>
                    <p><strong>Availability:</strong> {product.inStock ? 'In Stock' : 'Out of Stock'}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </article>
  );
}