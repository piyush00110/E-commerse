'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { 
  Save, Edit, Globe, Shield, CreditCard, Mail, 
  Palette, Database, Key, Lock, Unlock, Bell,
  Truck, RotateCcw, CheckCircle, XCircle,
  ChevronDown, ChevronUp
} from 'lucide-react';
import { motion } from 'framer-motion';

interface StoreSettings {
  store_name: string;
  tagline: string;
  hero_title: string;
  hero_subtitle: string;
  logo_url: string;
  theme_color: string;
  announcement: string;
  seo_title: string;
  seo_description: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  contact_hours: string;
  instagram_url: string;
  facebook_url: string;
  whatsapp_number: string;
  timezone: string;
  currency: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  // Business website
  business_headline: string;
  business_tagline: string;
  about: string;
  services: string;
  cta_label: string;
  cta_url: string;
  // Integrations
  integration_payment_notes: string;
  integration_email_from: string;
  integration_shipping_origin: string;
  integration_analytics_id: string;
}

const TIMEZONES = [
  'Asia/Kolkata', 'America/New_York', 'America/Los_Angeles', 'Europe/London',
  'Europe/Paris', 'Asia/Tokyo', 'Asia/Singapore', 'Australia/Sydney',
];

export default function DashboardSettings() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<StoreSettings>({
    store_name: '',
    tagline: '',
    hero_title: '',
    hero_subtitle: '',
    logo_url: '',
    theme_color: '#141414',
    announcement: '',
    seo_title: '',
    seo_description: '',
    contact_email: '',
    contact_phone: '',
    contact_address: '',
    contact_hours: '',
    instagram_url: '',
    facebook_url: '',
    whatsapp_number: '',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    maintenance_mode: false,
    maintenance_message: '',
    business_headline: '',
    business_tagline: '',
    about: '',
    services: '',
    cta_label: '',
    cta_url: '',
    integration_payment_notes: '',
    integration_email_from: '',
    integration_shipping_origin: '',
    integration_analytics_id: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [integrationModal, setIntegrationModal] = useState<'payments' | 'email' | 'shipping' | 'analytics' | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'business' | 'contact' | 'seo' | 'maintenance' | 'integrations'>('general');

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const response = await platformJson<any>('/api/platform/me');
      const domain = response.domains?.[0];
      if (domain?.settings_json) {
        setSettings(prev => ({ ...prev, ...domain.settings_json }));
      }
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

  const handleSave = async (): Promise<boolean> => {
    if (!settings.store_name.trim()) {
      showToast('Store name is required', 'error');
      return false;
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(settings.theme_color)) {
      showToast('Theme color must be a 6-digit hex value like #141414', 'error');
      return false;
    }
    setSaving(true);
    try {
      await platformJson('/api/platform/domains', {
        method: 'POST',
        body: JSON.stringify({ action: 'theme', settings }),
      });
      showToast('Settings saved', 'success');
      setDirty(false);
      return true;
    } catch (e: any) {
      showToast(e.message, 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'general', label: 'General', icon: Globe },
    { id: 'business', label: 'Business Site', icon: Palette },
    { id: 'contact', label: 'Contact Info', icon: Mail },
    { id: 'seo', label: 'SEO', icon: Shield },
    { id: 'maintenance', label: 'Maintenance', icon: RotateCcw },
    { id: 'integrations', label: 'Integrations', icon: Database },
  ];

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Store Settings</h1>
          <p>Configure your store information, appearance, and integrations</p>
        </div>
        {dirty && (
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            <Save size={18} /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        )}
      </div>

      <div className="settings-layout">
        <aside className="settings-sidebar">
          <nav aria-label="Settings sections">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`settings-nav-item ${activeTab === id ? 'active' : ''}`}
                onClick={() => setActiveTab(id as any)}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <main className="settings-content">
          {/* General Settings */}
          {activeTab === 'general' && (
            <div className="settings-section">
              <h2>General Information</h2>
              <div className="settings-grid">
                <div className="form-group full-width">
                  <label>Store Name *</label>
                  <input 
                    type="text" 
                    value={settings.store_name} 
                    onChange={(e) => handleChange('store_name', e.target.value)} 
                    required
                  />
                </div>
                <div className="form-group full-width">
                  <label>Tagline</label>
                  <input 
                    type="text" 
                    value={settings.tagline} 
                    onChange={(e) => handleChange('tagline', e.target.value)} 
                    placeholder="A short description of your store"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Hero Title</label>
                  <input 
                    type="text" 
                    value={settings.hero_title} 
                    onChange={(e) => handleChange('hero_title', e.target.value)} 
                    placeholder="Main headline on homepage"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Hero Subtitle</label>
                  <input 
                    type="text" 
                    value={settings.hero_subtitle} 
                    onChange={(e) => handleChange('hero_subtitle', e.target.value)} 
                    placeholder="Supporting text under the hero title"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Logo URL</label>
                  <input 
                    type="url" 
                    value={settings.logo_url} 
                    onChange={(e) => handleChange('logo_url', e.target.value)} 
                    placeholder="https://example.com/logo.png"
                  />
                </div>
                <div className="form-group">
                  <label>Theme Color</label>
                  <div className="color-picker">
                    <input 
                      type="color" 
                      value={settings.theme_color} 
                      onChange={(e) => handleChange('theme_color', e.target.value)} 
                    />
                    <input 
                      type="text" 
                      value={settings.theme_color} 
                      onChange={(e) => handleChange('theme_color', e.target.value)} 
                      className="color-hex"
                    />
                  </div>
                </div>
                <div className="form-group full-width">
                  <label>Announcement Bar</label>
                  <input 
                    type="text" 
                    value={settings.announcement} 
                    onChange={(e) => handleChange('announcement', e.target.value)} 
                    placeholder="Special offer or announcement shown at top of store"
                  />
                </div>
                <div className="form-group">
                  <label>Timezone</label>
                  <select value={settings.timezone} onChange={(e) => handleChange('timezone', e.target.value)}>
                    {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Currency</label>
                  <select value={settings.currency} onChange={(e) => handleChange('currency', e.target.value)}>
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Business Website Settings */}
          {activeTab === 'business' && (
            <div className="settings-section">
              <h2>Business Website</h2>
              <p className="text-muted">Every plan includes a professional business website. Customize it here.</p>
              <div className="settings-grid">
                <div className="form-group full-width">
                  <label>Headline</label>
                  <input 
                    type="text" 
                    value={settings.business_headline} 
                    onChange={(e) => handleChange('business_headline', e.target.value)} 
                  />
                </div>
                <div className="form-group full-width">
                  <label>Tagline</label>
                  <input 
                    type="text" 
                    value={settings.business_tagline} 
                    onChange={(e) => handleChange('business_tagline', e.target.value)} 
                  />
                </div>
                <div className="form-group full-width">
                  <label>About Us</label>
                  <textarea 
                    value={settings.about} 
                    onChange={(e) => handleChange('about', e.target.value)} 
                    rows={4}
                  />
                </div>
                <div className="form-group full-width">
                  <label>Services</label>
                  <textarea 
                    value={settings.services} 
                    onChange={(e) => handleChange('services', e.target.value)} 
                    rows={4}
                  />
                </div>
                <div className="form-group">
                  <label>CTA Label</label>
                  <input 
                    type="text" 
                    value={settings.cta_label} 
                    onChange={(e) => handleChange('cta_label', e.target.value)} 
                  />
                </div>
                <div className="form-group">
                  <label>CTA URL</label>
                  <input 
                    type="url" 
                    value={settings.cta_url} 
                    onChange={(e) => handleChange('cta_url', e.target.value)} 
                  />
                </div>
              </div>
            </div>
          )}

          {/* Contact Info */}
          {activeTab === 'contact' && (
            <div className="settings-section">
              <h2>Contact Information</h2>
              <div className="settings-grid">
                <div className="form-group full-width">
                  <label>Contact Email</label>
                  <input 
                    type="email" 
                    value={settings.contact_email} 
                    onChange={(e) => handleChange('contact_email', e.target.value)} 
                  />
                </div>
                <div className="form-group full-width">
                  <label>Contact Phone</label>
                  <input 
                    type="tel" 
                    value={settings.contact_phone} 
                    onChange={(e) => handleChange('contact_phone', e.target.value)} 
                  />
                </div>
                <div className="form-group full-width">
                  <label>Address</label>
                  <textarea 
                    value={settings.contact_address} 
                    onChange={(e) => handleChange('contact_address', e.target.value)} 
                    rows={3}
                  />
                </div>
                <div className="form-group full-width">
                  <label>Business Hours</label>
                  <input 
                    type="text" 
                    value={settings.contact_hours} 
                    onChange={(e) => handleChange('contact_hours', e.target.value)} 
                    placeholder="Mon-Fri 9AM-6PM, Sat 10AM-4PM"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Instagram URL</label>
                  <input 
                    type="url" 
                    value={settings.instagram_url} 
                    onChange={(e) => handleChange('instagram_url', e.target.value)} 
                    placeholder="https://instagram.com/yourstore"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Facebook URL</label>
                  <input 
                    type="url" 
                    value={settings.facebook_url} 
                    onChange={(e) => handleChange('facebook_url', e.target.value)} 
                    placeholder="https://facebook.com/yourstore"
                  />
                </div>
                <div className="form-group full-width">
                  <label>WhatsApp Number</label>
                  <input 
                    type="tel" 
                    value={settings.whatsapp_number} 
                    onChange={(e) => handleChange('whatsapp_number', e.target.value)} 
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>
            </div>
          )}

          {/* SEO Settings */}
          {activeTab === 'seo' && (
            <div className="settings-section">
              <h2>SEO Settings</h2>
              <div className="settings-grid">
                <div className="form-group full-width">
                  <label>SEO Title</label>
                  <input 
                    type="text" 
                    value={settings.seo_title} 
                    onChange={(e) => handleChange('seo_title', e.target.value)} 
                    placeholder="Default page title for search engines"
                  />
                </div>
                <div className="form-group full-width">
                  <label>SEO Description</label>
                  <textarea 
                    value={settings.seo_description} 
                    onChange={(e) => handleChange('seo_description', e.target.value)} 
                    rows={3}
                    placeholder="Default meta description for search engines"
                  />
                </div>
              </div>
              <div className="settings-divider" />
              <h3>Structured Data</h3>
              <p className="text-muted">JSON-LD structured data is automatically generated from your store information.</p>
            </div>
          )}

          {/* Maintenance Mode */}
          {activeTab === 'maintenance' && (
            <div className="settings-section">
              <h2>Maintenance Mode</h2>
              <div className="settings-grid">
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input 
                      type="checkbox" 
                      checked={settings.maintenance_mode} 
                      onChange={(e) => handleChange('maintenance_mode', e.target.checked)} 
                    />
                    <span>Enable Maintenance Mode</span>
                  </label>
                </div>
              </div>
              <div className="form-group full-width">
                <label>Maintenance Message</label>
                <textarea 
                  value={settings.maintenance_message} 
                  onChange={(e) => handleChange('maintenance_message', e.target.value)} 
                  rows={3}
                  placeholder="We're currently performing scheduled maintenance. Please check back soon."
                />
              </div>
              <p className="text-muted">When enabled, visitors will see the maintenance message instead of your store. Admins can still access the dashboard.</p>
            </div>
          )}

          {/* Integrations */}
          {activeTab === 'integrations' && (
            <div className="settings-section">
              <h2>Integrations</h2>
              <p className="text-muted">Configure third-party integrations for your store.</p>
              
              <div className="integration-cards">
                <div className="integration-card">
                  <div className="integration-header">
                    <div className="integration-icon"><CreditCard size={24} /></div>
                    <div>
                      <h3>Payment Gateways</h3>
                      <p>Configure Razorpay, Stripe, and other payment providers</p>
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={() => setIntegrationModal('payments')}>
                    {settings.integration_payment_notes ? 'Edit' : 'Configure'}
                  </button>
                </div>
                
                <div className="integration-card">
                  <div className="integration-header">
                    <div className="integration-icon"><Mail size={24} /></div>
                    <div>
                      <h3>Email Service</h3>
                      <p>SMTP configuration for transactional emails</p>
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={() => setIntegrationModal('email')}>
                    {settings.integration_email_from ? 'Edit' : 'Configure'}
                  </button>
                </div>
                
                <div className="integration-card">
                  <div className="integration-header">
                    <div className="integration-icon"><Truck size={24} /></div>
                    <div>
                      <h3>Shipping Providers</h3>
                      <p>Connect with shipping carriers for real-time rates</p>
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={() => setIntegrationModal('shipping')}>
                    {settings.integration_shipping_origin ? 'Edit' : 'Configure'}
                  </button>
                </div>
                
                <div className="integration-card">
                  <div className="integration-header">
                    <div className="integration-icon"><Database size={24} /></div>
                    <div>
                      <h3>Analytics</h3>
                      <p>Google Analytics, Facebook Pixel, and more</p>
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={() => setIntegrationModal('analytics')}>
                    {settings.integration_analytics_id ? 'Edit' : 'Configure'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {integrationModal && (
        <div className="modal-overlay" onClick={() => setIntegrationModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                {integrationModal === 'payments' ? 'Payment Gateways' :
                 integrationModal === 'email' ? 'Email Service' :
                 integrationModal === 'shipping' ? 'Shipping Providers' : 'Analytics'}
              </h2>
              <button type="button" className="modal-close" onClick={() => setIntegrationModal(null)}>×</button>
            </div>
            <div className="modal-form">
              {integrationModal === 'payments' && (
                <div className="form-group full-width">
                  <label>Payment gateway notes / merchant ID</label>
                  <textarea
                    rows={3}
                    value={settings.integration_payment_notes}
                    onChange={(e) => handleChange('integration_payment_notes', e.target.value)}
                    placeholder="e.g. Razorpay merchant account, UPI enabled"
                  />
                  <p className="form-hint">API keys are managed securely by the platform owner in Super Admin → Platform Settings.</p>
                </div>
              )}
              {integrationModal === 'email' && (
                <div className="form-group full-width">
                  <label>Sender email address</label>
                  <input
                    type="email"
                    value={settings.integration_email_from}
                    onChange={(e) => handleChange('integration_email_from', e.target.value)}
                    placeholder="orders@yourstore.com"
                  />
                  <p className="form-hint">Used as the From address for order and customer emails.</p>
                </div>
              )}
              {integrationModal === 'shipping' && (
                <div className="form-group full-width">
                  <label>Shipping origin / carrier account</label>
                  <input
                    type="text"
                    value={settings.integration_shipping_origin}
                    onChange={(e) => handleChange('integration_shipping_origin', e.target.value)}
                    placeholder="Warehouse city, carrier account ID"
                  />
                  <p className="form-hint">Shown on shipping labels and used to estimate delivery times.</p>
                </div>
              )}
              {integrationModal === 'analytics' && (
                <div className="form-group full-width">
                  <label>Analytics / Pixel ID</label>
                  <input
                    type="text"
                    value={settings.integration_analytics_id}
                    onChange={(e) => handleChange('integration_analytics_id', e.target.value)}
                    placeholder="G-XXXXXXX or FB pixel ID"
                  />
                  <p className="form-hint">Injected on your storefront to track visits and conversions.</p>
                </div>
              )}
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setIntegrationModal(null)}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={saving}
                  onClick={async () => { if (await handleSave()) setIntegrationModal(null); }}
                >
                  <Save size={16} /> {saving ? 'Saving...' : 'Save Integration'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}