'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Trash2, Plus, Minus, ChevronLeft, ChevronRight,
  ShoppingBag, CreditCard, Truck, Shield, RotateCcw,
  X, Heart
} from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/hooks/storefront/useAuth';
import { useCart } from '@/hooks/storefront/useCart';
import { useWishlist } from '@/hooks/storefront/useWishlist';
import { formatPrice } from '@/lib/utils';
import { ProductImage } from '@/components/ProductImage';

export default function CartPage() {
  const { showToast } = useToast();
  const { user } = useAuth();
  const { cart, cartCount, updateQuantity, removeItem, clearCart, loading, refreshCart } = useCart();
  const { addToWishlist, isInWishlist } = useWishlist();
  const [couponCode, setCouponCode] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponDiscount, setCouponDiscount] = useState(0);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const subtotal = cart?.items.reduce((sum, item) => sum + item.price * item.quantity, 0) || 0;
  const shipping = subtotal >= 499 ? 0 : 99;
  const total = subtotal + shipping - couponDiscount;

  const handleUpdateQuantity = async (itemId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    await updateQuantity(itemId, newQuantity);
  };

  const handleRemove = async (itemId: string) => {
    await removeItem(itemId);
    showToast('Item removed from cart', 'success');
  };

  const handleMoveToWishlist = async (item: any) => {
    if (!user) {
      showToast('Please sign in to use wishlist', 'info');
      return;
    }
    try {
      await addToWishlist(item.product);
      await removeItem(item.id);
      showToast('Moved to wishlist', 'success');
    } catch (e) {
      showToast('Failed to move to wishlist', 'error');
    }
  };

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setApplyingCoupon(true);
    setCouponError(null);
    try {
      // In real app, call coupon validation API
      // For demo, simulate a 10% discount for code SAVE10
      if (couponCode.toUpperCase() === 'SAVE10') {
        setCouponDiscount(Math.round(subtotal * 0.1));
        showToast('Coupon applied: 10% off!', 'success');
      } else if (couponCode.toUpperCase() === 'WELCOME20') {
        setCouponDiscount(Math.min(Math.round(subtotal * 0.2), 500));
        showToast('Coupon applied: 20% off (max ₹500)!', 'success');
      } else {
        setCouponError('Invalid coupon code');
      }
    } catch (e) {
      setCouponError('Failed to apply coupon');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setCouponCode('');
    setCouponDiscount(0);
    setCouponError(null);
  };

  if (!user) {
    return (
      <div className="cart-empty-state">
        <ShoppingBag size={64} />
        <h2>Please Sign In</h2>
        <p>Sign in to view and manage your cart</p>
        <Link href="/login?redirect=/cart" className="btn btn-primary">
          Sign In
        </Link>
        <p className="or-divider">or</p>
        <Link href="/products" className="btn btn-secondary">
          <ChevronLeft size={18} /> Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <div className="cart-header">
        <h1>Shopping Cart</h1>
        <span className="cart-count">{cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
      </div>

      {cart?.items.length === 0 ? (
        <div className="cart-empty">
          <ShoppingBag size={64} />
          <h2>Your cart is empty</h2>
          <p>Looks like you haven't added anything yet.</p>
          <Link href="/products" className="btn btn-primary">
            <ChevronLeft size={18} /> Continue Shopping
          </Link>
        </div>
      ) : (
        <>
          <div className="cart-grid">
            {/* Cart Items */}
            <div className="cart-items-section">
              <div className="cart-items">
                {cart?.items.map((item, index) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="cart-item"
                  >
                    <Link href={`/products/${item.product}`} className="item-image-link">
                      <ProductImage 
                        src={item.image} 
                        alt={item.name}
                        width={120}
                        height={120}
                        sizes="120px"
                        className="item-image"
                      />
                    </Link>
                    <div className="item-details">
                      <Link href={`/products/${item.product}`} className="item-name">
                        {item.name}
                      </Link>
                      <div className="item-price">{formatPrice(item.price)}</div>
                      <div className="item-quantity">
                        <button
                          onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                          disabled={item.quantity <= 1 || loading}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={18} />
                        </button>
                        <span className="qty-value">{item.quantity}</span>
                        <button
                          onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                          disabled={loading}
                          aria-label="Increase quantity"
                        >
                          <Plus size={18} />
                        </button>
                      </div>
                    </div>
                    <div className="item-total">
                      <span className="total-price">{formatPrice(item.price * item.quantity)}</span>
                    </div>
                    <div className="item-actions">
                      <button
                        onClick={() => handleMoveToWishlist(item)}
                        className="action-btn"
                        aria-label="Move to wishlist"
                      >
                        <Heart size={18} />
                      </button>
                      <button
                        onClick={() => handleRemove(item.id)}
                        className="action-btn danger"
                        aria-label="Remove from cart"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Coupon */}
              <div className="cart-coupon">
                <h3>Coupon Code</h3>
                <div className="coupon-input-group">
                  <input
                    type="text"
                    placeholder="Enter coupon code"
                    value={couponCode}
                    onChange={(e) => { setCouponCode(e.target.value); setCouponError(null); }}
                    disabled={applyingCoupon}
                  />
                  <button 
                    onClick={applyCoupon} 
                    disabled={applyingCoupon || !couponCode.trim()}
                    className="btn btn-secondary"
                  >
                    {applyingCoupon ? 'Applying...' : 'Apply'}
                  </button>
                </div>
                {couponError && <p className="coupon-error">{couponError}</p>}
                {couponDiscount > 0 && (
                  <div className="coupon-success">
                    <span>Coupon applied! You saved {formatPrice(couponDiscount)}</span>
                    <button onClick={removeCoupon} className="remove-coupon" aria-label="Remove coupon">
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Order Summary */}
            <div className="cart-summary-section">
              <div className="cart-summary">
                <h2>Order Summary</h2>
                <div className="summary-lines">
                  <div className="summary-line">
                    <span>Subtotal ({cartCount} items)</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  <div className="summary-line">
                    <span>Shipping</span>
                    <span>{shipping === 0 ? 'Free' : formatPrice(shipping)}</span>
                  </div>
                  {shipping > 0 && (
                    <p className="shipping-hint">Add {formatPrice(499 - subtotal)} more for free shipping!</p>
                  )}
                  {couponDiscount > 0 && (
                    <div className="summary-line discount">
                      <span>Discount</span>
                      <span>-{formatPrice(couponDiscount)}</span>
                    </div>
                  )}
                  <div className="summary-line total">
                    <span>Total</span>
                    <span>{formatPrice(total)}</span>
                  </div>
                </div>

                <div className="summary-trust">
                  <div className="trust-item"><Shield size={18} /><span>Secure Checkout</span></div>
                  <div className="trust-item"><Truck size={18} /><span>Fast Delivery</span></div>
                  <div className="trust-item"><RotateCcw size={18} /><span>Easy Returns</span></div>
                </div>

                <Link href="/checkout" className="btn btn-primary btn-block checkout-btn">
                  <CreditCard size={20} />
                  Proceed to Checkout
                </Link>

                <Link href="/products" className="btn btn-secondary btn-block continue-shopping">
                  <ChevronLeft size={18} /> Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}