'use client';
import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ChevronLeft, ChevronRight, ShoppingBag, Heart, 
  Star, Truck, RotateCcw, Shield, User, 
  Minus, Plus, Share2, Eye, X
} from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/hooks/storefront/useAuth';
import { useCart } from '@/hooks/storefront/useCart';
import { useWishlist } from '@/hooks/storefront/useWishlist';
import { formatPrice } from '@/lib/utils';
import { ProductImage } from '@/components/ProductImage';

interface Product {
  id: string;
  _id: string;
  name: string;
  description: string;
  price: number;
  comparePrice?: number;
  images: string[];
  category: string;
  brand?: string;
  countInStock: number;
  rating: number;
  numReviews: number;
  features?: string[];
  isFeatured: boolean;
  reviews?: Review[];
}

interface Review {
  _id: string;
  user: string;
  name: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
}

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;
  const { showToast } = useToast();
  const { user } = useAuth();
  const { addToCart, loading: cartLoading } = useCart();
  const { toggleWishlist, isInWishlist, loading: wishlistLoading } = useWishlist();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [showImageModal, setShowImageModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'description' | 'reviews' | 'specs'>('description');
  const isWishlisted = product ? isInWishlist(product._id || product.id) : false;

  useEffect(() => {
    fetchProduct();
  }, [productId]);

  const fetchProduct = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/products/${productId}`);
      if (!response.ok) throw new Error('Product not found');
      const data = await response.json();
      setProduct(data.data || data.product);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = async () => {
    if (!product) return;
    if (!user) {
      showToast('Please sign in to add items to cart', 'info');
      router.push('/login?redirect=' + encodeURIComponent(router.asPath));
      return;
    }
    try {
      await addToCart(product._id || product.id, quantity);
      showToast('Added to cart', 'success');
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleBuyNow = async () => {
    if (!product) return;
    if (!user) {
      showToast('Please sign in to purchase', 'info');
      router.push('/login?redirect=' + encodeURIComponent(router.asPath));
      return;
    }
    try {
      await addToCart(product._id || product.id, quantity);
      router.push('/checkout');
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleWishlist = async () => {
    if (!product) return;
    if (!user) {
      showToast('Please sign in to use wishlist', 'info');
      router.push('/login');
      return;
    }
    try {
      await toggleWishlist(product._id || product.id);
      showToast(isWishlisted ? 'Removed from wishlist' : 'Added to wishlist', 'success');
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const discount = product?.comparePrice 
    ? Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100)
    : 0;

  if (loading) {
    return (
      <div className="product-detail-loading">
        <div className="skeleton-gallery" />
        <div className="skeleton-info">
          <div className="skeleton-line long" />
          <div className="skeleton-line" />
          <div className="skeleton-line short" />
          <div className="skeleton-line" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="product-not-found">
        <Eye size={64} />
        <h2>Product Not Found</h2>
        <p>The product you're looking for doesn't exist or has been removed.</p>
        <Link href="/products" className="btn btn-primary">
          <ChevronLeft size={18} /> Continue Shopping
        </Link>
      </div>
    );
  }

  const images = product.images.length > 0 ? product.images : ['/placeholder-product.svg'];

  return (
    <div className="product-detail-page">
      {/* Breadcrumb */}
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <ChevronRight size={16} />
        <Link href="/products">Products</Link>
        <ChevronRight size={16} />
        <Link href={`/products?category=${product.category}`}>{product.category}</Link>
        <ChevronRight size={16} />
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="product-detail-grid">
        {/* Product Gallery */}
        <div className="product-gallery">
          <div className="main-image">
            <button 
              onClick={() => setShowImageModal(true)}
              className="main-image-btn"
              aria-label="View full size image"
            >
              <ProductImage 
                src={images[selectedImage]} 
                alt={product.name}
                width={600}
                height={600}
                sizes="600px"
                className="main-product-image"
              />
              <Eye size={24} className="zoom-icon" />
            </button>
          </div>
          
          {images.length > 1 && (
            <div className="thumbnails" role="group" aria-label="Product images">
              {images.map((img, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedImage(index)}
                  className={`thumbnail ${index === selectedImage ? 'active' : ''}`}
                  aria-label={`View image ${index + 1}`}
                  aria-current={index === selectedImage ? 'true' : 'false'}
                >
                  <ProductImage 
                    src={img} 
                    alt={`${product.name} - Image ${index + 1}`}
                    width={80}
                    height={80}
                    sizes="80px"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Image Modal */}
          <AnimatePresence>
            {showImageModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="image-modal"
                onClick={() => setShowImageModal(false)}
                role="dialog"
                aria-modal="true"
                aria-label="Full size image"
              >
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  className="image-modal-content"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button 
                    onClick={() => setShowImageModal(false)} 
                    className="image-modal-close"
                    aria-label="Close"
                  >
                    <X size={24} />
                  </button>
                  <button 
                    onClick={() => setSelectedImage(selectedImage > 0 ? selectedImage - 1 : images.length - 1)}
                    className="image-modal-nav prev"
                    aria-label="Previous image"
                  >
                    <ChevronLeft size={32} />
                  </button>
                  <ProductImage 
                    src={images[selectedImage]} 
                    alt={product.name}
                    width={1200}
                    height={1200}
                    sizes="1200px"
                    className="modal-product-image"
                  />
                  <button 
                    onClick={() => setSelectedImage(selectedImage < images.length - 1 ? selectedImage + 1 : 0)}
                    className="image-modal-nav next"
                    aria-label="Next image"
                  >
                    <ChevronRight size={32} />
                  </button>
                  <div className="modal-thumbnails">
                    {images.map((img, index) => (
                      <button
                        key={index}
                        onClick={(e) => { e.stopPropagation(); setSelectedImage(index); }}
                        className={`modal-thumbnail ${index === selectedImage ? 'active' : ''}`}
                        aria-label={`View image ${index + 1}`}
                      >
                        <ProductImage src={img} alt="" width={60} height={60} sizes="60px" />
                      </button>
                    ))}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Product Info */}
        <div className="product-info">
          <div className="product-category">
            <Link href={`/products?category=${product.category}`}>{product.category}</Link>
            {product.brand && <span> / {product.brand}</span>}
          </div>

          <h1 className="product-title">{product.name}</h1>

          <div className="product-rating">
            <div className="stars" aria-label={`${product.rating} out of 5 stars`}>
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  size={20}
                  className={i < Math.floor(product.rating) ? 'filled' : i < product.rating ? 'half' : ''}
                  fill={i < Math.floor(product.rating) ? 'currentColor' : 'none'}
                />
              ))}
            </div>
            <span className="rating-text">
              {product.rating.toFixed(1)} ({product.numReviews} reviews)
            </span>
            <Link href="#reviews" className="reviews-link">Write a review</Link>
          </div>

          <div className="product-price">
            <span className="current-price">{formatPrice(product.price)}</span>
            {product.comparePrice && (
              <>
                <span className="compare-price">{formatPrice(product.comparePrice)}</span>
                <span className="discount-badge">-{discount}%</span>
              </>
            )}
          </div>

          <p className="product-description">{product.description}</p>

          {/* Features */}
          {product.features && product.features.length > 0 && (
            <div className="product-features">
              <h3>Key Features</h3>
              <ul>
                {product.features.map((feature, i) => (
                  <li key={i}><CheckCircle size={18} /> {feature}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Stock Status */}
          <div className={`stock-status ${product.countInStock === 0 ? 'out' : product.countInStock <= 5 ? 'low' : 'in'}`}>
            {product.countInStock === 0 ? (
              <>
                <XCircle size={20} />
                <span>Out of Stock</span>
              </>
            ) : product.countInStock <= 5 ? (
              <>
                <AlertCircle size={20} />
                <span>Only {product.countInStock} left in stock!</span>
              </>
            ) : (
              <>
                <CheckCircle size={20} />
                <span>In Stock ({product.countInStock} available)</span>
              </>
            )}
          </div>

          {/* Quantity Selector */}
          <div className="quantity-selector">
            <label>Quantity</label>
            <div className="quantity-input">
              <button 
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
              >
                <Minus size={20} />
              </button>
              <input 
                type="number" 
                value={quantity} 
                onChange={(e) => setQuantity(Math.max(1, Math.min(product.countInStock, parseInt(e.target.value) || 1)))}
                min="1"
                max={product.countInStock}
                aria-label="Quantity"
              />
              <button 
                onClick={() => setQuantity(Math.min(product.countInStock, quantity + 1))}
                disabled={quantity >= product.countInStock}
                aria-label="Increase quantity"
              >
                <Plus size={20} />
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="product-actions">
            <button
              onClick={handleAddToCart}
              className="btn btn-primary btn-lg add-to-cart-btn"
              disabled={product.countInStock === 0 || cartLoading}
            >
              <ShoppingBag size={20} />
              {cartLoading ? 'Adding...' : 'Add to Cart'}
            </button>
            <button
              onClick={handleBuyNow}
              className="btn btn-secondary btn-lg buy-now-btn"
              disabled={product.countInStock === 0 || cartLoading}
            >
              Buy Now
            </button>
          </div>

          {/* Wishlist & Share */}
          <div className="product-secondary-actions">
            <button
              onClick={handleWishlist}
              className={`secondary-btn ${isWishlisted ? 'active' : ''}`}
              disabled={wishlistLoading}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Heart size={20} fill={isWishlisted ? 'currentColor' : 'none'} />
              <span>{isWishlisted ? 'Saved' : 'Save'}</span>
            </button>
            <button className="secondary-btn" onClick={() => navigator.share?.({ title: product.name, url: window.location.href })}>
              <Share2 size={20} />
              <span>Share</span>
            </button>
          </div>

          {/* Trust Badges */}
          <div className="product-trust-badges">
            <div className="trust-item"><Truck size={18} /><span>Free Shipping on ₹499+</span></div>
            <div className="trust-item"><RotateCcw size={18} /><span>7-Day Easy Returns</span></div>
            <div className="trust-item"><Shield size={18} /><span>Secure Payment</span></div>
            <div className="trust-item"><User size={18} /><span>Authentic Products</span></div>
          </div>
        </div>
      </div>

      {/* Product Tabs */}
      <div className="product-tabs">
        <div className="tabs-header" role="tablist">
          <button 
            role="tab" 
            aria-selected={activeTab === 'description'}
            aria-controls="description-panel"
            id="description-tab"
            className={activeTab === 'description' ? 'active' : ''}
            onClick={() => setActiveTab('description')}
          >
            Description
          </button>
          <button 
            role="tab" 
            aria-selected={activeTab === 'specs'}
            aria-controls="specs-panel"
            id="specs-tab"
            className={activeTab === 'specs' ? 'active' : ''}
            onClick={() => setActiveTab('specs')}
          >
            Specifications
          </button>
          <button 
            role="tab" 
            aria-selected={activeTab === 'reviews'}
            aria-controls="reviews-panel"
            id="reviews-tab"
            className={activeTab === 'reviews' ? 'active' : ''}
            onClick={() => setActiveTab('reviews')}
          >
            Reviews ({product.numReviews})
          </button>
        </div>

        <div className="tabs-content">
          <div 
            role="tabpanel" 
            id="description-panel" 
            aria-labelledby="description-tab"
            hidden={activeTab !== 'description'}
          >
            <div className="tab-panel">
              <div className="description-content" style={{ fontFamily: 'var(--font-body)' }}>
                {product.description.split('\n').map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </div>
          </div>

          <div 
            role="tabpanel" 
            id="specs-panel" 
            aria-labelledby="specs-tab"
            hidden={activeTab !== 'specs'}
          >
            <div className="tab-panel">
              <table className="specs-table">
                <tbody>
                  <tr><th>Brand</th><td>{product.brand || 'Generic'}</td></tr>
                  <tr><th>Category</th><td>{product.category}</td></tr>
                  <tr><th>In Stock</th><td>{product.countInStock} units</td></tr>
                  <tr><th>Rating</th><td>{product.rating.toFixed(1)}/5 ({product.numReviews} reviews)</td></tr>
                  {product.features && product.features.map((feature, i) => (
                    <tr key={i}><th>Feature {i + 1}</th><td>{feature}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div 
            role="tabpanel" 
            id="reviews-panel" 
            aria-labelledby="reviews-tab"
            hidden={activeTab !== 'reviews'}
          >
            <div className="tab-panel">
              <div className="reviews-summary">
                <div className="overall-rating">
                  <span className="rating-number">{product.rating.toFixed(1)}</span>
                  <div className="stars-large">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} size={24} className={i < Math.floor(product.rating) ? 'filled' : ''} fill="currentColor" />
                    ))}
                  </div>
                  <span className="review-count">{product.numReviews} reviews</span>
                </div>
                <div className="rating-breakdown">
                  {[5,4,3,2,1].map(star => (
                    <div key={star} className="rating-bar">
                      <span>{star}★</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${Math.random() * 100}%` }} />
                      </div>
                      <span>12%</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="reviews-list">
                {product.reviews && product.reviews.length > 0 ? (
                  product.reviews.map((review) => (
                    <article key={review._id} className="review-card">
                      <div className="review-header">
                        <div className="reviewer">
                          <div className="reviewer-avatar">{review.name?.charAt(0).toUpperCase() || 'U'}</div>
                          <div>
                            <span className="reviewer-name">{review.name}</span>
                            <span className="review-date">{new Date(review.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="review-rating">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} size={16} className={i < review.rating ? 'filled' : ''} fill="currentColor" />
                          ))}
                        </div>
                      </div>
                      <h4 className="review-title">{review.title}</h4>
                      <p className="review-text">{review.comment}</p>
                    </article>
                  ))
                ) : (
                  <div className="no-reviews">
                    <Star size={48} />
                    <h3>No reviews yet</h3>
                    <p>Be the first to review this product!</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      <section className="related-products">
        <h2>You May Also Like</h2>
        <div className="related-grid">
          {/* Would fetch related products here */}
        </div>
      </section>
    </div>
  );
}

// Need CheckCircle, AlertCircle, XCircle
import { CheckCircle, AlertCircle, XCircle } from 'lucide-react';