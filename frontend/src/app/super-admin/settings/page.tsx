'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { 
  Save, Edit, Trash2, Plus, Globe, Shield, 
  CreditCard, Bell, Palette, Database, 
  Key, Mail, Lock, Unlock, RefreshCw,
  ChevronDown, ChevronUp
} from 'lucide-react';
import { motion } from 'framer-motion';

interface SiteSettings {
  site_name: string;
  site_tagline: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  default_currency: string;
  supported_currencies: string[];
  razorpay_key_id: string;
  razorpay_key_secret: string;
  stripe_publishable_key: string;
  stripe_secret_key: string;
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_pass: string;
  smtp_from: string;
  contact_email: string;
  support_email: string;
  abuse_email: string;
  google_analytics_id: string;
  facebook_pixel_id: string;
  recaptcha_site_key: string;
  recaptcha_secret_key: string;
  cdn_url: string;
  file_upload_max_size: number;
  allowed_file_types: string[];
  session_timeout: number;
  password_min_length: number;
  require_2fa_for_admins: boolean;
  allow_registration: boolean;
  email_verification_required: boolean;
  [key: string]: any;
}

export default function SuperAdminSettings() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<SiteSettings>({} as SiteSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState<'general' | 'payments' | 'email' | 'security' | 'cms' | 'advanced'>('general');
  const [dirty, setDirty] = useState(false);
  const [secretsSet, setSecretsSet] = useState<Record<string, boolean>>({});
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const result = await platformJson<any>('/api/platform/admin?q=settings');
      setSettings(result.settings || {});
      setSecretsSet(result.secrets_set || {});
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (key: string, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const result = await platformJson<any>('/api/platform/admin?q=settings', {
        method: 'PATCH',
        body: JSON.stringify({ settings }),
      });
      setSettings(result.settings || settings);
      setSecretsSet(result.secrets_set || {});
      showToast('Settings saved successfully', 'success');
      setDirty(false);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const clearCache = async () => {
    setClearing(true);
    try {
      await platformJson('/api/platform/admin?q=cache', { method: 'POST', body: '{}' });
      showToast('Platform cache cleared', 'success');
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setClearing(false);
    }
  };

  const secretPlaceholder = (key: string, fallback = '********') =>
    secretsSet[key] ? 'Saved — leave blank to keep current value' : fallback;

  const sections = [
    { id: 'general', label: 'General', icon: Globe },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'email', label: 'Email', icon: Mail },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'cms', label: 'CMS & Banners', icon: Palette },
    { id: 'advanced', label: 'Advanced', icon: Database },
  ];

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="super-admin-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Platform Settings</h1>
          <p>Configure platform-wide settings, payments, email, security & more</p>
        </div>
        <div className="header-actions">
          {dirty && (
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
              <Save size={18} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>

      {/* Settings Layout */}
      <div className="settings-layout">
        {/* Sidebar Navigation */}
        <aside className="settings-sidebar">
          <nav aria-label="Settings sections">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`settings-nav-item ${activeSection === id ? 'active' : ''}`}
                onClick={() => setActiveSection(id as any)}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Content Area */}
        <main className="settings-content">
          {/* General Settings */}
          {activeSection === 'general' && (
            <div className="settings-section">
              <h2>General Settings</h2>
              <div className="settings-grid">
                <div className="form-group">
                  <label>Site Name</label>
                  <input 
                    type="text" 
                    value={settings.site_name || ''} 
                    onChange={(e) => handleChange('site_name', e.target.value)} 
                  />
                </div>
                <div className="form-group">
                  <label>Site Tagline</label>
                  <input 
                    type="text" 
                    value={settings.site_tagline || ''} 
                    onChange={(e) => handleChange('site_tagline', e.target.value)} 
                  />
                </div>
                <div className="form-group">
                  <label>Default Currency</label>
                  <select value={settings.default_currency || 'INR'} onChange={(e) => handleChange('default_currency', e.target.value)}>
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Supported Currencies (comma separated)</label>
                  <input 
                    type="text" 
                    value={(settings.supported_currencies || ['INR']).join(', ')} 
                    onChange={(e) => handleChange('supported_currencies', e.target.value.split(',').map(s => s.trim()))} 
                  />
                </div>
                <div className="form-group full-width">
                  <label>Contact Email</label>
                  <input 
                    type="email" 
                    value={settings.contact_email || ''} 
                    onChange={(e) => handleChange('contact_email', e.target.value)} 
                  />
                </div>
                <div className="form-group full-width">
                  <label>Support Email</label>
                  <input 
                    type="email" 
                    value={settings.support_email || ''} 
                    onChange={(e) => handleChange('support_email', e.target.value)} 
                  />
                </div>
                <div className="form-group full-width">
                  <label>Abuse Email</label>
                  <input 
                    type="email" 
                    value={settings.abuse_email || ''} 
                    onChange={(e) => handleChange('abuse_email', e.target.value)} 
                  />
                </div>
              </div>

              <div className="settings-divider" />

              <h3>Maintenance Mode</h3>
              <div className="settings-grid">
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input 
                      type="checkbox" 
                      checked={settings.maintenance_mode || false} 
                      onChange={(e) => handleChange('maintenance_mode', e.target.checked)} 
                    />
                    <span>Enable Maintenance Mode</span>
                  </label>
                </div>
              </div>
              <div className="form-group full-width">
                <label>Maintenance Message</label>
                <textarea 
                  value={settings.maintenance_message || 'We\'re performing scheduled maintenance. Please check back soon.'} 
                  onChange={(e) => handleChange('maintenance_message', e.target.value)} 
                  rows={3}
                />
              </div>
            </div>
          )}

          {/* Payments Settings */}
          {activeSection === 'payments' && (
            <div className="settings-section">
              <h2>Payment Gateways</h2>
              
              <div className="payment-provider">
                <h3><CreditCard size={20} /> Razorpay</h3>
                <div className="settings-grid">
                  <div className="form-group">
                    <label>Key ID</label>
                    <input 
                      type="text" 
                      value={settings.razorpay_key_id || ''} 
                      onChange={(e) => handleChange('razorpay_key_id', e.target.value)} 
                      placeholder="rzp_test_..."
                    />
                  </div>
                  <div className="form-group">
                    <label>Key Secret</label>
                    <input 
                      type="password" 
                      value={settings.razorpay_key_secret || ''} 
                      onChange={(e) => handleChange('razorpay_key_secret', e.target.value)} 
                      placeholder={secretPlaceholder('razorpay_key_secret')}
                      autoComplete="new-password"
                    />
                  </div>
                </div>
              </div>

              <div className="payment-provider">
                <h3><CreditCard size={20} /> Stripe</h3>
                <div className="settings-grid">
                  <div className="form-group">
                    <label>Publishable Key</label>
                    <input 
                      type="text" 
                      value={settings.stripe_publishable_key || ''} 
                      onChange={(e) => handleChange('stripe_publishable_key', e.target.value)} 
                      placeholder="pk_test_..."
                    />
                  </div>
                  <div className="form-group">
                    <label>Secret Key</label>
                    <input 
                      type="password" 
                      value={settings.stripe_secret_key || ''} 
                      onChange={(e) => handleChange('stripe_secret_key', e.target.value)} 
                      placeholder={secretPlaceholder('stripe_secret_key', 'sk_test_...')}
                      autoComplete="new-password"
                    />
                  </div>
                </div>
              </div>

              <div className="payment-provider">
                <h3>Other Payment Methods</h3>
                <div className="settings-grid">
                  <div className="form-group checkbox-group">
                    <label className="checkbox-label">
                      <input type="checkbox" checked={settings.upi_enabled !== false} onChange={(e) => handleChange('upi_enabled', e.target.checked)} />
                      <span>UPI Payments (via Razorpay)</span>
                    </label>
                  </div>
                  <div className="form-group checkbox-group">
                    <label className="checkbox-label">
                      <input type="checkbox" checked={settings.cod_enabled !== false} onChange={(e) => handleChange('cod_enabled', e.target.checked)} />
                      <span>Cash on Delivery (COD)</span>
                    </label>
                  </div>
                  <div className="form-group checkbox-group">
                    <label className="checkbox-label">
                      <input type="checkbox" checked={!!settings.netbanking_enabled} onChange={(e) => handleChange('netbanking_enabled', e.target.checked)} />
                      <span>Net Banking</span>
                    </label>
                  </div>
                  <div className="form-group checkbox-group">
                    <label className="checkbox-label">
                      <input type="checkbox" checked={!!settings.wallet_enabled} onChange={(e) => handleChange('wallet_enabled', e.target.checked)} />
                      <span>Wallet Payments</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Email Settings */}
          {activeSection === 'email' && (
            <div className="settings-section">
              <h2>Email Configuration</h2>
              <div className="settings-grid">
                <div className="form-group">
                  <label>SMTP Host</label>
                  <input 
                    type="text" 
                    value={settings.smtp_host || ''} 
                    onChange={(e) => handleChange('smtp_host', e.target.value)} 
                    placeholder="smtp.gmail.com"
                  />
                </div>
                <div className="form-group">
                  <label>SMTP Port</label>
                  <input 
                    type="number" 
                    value={settings.smtp_port || 587} 
                    onChange={(e) => handleChange('smtp_port', parseInt(e.target.value))} 
                  />
                </div>
                <div className="form-group">
                  <label>SMTP Username</label>
                  <input 
                    type="text" 
                    value={settings.smtp_user || ''} 
                    onChange={(e) => handleChange('smtp_user', e.target.value)} 
                  />
                </div>
                <div className="form-group">
                  <label>SMTP Password</label>
                  <input 
                    type="password" 
                    value={settings.smtp_pass || ''} 
                    onChange={(e) => handleChange('smtp_pass', e.target.value)} 
                    placeholder={secretPlaceholder('smtp_pass')}
                    autoComplete="new-password"
                  />
                </div>
                <div className="form-group full-width">
                  <label>From Email</label>
                  <input 
                    type="email" 
                    value={settings.smtp_from || ''} 
                    onChange={(e) => handleChange('smtp_from', e.target.value)} 
                  />
                </div>
              </div>

              <div className="settings-divider" />

              <h3>Email Branding</h3>
              <div className="settings-grid">
                <div className="form-group">
                  <label>From Name</label>
                  <input
                    type="text"
                    value={settings.email_from_name || ''}
                    onChange={(e) => handleChange('email_from_name', e.target.value)}
                    placeholder="ShopSmart"
                  />
                </div>
                <div className="form-group">
                  <label>Email Footer Text</label>
                  <input
                    type="text"
                    value={settings.email_footer_text || ''}
                    onChange={(e) => handleChange('email_footer_text', e.target.value)}
                    placeholder="© ShopSmart. All rights reserved."
                  />
                </div>
              </div>
            </div>
          )}

          {/* Security Settings */}
          {activeSection === 'security' && (
            <div className="settings-section">
              <h2>Security Settings</h2>
              <div className="settings-grid">
                <div className="form-group">
                  <label>Session Timeout (minutes)</label>
                  <input 
                    type="number" 
                    value={settings.session_timeout || 60} 
                    onChange={(e) => handleChange('session_timeout', parseInt(e.target.value))} 
                    min="5" max="10080"
                  />
                </div>
                <div className="form-group">
                  <label>Minimum Password Length</label>
                  <input 
                    type="number" 
                    value={settings.password_min_length || 8} 
                    onChange={(e) => handleChange('password_min_length', parseInt(e.target.value))} 
                    min="6" max="64"
                  />
                </div>
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input 
                      type="checkbox" 
                      checked={settings.require_2fa_for_admins || false} 
                      onChange={(e) => handleChange('require_2fa_for_admins', e.target.checked)} 
                    />
                    <span>Require 2FA for Admins</span>
                  </label>
                </div>
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input 
                      type="checkbox" 
                      checked={settings.allow_registration !== false} 
                      onChange={(e) => handleChange('allow_registration', e.target.checked)} 
                    />
                    <span>Allow User Registration</span>
                  </label>
                </div>
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input 
                      type="checkbox" 
                      checked={settings.email_verification_required || false} 
                      onChange={(e) => handleChange('email_verification_required', e.target.checked)} 
                    />
                    <span>Require Email Verification</span>
                  </label>
                </div>
              </div>

              <div className="settings-divider" />

              <h3>reCAPTCHA</h3>
              <div className="settings-grid">
                <div className="form-group">
                  <label>Site Key</label>
                  <input 
                    type="text" 
                    value={settings.recaptcha_site_key || ''} 
                    onChange={(e) => handleChange('recaptcha_site_key', e.target.value)} 
                  />
                </div>
                <div className="form-group">
                  <label>Secret Key</label>
                  <input 
                    type="password" 
                    value={settings.recaptcha_secret_key || ''} 
                    onChange={(e) => handleChange('recaptcha_secret_key', e.target.value)} 
                    placeholder={secretPlaceholder('recaptcha_secret_key')}
                    autoComplete="new-password"
                  />
                </div>
              </div>
            </div>
          )}

          {/* CMS Settings */}
          {activeSection === 'cms' && (
            <div className="settings-section">
              <h2>Main Site CMS &amp; Banners</h2>
              <p className="text-muted">Control the pricing landing page content: hero copy, announcement bar, footer and SEO.</p>

              <div className="settings-grid">
                <div className="form-group full-width">
                  <label>Hero Title</label>
                  <input
                    type="text"
                    value={settings.hero_title || ''}
                    onChange={(e) => handleChange('hero_title', e.target.value)}
                    placeholder="Launch your own online store"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Hero Subtitle</label>
                  <textarea
                    rows={3}
                    value={settings.hero_subtitle || ''}
                    onChange={(e) => handleChange('hero_subtitle', e.target.value)}
                    placeholder="Simple pricing with real limits..."
                  />
                </div>
                <div className="form-group full-width">
                  <label>Announcement Banner</label>
                  <input
                    type="text"
                    value={settings.announcement_banner || ''}
                    onChange={(e) => handleChange('announcement_banner', e.target.value)}
                    placeholder="e.g. Launch offer — 20% off with code LAUNCH20"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Footer Text</label>
                  <input
                    type="text"
                    value={settings.footer_text || ''}
                    onChange={(e) => handleChange('footer_text', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>SEO Title</label>
                  <input
                    type="text"
                    value={settings.seo_title || ''}
                    onChange={(e) => handleChange('seo_title', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>SEO Description</label>
                  <input
                    type="text"
                    value={settings.seo_description || ''}
                    onChange={(e) => handleChange('seo_description', e.target.value)}
                  />
                </div>
              </div>
              <p className="text-muted" style={{ marginTop: 12 }}>
                Manage promo coupons from <a href="/super-admin/coupons"><strong>Coupons</strong></a>.
              </p>
            </div>
          )}

          {/* Advanced Settings */}
          {activeSection === 'advanced' && (
            <div className="settings-section">
              <h2>Advanced Configuration</h2>
              <div className="settings-grid">
                <div className="form-group">
                  <label>CDN URL</label>
                  <input 
                    type="url" 
                    value={settings.cdn_url || ''} 
                    onChange={(e) => handleChange('cdn_url', e.target.value)} 
                    placeholder="https://cdn.example.com"
                  />
                </div>
                <div className="form-group">
                  <label>Max File Upload Size (MB)</label>
                  <input 
                    type="number" 
                    value={settings.file_upload_max_size || 10} 
                    onChange={(e) => handleChange('file_upload_max_size', parseInt(e.target.value))} 
                    min="1" max="100"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Allowed File Types (comma separated)</label>
                  <input 
                    type="text" 
                    value={(settings.allowed_file_types || ['jpg', 'jpeg', 'png', 'webp', 'pdf']).join(', ')} 
                    onChange={(e) => handleChange('allowed_file_types', e.target.value.split(',').map(s => s.trim()))} 
                  />
                </div>
                <div className="form-group full-width">
                  <label>Google Analytics ID</label>
                  <input 
                    type="text" 
                    value={settings.google_analytics_id || ''} 
                    onChange={(e) => handleChange('google_analytics_id', e.target.value)} 
                    placeholder="G-XXXXXXXXXX"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Facebook Pixel ID</label>
                  <input 
                    type="text" 
                    value={settings.facebook_pixel_id || ''} 
                    onChange={(e) => handleChange('facebook_pixel_id', e.target.value)} 
                  />
                </div>
              </div>

              <div className="settings-divider" />

              <h3>Database & Cache</h3>
              <div className="advanced-actions">
                <button className="btn btn-secondary" onClick={clearCache} disabled={clearing}>
                  <RefreshCw size={18} /> {clearing ? 'Clearing...' : 'Clear Platform Cache'}
                </button>
                <a className="btn btn-secondary" href="/super-admin/audit-logs">
                  <Database size={18} /> View Audit Trail
                </a>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}