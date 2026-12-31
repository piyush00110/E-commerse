'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Heart, ShoppingBag, Trash2, Eye, Share2, 
  ChevronLeft, ChevronRight, X, CheckCircle,
  Star
} from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/hooks/storefront/useAuth';
import { useWishlist } from '@/hooks/storefront/useWishlist';
import { useCart } from '@/hooks/storefront/useCart';
import { formatPrice } from '@/lib/utils';
import { ProductImage } from '@/components/ProductImage';

interface WishlistItem {
  _id: string;
  name: string;
  description: string;
  price: number;
  comparePrice?: number;
  images: string[];
  category: string;
  rating: number;
  countInStock: number;
}

export default function WishlistPage() {
  const { showToast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const { items: wishlistItems, loading: wishlistLoading, removeFromWishlist, refreshWishlist } = useWishlist();
  const { addToCart, loading: cartLoading } = useCart();
  const [selectedItem, setSelectedItem] = useState<WishlistItem | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    if (!user) return;
    refreshWishlist();
  }, [user, refreshWishlist]);

  const handleAddToCart = async (item: WishlistItem) => {
    if (!user) {
      showToast('Please sign in to add to cart', 'info');
      return;
    }
    try {
      await addToCart(item._id, 1);
      showToast('Added to cart', 'success');
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleRemove = async (itemId: string) => {
    try {
      await removeFromWishlist(itemId);
      showToast('Removed from wishlist', 'success');
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleShare = async (item: WishlistItem) => {
    if (navigator.share) {
      try {
        await navigator.share({ title: item.name, url: window.location.href });
      } catch (e) {
        // User cancelled
      }
    } else {
      navigator.clipboard.writeText(window.location.href);
      showToast('Link copied to clipboard', 'success');
    }
  };

  const discount = (item: WishlistItem) => 
    item.comparePrice ? Math.round(((item.comparePrice - item.price) / item.comparePrice) * 100) : 0;

  if (authLoading || !user) {
    return (
      <div className="wishlist-empty-state">
        <Heart size={64} />
        <h2>Please Sign In</h2>
        <p>Sign in to view your wishlist</p>
        <a href="/login?redirect=/wishlist" className="btn btn-primary">Sign In</a>
      </div>
    );
  }

  return (
    <div className="wishlist-page">
      <div className="page-header">
        <div>
          <h1>My Wishlist</h1>
          <p>{wishlistItems.length} {wishlistItems.length === 1 ? 'item' : 'items'} saved</p>
        </div>
        <div className="header-actions">
          <button className="view-toggle" onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')} aria-label={viewMode === 'grid' ? 'List view' : 'Grid view'}>
            {viewMode === 'grid' ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
          {wishlistItems.length > 0 && (
            <button className="btn btn-secondary" onClick={() => { if (confirm('Clear all wishlist items?')) wishlistItems.forEach(item => removeFromWishlist(item._id)); }}>
              <Trash2 size={18} /> Clear All
            </button>
          )}
        </div>
      </div>

      {wishlistLoading ? (
        <div className="wishlist-loading">
          {[1, 2, 3, 4].map(i => <div key={i} className="wishlist-skeleton" />)}
        </div>
      ) : wishlistItems.length === 0 ? (
        <div className="empty-state">
          <Heart size={64} />
          <h2>Your Wishlist is Empty</h2>
          <p>Save items you love for later. Click the heart icon on any product to add it here.</p>
          <Link href="/products" className="btn btn-primary">
            <ChevronLeft size={18} /> Continue Shopping
          </Link>
        </div>
      ) : (
        <div className={`wishlist-container ${viewMode}`}>
          {viewMode === 'grid' ? (
            <div className="wishlist-grid" role="list">
              {wishlistItems.map((item, index) => (
                <motion.article
                  key={item._id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="wishlist-item"
                  role="listitem"
                >
                  <div className="item-image-wrapper">
                    <Link href={`/products/${item._id}`} className="item-image-link">
                      <ProductImage 
                        src={item.images[0]} 
                        alt={item.name}
                        width={300}
                        height={300}
                        sizes="300px"
                        className="item-image"
                      />
                    </Link>
                    <div className="item-badges">
                      {discount(item) > 0 && <span className="badge sale">-{discount(item)}%</span>}
                      {item.countInStock === 0 && <span className="badge out-of-stock">Out of Stock</span>}
                    </div>
                    <div className="item-actions">
                      <button 
                        onClick={() => setSelectedItem(item)}
                        className="action-btn"
                        aria-label="Quick view"
                      >
                        <Eye size={18} />
                      </button>
                      <button 
                        onClick={() => handleShare(item)}
                        className="action-btn"
                        aria-label="Share"
                      >
                        <Share2 size={18} />
                      </button>
                      <button 
                        onClick={() => handleRemove(item._id)}
                        className="action-btn danger"
                        aria-label="Remove from wishlist"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                  <div className="item-info">
                    <Link href={`/products?category=${item.category}`} className="item-category">{item.category}</Link>
                    <Link href={`/products/${item._id}`} className="item-name">{item.name}</Link>
                    <div className="item-rating">
                      <div className="stars">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} size={14} className={i < Math.floor(item.rating) ? 'filled' : ''} fill="currentColor" />
                        ))}
                      </div>
                      <span>({item.rating.toFixed(1)})</span>
                    </div>
                    <div className="item-price-row">
                      <span className="current-price">{formatPrice(item.price)}</span>
                      {item.comparePrice && <span className="compare-price">{formatPrice(item.comparePrice)}</span>}
                    </div>
                    <div className="item-footer">
                      <span className={`stock-status ${item.countInStock === 0 ? 'out' : item.countInStock <= 5 ? 'low' : 'in'}`}>
                        {item.countInStock === 0 ? 'Out of Stock' : item.countInStock <= 5 ? `Only ${item.countInStock} left` : 'In Stock'}
                      </span>
                      <button
                        onClick={() => handleAddToCart(item)}
                        className="btn btn-primary btn-sm add-to-cart-btn"
                        disabled={item.countInStock === 0 || cartLoading}
                      >
                        <ShoppingBag size={16} />
                        {cartLoading ? 'Adding...' : 'Add to Cart'}
                      </button>
                    </div>
                  </div>
                  </motion.article>
                ))}
            </div>
          ) : (
            <div className="wishlist-table" role="list">
              <div className="table-header" role="row">
                <div className="col-product">Product</div>
                <div className="col-price">Price</div>
                <div className="col-stock">Availability</div>
                <div className="col-actions">Actions</div>
              </div>
              <div className="table-body">
                {wishlistItems.map((item, index) => (
                  <motion.div
                    key={item._id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="table-row"
                    role="row"
                  >
                    <div className="col-product">
                      <Link href={`/products/${item._id}`} className="product-link">
                        <ProductImage src={item.images[0]} alt={item.name} width={60} height={60} sizes="60px" />
                        <div className="product-info">
                          <span className="product-name">{item.name}</span>
                          <span className="product-category">{item.category}</span>
                        </div>
                      </Link>
                    </div>
                    <div className="col-price">
                      <span className="current-price">{formatPrice(item.price)}</span>
                      {item.comparePrice && <span className="compare-price">{formatPrice(item.comparePrice)}</span>}
                    </div>
                    <div className="col-stock">
                      <span className={`stock-status ${item.countInStock === 0 ? 'out' : item.countInStock <= 5 ? 'low' : 'in'}`}>
                        {item.countInStock === 0 ? 'Out of Stock' : item.countInStock <= 5 ? `Only ${item.countInStock} left` : 'In Stock'}
                      </span>
                    </div>
                    <div className="col-actions">
                      <div className="action-buttons">
                        <button onClick={() => handleAddToCart(item)} className="btn btn-primary btn-sm" disabled={item.countInStock === 0 || cartLoading}>
                          <ShoppingBag size={16} /> Add to Cart
                        </button>
                        <button onClick={() => setSelectedItem(item)} className="btn btn-secondary btn-sm" aria-label="Quick view">
                          <Eye size={16} />
                        </button>
                        <button onClick={() => handleShare(item)} className="btn btn-secondary btn-sm" aria-label="Share">
                          <Share2 size={16} />
                        </button>
                        <button onClick={() => handleRemove(item._id)} className="btn btn-danger btn-sm" aria-label="Remove">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick View Modal */}
      <AnimatePresence>
        {selectedItem && (
          <div className="modal-overlay" onClick={() => setSelectedItem(null)}>
            <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Quick View</h2>
                <button className="modal-close" onClick={() => setSelectedItem(null)}>×</button>
              </div>
              <div className="modal-body">
                <div className="quick-view-grid">
                  <div className="quick-view-images">
                    <ProductImage 
                      src={selectedItem.images[0]} 
                      alt={selectedItem.name}
                      width={500}
                      height={500}
                      sizes="500px"
                    />
                  </div>
                  <div className="quick-view-details">
                    <span className="quick-category">{selectedItem.category}</span>
                    <h3>{selectedItem.name}</h3>
                    <div className="quick-rating">
                      <div className="stars">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} size={18} className={i < Math.floor(selectedItem.rating) ? 'filled' : ''} fill="currentColor" />
                        ))}
                      </div>
                      <span>({selectedItem.rating.toFixed(1)})</span>
                    </div>
                    <div className="quick-price">
                      <span className="current-price">{formatPrice(selectedItem.price)}</span>
                      {selectedItem.comparePrice && <span className="compare-price">{formatPrice(selectedItem.comparePrice)}</span>}
                      {discount(selectedItem) > 0 && <span className="discount-badge">-{discount(selectedItem)}%</span>}
                    </div>
                    <p>{selectedItem.description}</p>
                    <div className="quick-stock">
                      <span className={`stock-status ${selectedItem.countInStock === 0 ? 'out' : selectedItem.countInStock <= 5 ? 'low' : 'in'}`}>
                        {selectedItem.countInStock === 0 ? 'Out of Stock' : selectedItem.countInStock <= 5 ? `Only ${selectedItem.countInStock} left in stock` : 'In Stock'}
                      </span>
                    </div>
                    <div className="quick-actions">
                      <button
                        onClick={() => handleAddToCart(selectedItem)}
                        className="btn btn-primary btn-lg"
                        disabled={selectedItem.countInStock === 0 || cartLoading}
                      >
                        <ShoppingBag size={20} />
                        {cartLoading ? 'Adding...' : 'Add to Cart'}
                      </button>
                      <button
                        onClick={() => handleRemove(selectedItem._id)}
                        className="btn btn-danger btn-lg"
                      >
                        <Trash2 size={20} />
                        Remove from Wishlist
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}