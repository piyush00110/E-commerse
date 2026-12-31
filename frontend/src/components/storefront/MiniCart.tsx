'use client';
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Minus, Trash2, ShoppingBag, CreditCard, Truck, Shield } from 'lucide-react';
import Link from 'next/link';
import { useCart } from '@/hooks/storefront/useCart';
import { formatPrice } from '@/lib/utils';

export function MiniCart() {
  const { cart, cartCount, isOpen, toggleCart, updateQuantity, removeItem, clearCart, loading } = useCart();
  const cartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (isOpen && cartRef.current && !cartRef.current.contains(e.target as Node)) {
        toggleCart();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, toggleCart]);

  const subtotal = cart?.items.reduce((sum, item) => sum + item.price * item.quantity, 0) || 0;
  const shipping = subtotal >= 499 ? 0 : 99;
  const total = subtotal + shipping;

  if (!isOpen) return null;

  return (
    <motion.aside
      ref={cartRef}
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      className="mini-cart"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <div className="mini-cart-overlay" onClick={toggleCart} />
      
      <div className="mini-cart-panel">
        {/* Header */}
        <header className="mini-cart-header">
          <h2>Shopping Cart</h2>
          <span className="cart-item-count">{cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
          <button onClick={toggleCart} className="mini-cart-close" aria-label="Close cart">
            <X size={24} />
          </button>
        </header>

        {/* Items */}
        <div className="mini-cart-items">
          {cart?.items.length === 0 ? (
            <div className="mini-cart-empty">
              <ShoppingBag size={48} />
              <h3>Your cart is empty</h3>
              <p>Looks like you haven't added anything yet.</p>
              <Link href="/products" className="continue-shopping-btn" onClick={toggleCart}>
                Continue Shopping
              </Link>
            </div>
          ) : (
            cart?.items.map((item) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="mini-cart-item"
              >
                <Link href={`/products/${item.productId}`} className="item-image-link" aria-label={`View ${item.name}`}>
                  <img src={item.image} alt={item.name} className="item-image" />
                </Link>
                <div className="item-details">
                  <Link href={`/products/${item.productId}`} className="item-name" onClick={toggleCart}>
                    {item.name}
                  </Link>
                  <div className="item-price">{formatPrice(item.price)}</div>
                  <div className="item-quantity">
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="qty-btn"
                      disabled={item.quantity <= 1 || loading}
                      aria-label="Decrease quantity"
                    >
                      <Minus size={16} />
                    </button>
                    <span className="qty-value">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="qty-btn"
                      disabled={loading}
                      aria-label="Increase quantity"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => removeItem(item.id)}
                  className="item-remove"
                  aria-label={`Remove ${item.name} from cart`}
                  disabled={loading}
                >
                  <Trash2 size={18} />
                </button>
              </motion.div>
            ))
          )}
        </div>

        {/* Summary */}
        {cart?.items.length && (
          <>
            <div className="mini-cart-divider" />
            <div className="mini-cart-summary">
              <div className="summary-row">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>Shipping</span>
                <span>{shipping === 0 ? 'Free' : formatPrice(shipping)}</span>
              </div>
              {shipping > 0 && (
                <p className="free-shipping-hint">Add {formatPrice(499 - subtotal)} more for free shipping!</p>
              )}
              <div className="summary-row total">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>

            {/* Trust Badges */}
            <div className="mini-cart-trust">
              <div className="trust-item">
                <Shield size={16} />
                <span>Secure Checkout</span>
              </div>
              <div className="trust-item">
                <Truck size={16} />
                <span>Fast Delivery</span>
              </div>
              <div className="trust-item">
                <CreditCard size={16} />
                <span>Easy Returns</span>
              </div>
            </div>

            {/* Actions */}
            <div className="mini-cart-actions">
              <Link href="/cart" className="view-cart-btn" onClick={toggleCart}>
                View & Edit Cart
              </Link>
              <Link href="/checkout" className="checkout-btn" onClick={toggleCart}>
                <CreditCard size={18} />
                Proceed to Checkout
              </Link>
            </div>
          </>
        )}
      </div>
    </motion.aside>
  );
}