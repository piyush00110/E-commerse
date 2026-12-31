'use client';
import React from 'react';
import Link from 'next/link';
import { Facebook, Instagram, Twitter, Youtube, Mail, Phone, MapPin, ArrowRight, Shield, Truck, RotateCcw, CreditCard } from 'lucide-react';

const FOOTER_LINKS = {
  company: [
    { label: 'About Us', href: '/about' },
    { label: 'Careers', href: '/careers' },
    { label: 'Press', href: '/press' },
    { label: 'Blog', href: '/blog' },
    { label: 'Affiliates', href: '/affiliates' },
  ],
  support: [
    { label: 'Help Center', href: '/help' },
    { label: 'Contact Us', href: '/contact' },
    { label: 'Returns & Refunds', href: '/returns' },
    { label: 'Shipping Info', href: '/shipping' },
    { label: 'Track Order', href: '/track' },
  ],
  legal: [
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms of Service', href: '/terms' },
    { label: 'Cookie Policy', href: '/cookies' },
    { label: 'Accessibility', href: '/accessibility' },
  ],
  account: [
    { label: 'My Account', href: '/account' },
    { label: 'Wishlist', href: '/wishlist' },
    { label: 'Order History', href: '/orders' },
    { label: 'Gift Cards', href: '/gift-cards' },
  ],
};

const SOCIAL_LINKS = [
  { icon: Facebook, href: 'https://facebook.com', label: 'Facebook' },
  { icon: Instagram, href: 'https://instagram.com', label: 'Instagram' },
  { icon: Twitter, href: 'https://twitter.com', label: 'Twitter' },
  { icon: Youtube, href: 'https://youtube.com', label: 'YouTube' },
];

const TRUST_BADGES = [
  { icon: Shield, text: 'Secure Payment' },
  { icon: Truck, text: 'Free Shipping' },
  { icon: RotateCcw, text: 'Easy Returns' },
  { icon: CreditCard, text: 'Multiple Payment Options' },
];

export function StorefrontFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="storefront-footer" role="contentinfo">
      <div className="footer-top">
        <div className="footer-brand">
          <Link href="/" className="footer-logo" aria-label="ShopSmart Home">
            <span className="logo-icon">S</span>
            <span className="logo-text">Shop<span className="logo-accent">Smart</span></span>
          </Link>
          <p className="footer-tagline">Your trusted online shopping destination. Quality products, great prices, exceptional service.</p>
          <div className="footer-social">
            {SOCIAL_LINKS.map(({ icon: Icon, href, label }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="social-link" aria-label={label}>
                <Icon size={20} />
              </a>
            ))}
          </div>
        </div>

        <nav className="footer-links" aria-label="Footer navigation">
          <div className="footer-column">
            <h3>Company</h3>
            <ul>
              {FOOTER_LINKS.company.map((link) => (
                <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
              ))}
            </ul>
          </div>
          <div className="footer-column">
            <h3>Support</h3>
            <ul>
              {FOOTER_LINKS.support.map((link) => (
                <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
              ))}
            </ul>
          </div>
          <div className="footer-column">
            <h3>Legal</h3>
            <ul>
              {FOOTER_LINKS.legal.map((link) => (
                <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
              ))}
            </ul>
          </div>
          <div className="footer-column">
            <h3>My Account</h3>
            <ul>
              {FOOTER_LINKS.account.map((link) => (
                <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="footer-contact">
          <h3>Contact Us</h3>
          <div className="contact-info">
            <div className="contact-item">
              <MapPin size={20} />
              <span>123 Commerce Street, Business District, Mumbai 400001, India</span>
            </div>
            <div className="contact-item">
              <Phone size={20} />
              <a href="tel:+91-800-123-4567">+91 800 123 4567</a>
            </div>
            <div className="contact-item">
              <Mail size={20} />
              <a href="mailto:support@shopsmart.com">support@shopsmart.com</a>
            </div>
          </div>
        </div>
      </div>

      <div className="footer-trust">
        <div className="trust-badges">
          {TRUST_BADGES.map(({ icon: Icon, text }) => (
            <div key={text} className="trust-badge">
              <Icon size={24} />
              <span>{text}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-legal">
          <p>&copy; {currentYear} ShopSmart. All rights reserved.</p>
          <div className="payment-methods">
            <span className="payment-label">Accepted payments:</span>
            <div className="payment-icons">
              <span className="payment-icon visa">Visa</span>
              <span className="payment-icon mastercard">Mastercard</span>
              <span className="payment-icon upi">UPI</span>
              <span className="payment-icon cod">COD</span>
            </div>
          </div>
        </div>
        <div className="footer-powered">
          <p>Powered by <a href="/pricing" target="_blank" rel="noopener noreferrer">ShopSmart Platform</a></p>
        </div>
      </div>
    </footer>
  );
}