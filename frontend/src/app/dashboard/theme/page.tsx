'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { 
  Save, Edit, Palette, Image, Eye, Copy, 
  ChevronDown, ChevronUp, Sun, Moon,
  Layout, Type, SlidersHorizontal, Brush,
  RotateCcw, Download, Upload
} from 'lucide-react';
import { motion } from 'framer-motion';

interface ThemeSettings {
  store_name: string;
  tagline: string;
  hero_title: string;
  hero_subtitle: string;
  logo_url: string;
  theme_color: string;
  announcement: string;
  seo_title: string;
  seo_description: string;
  // Advanced theme
  font_heading: string;
  font_body: string;
  border_radius: string;
  button_style: string;
  dark_mode: boolean;
  custom_css: string;
}

const FONTS = [
  { value: 'system', label: 'System Default' },
  { value: 'inter', label: 'Inter' },
  { value: 'poppins', label: 'Poppins' },
  { value: 'montserrat', label: 'Montserrat' },
  { value: 'roboto', label: 'Roboto' },
  { value: 'open-sans', label: 'Open Sans' },
  { value: 'lora', label: 'Lora (Serif)' },
  { value: 'playfair', label: 'Playfair Display (Serif)' },
];

const BORDER_RADIUS_OPTIONS = [
  { value: '0', label: 'None (Sharp)' },
  { value: '4px', label: 'Small' },
  { value: '8px', label: 'Medium (Default)' },
  { value: '12px', label: 'Large' },
  { value: '16px', label: 'Extra Large' },
  { value: '9999px', label: 'Full (Pill)' },
];

const BUTTON_STYLES = [
  { value: 'filled', label: 'Filled' },
  { value: 'outlined', label: 'Outlined' },
  { value: 'ghost', label: 'Ghost' },
];

export default function DashboardTheme() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<ThemeSettings>({
    store_name: '',
    tagline: '',
    hero_title: '',
    hero_subtitle: '',
    logo_url: '',
    theme_color: '#141414',
    announcement: '',
    seo_title: '',
    seo_description: '',
    font_heading: 'inter',
    font_body: 'system',
    border_radius: '8px',
    button_style: 'filled',
    dark_mode: false,
    custom_css: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activeTab, setActiveTab] = useState<'branding' | 'typography' | 'layout' | 'colors' | 'advanced'>('branding');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [exportOpen, setExportOpen] = useState(false);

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
    // Update CSS variables for live preview
    if (key === 'theme_color') {
      document.documentElement.style.setProperty('--tenant-accent', value);
      const r = parseInt(value.slice(1, 3), 16);
      const g = parseInt(value.slice(3, 5), 16);
      const b = parseInt(value.slice(5, 7), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      document.documentElement.style.setProperty('--tenant-accent-ink', lum > 0.62 ? '#141414' : '#ffffff');
    } else if (key === 'font_heading' || key === 'font_body') {
      document.documentElement.style.setProperty(`--font-${key === 'font_heading' ? 'heading' : 'body'}`, 
        value === 'system' ? 'inherit' : `'${value}', sans-serif`);
    } else if (key === 'border_radius') {
      document.documentElement.style.setProperty('--border-radius', value);
    }
  };

  const handleSave = async () => {
    if (!settings.store_name.trim()) {
      showToast('Store name is required', 'error');
      return;
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(settings.theme_color)) {
      showToast('Primary color must be a 6-digit hex value like #141414', 'error');
      return;
    }
    setSaving(true);
    try {
      await platformJson('/api/platform/domains', {
        method: 'POST',
        body: JSON.stringify({ action: 'theme', settings }),
      });
      showToast('Theme saved', 'success');
      setDirty(false);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const resetToDefaults = () => {
    setSettings({
      store_name: '',
      tagline: '',
      hero_title: '',
      hero_subtitle: '',
      logo_url: '',
      theme_color: '#141414',
      announcement: '',
      seo_title: '',
      seo_description: '',
      font_heading: 'inter',
      font_body: 'system',
      border_radius: '8px',
      button_style: 'filled',
      dark_mode: false,
      custom_css: '',
    });
    setDirty(true);
  };

  const downloadFile = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportTheme = () => {
    setExportOpen(false);
    downloadFile(JSON.stringify(settings, null, 2), `theme-${settings.store_name || 'store'}.json`, 'application/json');
    showToast('Theme exported as JSON', 'success');
  };

  const exportCSS = () => {
    setExportOpen(false);
    const css = `/* ${settings.store_name || 'Store'} theme tokens */
:root {
  --tenant-accent: ${settings.theme_color};
  --font-heading: ${settings.font_heading === 'system' ? 'inherit' : `'${settings.font_heading}', sans-serif`};
  --font-body: ${settings.font_body === 'system' ? 'inherit' : `'${settings.font_body}', sans-serif`};
  --border-radius: ${settings.border_radius};
}
${settings.custom_css || ''}`;
    downloadFile(css, `theme-${settings.store_name || 'store'}.css`, 'text/css');
    showToast('Theme exported as CSS', 'success');
  };

  const tabs = [
    { id: 'branding', label: 'Branding', icon: Image },
    { id: 'typography', label: 'Typography', icon: Type },
    { id: 'layout', label: 'Layout', icon: Layout },
    { id: 'colors', label: 'Colors', icon: Palette },
    { id: 'advanced', label: 'Advanced', icon: SlidersHorizontal },
  ];

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Theme Editor</h1>
          <p>Customize your store&apos;s appearance with live preview</p>
        </div>
        <div className="header-actions">
          <div className="preview-mode-toggle">
            <button type="button" className={previewMode === 'desktop' ? 'active' : ''} onClick={() => setPreviewMode('desktop')} title="Desktop"><Layout size={16} /></button>
            <button type="button" className={previewMode === 'tablet' ? 'active' : ''} onClick={() => setPreviewMode('tablet')} title="Tablet"><Layout size={16} /></button>
            <button type="button" className={previewMode === 'mobile' ? 'active' : ''} onClick={() => setPreviewMode('mobile')} title="Mobile"><Layout size={16} /></button>
          </div>
          {dirty && (
            <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
              <Save size={18} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          )}
          <div className="dropdown">
            <button type="button" className="btn btn-secondary" onClick={() => setExportOpen(v => !v)} aria-expanded={exportOpen}>
              <Download size={18} /> Export
            </button>
            {exportOpen && (
              <div className="dropdown-menu">
                <button type="button" onClick={exportTheme}>Export as JSON</button>
                <button type="button" onClick={exportCSS}>Export as CSS</button>
              </div>
            )}
          </div>
          <button type="button" className="btn btn-secondary" onClick={resetToDefaults}>
            <RotateCcw size={18} /> Reset
          </button>
        </div>
      </div>

      <div className="theme-layout">
        {/* Sidebar Navigation */}
        <aside className="theme-sidebar">
          <nav aria-label="Theme sections">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`theme-nav-item ${activeTab === id ? 'active' : ''}`}
                onClick={() => setActiveTab(id as any)}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="theme-main">
          {/* Live Preview */}
          <div className="preview-panel">
            <div className="preview-header">
              <h3>Live Preview</h3>
              <div className="preview-mode-badge">{previewMode}</div>
            </div>
            <div className={`preview-frame ${previewMode}`}>
              <ThemePreview settings={settings} />
            </div>
          </div>

          {/* Settings Panel */}
          <div className="settings-panel">
            {/* Branding */}
            {activeTab === 'branding' && (
              <div className="settings-section">
                <h2>Brand Identity</h2>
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
                    />
                  </div>
                  <div className="form-group full-width">
                    <label>Hero Title</label>
                    <input 
                      type="text" 
                      value={settings.hero_title} 
                      onChange={(e) => handleChange('hero_title', e.target.value)} 
                    />
                  </div>
                  <div className="form-group full-width">
                    <label>Hero Subtitle</label>
                    <input 
                      type="text" 
                      value={settings.hero_subtitle} 
                      onChange={(e) => handleChange('hero_subtitle', e.target.value)} 
                    />
                  </div>
                  <div className="form-group full-width">
                    <label>Logo URL</label>
                    <div className="input-with-preview">
                      <input 
                        type="url" 
                        value={settings.logo_url} 
                        onChange={(e) => handleChange('logo_url', e.target.value)} 
                        placeholder="https://example.com/logo.png"
                      />
                      {settings.logo_url && (
                        <img src={settings.logo_url} alt="Logo preview" className="logo-preview" />
                      )}
                    </div>
                  </div>
                  <div className="form-group full-width">
                    <label>Announcement Bar</label>
                    <input 
                      type="text" 
                      value={settings.announcement} 
                      onChange={(e) => handleChange('announcement', e.target.value)} 
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Typography */}
            {activeTab === 'typography' && (
              <div className="settings-section">
                <h2>Typography</h2>
                <div className="settings-grid">
                  <div className="form-group">
                    <label>Heading Font</label>
                    <select value={settings.font_heading} onChange={(e) => handleChange('font_heading', e.target.value)}>
                      {FONTS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Body Font</label>
                    <select value={settings.font_body} onChange={(e) => handleChange('font_body', e.target.value)}>
                      {FONTS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                  </div>
                </div>
                <div className="typography-preview">
                  <h1 style={{ fontFamily: settings.font_heading === 'system' ? 'inherit' : `'${settings.font_heading}', sans-serif` }}>Heading 1 Preview</h1>
                  <h2 style={{ fontFamily: settings.font_heading === 'system' ? 'inherit' : `'${settings.font_heading}', sans-serif` }}>Heading 2 Preview</h2>
                  <p style={{ fontFamily: settings.font_body === 'system' ? 'inherit' : `'${settings.font_body}', sans-serif` }}>
                    This is body text preview. The quick brown fox jumps over the lazy dog. 
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit.
                  </p>
                  <button className="btn btn-primary" style={{ fontFamily: settings.font_body === 'system' ? 'inherit' : `'${settings.font_body}', sans-serif` }}>
                    Button Text Preview
                  </button>
                </div>
              </div>
            )}

            {/* Layout */}
            {activeTab === 'layout' && (
              <div className="settings-section">
                <h2>Layout & Spacing</h2>
                <div className="settings-grid">
                  <div className="form-group">
                    <label>Border Radius</label>
                    <select value={settings.border_radius} onChange={(e) => handleChange('border_radius', e.target.value)}>
                      {BORDER_RADIUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Button Style</label>
                    <select value={settings.button_style} onChange={(e) => handleChange('button_style', e.target.value)}>
                      {BUTTON_STYLES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </div>
                </div>
                <div className="layout-preview">
                  <div className="preview-buttons">
                    <button className={`btn-preview ${settings.button_style}`} style={{ borderRadius: settings.border_radius }}>
                      Primary Button
                    </button>
                    <button className={`btn-preview secondary ${settings.button_style}`} style={{ borderRadius: settings.border_radius }}>
                      Secondary
                    </button>
                    <button className={`btn-preview ghost ${settings.button_style}`} style={{ borderRadius: settings.border_radius }}>
                      Ghost
                    </button>
                  </div>
                  <div className="preview-cards">
                    <div className="preview-card" style={{ borderRadius: settings.border_radius }}>
                      <div className="card-image" />
                      <div className="card-content">
                        <h4 style={{ fontFamily: settings.font_heading === 'system' ? 'inherit' : `'${settings.font_heading}', sans-serif` }}>Product Card</h4>
                        <p style={{ fontFamily: settings.font_body === 'system' ? 'inherit' : `'${settings.font_body}', sans-serif` }}>Product description goes here</p>
                        <span className="card-price" style={{ color: settings.theme_color }}>₹1,999</span>
                      </div>
                    </div>
                    <div className="preview-card" style={{ borderRadius: settings.border_radius }}>
                      <div className="card-image" />
                      <div className="card-content">
                        <h4 style={{ fontFamily: settings.font_heading === 'system' ? 'inherit' : `'${settings.font_heading}', sans-serif` }}>Another Product</h4>
                        <p style={{ fontFamily: settings.font_body === 'system' ? 'inherit' : `'${settings.font_body}', sans-serif` }}>Another description here</p>
                        <span className="card-price" style={{ color: settings.theme_color }}>₹2,999</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Colors */}
            {activeTab === 'colors' && (
              <div className="settings-section">
                <h2>Color Scheme</h2>
                <div className="settings-grid">
                  <div className="form-group">
                    <label>Primary Color</label>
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
                  <div className="form-group">
                    <label>Dark Mode</label>
                    <div className="toggle-switch">
                      <input 
                        type="checkbox" 
                        id="dark-mode" 
                        checked={settings.dark_mode} 
                        onChange={(e) => handleChange('dark_mode', e.target.checked)} 
                      />
                      <label htmlFor="dark-mode" className="toggle-label">
                        <span className="toggle-slider"></span>
                        <span>{settings.dark_mode ? 'Enabled' : 'Disabled'}</span>
                      </label>
                    </div>
                  </div>
                </div>
                <div className="color-preview">
                  <h3>Color Palette Preview</h3>
                  <div className="palette-colors">
                    <div className="palette-color primary" style={{ background: settings.theme_color }}>
                      <span>Primary</span>
                      <code>{settings.theme_color}</code>
                    </div>
                    <div className="palette-color secondary" style={{ background: adjustColor(settings.theme_color, -20) }}>
                      <span>Secondary</span>
                      <code>{adjustColor(settings.theme_color, -20)}</code>
                    </div>
                    <div className="palette-color light" style={{ background: adjustColor(settings.theme_color, 40) }}>
                      <span>Light</span>
                      <code>{adjustColor(settings.theme_color, 40)}</code>
                    </div>
                    <div className="palette-color dark" style={{ background: adjustColor(settings.theme_color, -40) }}>
                      <span>Dark</span>
                      <code>{adjustColor(settings.theme_color, -40)}</code>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Advanced */}
            {activeTab === 'advanced' && (
              <div className="settings-section">
                <h2>Advanced Customization</h2>
                <div className="form-group full-width">
                  <label>Custom CSS</label>
                  <textarea 
                    value={settings.custom_css} 
                    onChange={(e) => handleChange('custom_css', e.target.value)} 
                    rows={15}
                    placeholder="/* Add custom CSS here */&#10;.btn-primary { background: var(--tenant-accent); }&#10;@media (max-width: 768px) { .hero { padding: 2rem; } }"
                    className="code-editor"
                  />
                </div>
                <p className="form-hint">Custom CSS will be injected into your storefront. Use CSS variables like --tenant-accent, --font-heading, --font-body, --border-radius.</p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function adjustColor(hex: string, amount: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amount));
  const b = Math.max(0, Math.min(255, (num & 0x0000FF) + amount));
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function ThemePreview({ settings }: { settings: ThemeSettings }) {
  const accent = settings.theme_color;
  const accentInk = (() => {
    const r = parseInt(accent.slice(1, 3), 16);
    const g = parseInt(accent.slice(3, 5), 16);
    const b = parseInt(accent.slice(5, 7), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.62 ? '#141414' : '#ffffff';
  })();

  const style = {
    '--tenant-accent': accent,
    '--tenant-accent-ink': accentInk,
    '--font-heading': settings.font_heading === 'system' ? 'inherit' : `'${settings.font_heading}', sans-serif`,
    '--font-body': settings.font_body === 'system' ? 'inherit' : `'${settings.font_body}', sans-serif`,
    '--border-radius': settings.border_radius,
  } as React.CSSProperties;

  return (
    <div style={style} className="theme-preview-inner">
      {/* Announcement Bar */}
      {settings.announcement && (
        <div className="preview-announcement" style={{ background: accent, color: accentInk }}>
          {settings.announcement}
        </div>
      )}

      {/* Header */}
      <header className="preview-store-header">
        <div className="preview-logo">
          {settings.logo_url ? <img src={settings.logo_url} alt="" /> : <span className="logo-text">{settings.store_name || 'Your Store'}</span>}
        </div>
        <nav className="preview-nav" aria-label="Storefront preview navigation">
          <span>Shop</span>
          <span>Categories</span>
          <span>About</span>
          <span>Contact</span>
        </nav>
      </header>

      {/* Hero Section */}
      <section className="preview-hero" style={{ background: `linear-gradient(135deg, ${accent}15, ${accent}05)` }}>
        <div className="preview-hero-content">
          <h1 style={{ fontFamily: settings.font_heading === 'system' ? 'inherit' : `'${settings.font_heading}', sans-serif` }}>
            {settings.hero_title || settings.store_name || 'Welcome to Our Store'}
          </h1>
          <p style={{ fontFamily: settings.font_body === 'system' ? 'inherit' : `'${settings.font_body}', sans-serif` }}>
            {settings.hero_subtitle || settings.tagline || 'Discover amazing products at great prices'}
          </p>
          <button 
            type="button"
            className={`preview-btn ${settings.button_style}`} 
            style={{ borderRadius: settings.border_radius, background: settings.button_style === 'filled' ? accent : 'transparent', borderColor: settings.button_style !== 'ghost' ? accent : 'transparent', color: settings.button_style === 'filled' ? accentInk : accent }}
          >
            Shop Now
          </button>
        </div>
      </section>

      {/* Featured Products */}
      <section className="preview-products">
        <h2 style={{ fontFamily: settings.font_heading === 'system' ? 'inherit' : `'${settings.font_heading}', sans-serif` }}>Featured Products</h2>
        <div className="preview-product-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="preview-product-card" style={{ borderRadius: settings.border_radius }}>
              <div className="preview-product-image" style={{ background: `linear-gradient(135deg, ${accent}20, ${accent}05)` }} />
              <div className="preview-product-info">
                <h4 style={{ fontFamily: settings.font_heading === 'system' ? 'inherit' : `'${settings.font_heading}', sans-serif` }}>Product {i}</h4>
                <p style={{ fontFamily: settings.font_body === 'system' ? 'inherit' : `'${settings.font_body}', sans-serif` }}>Amazing product description</p>
                <span className="preview-price" style={{ color: accent }}>₹{1999 + i * 500}</span>
                <button 
                  type="button"
                  className={`preview-btn ${settings.button_style} small`} 
                  style={{ borderRadius: settings.border_radius, background: settings.button_style === 'filled' ? accent : 'transparent', borderColor: settings.button_style !== 'ghost' ? accent : 'transparent', color: settings.button_style === 'filled' ? accentInk : accent }}
                >
                  Add to Cart
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="preview-footer">
        <p>{settings.store_name || 'Your Store'} © {new Date().getFullYear()}</p>
        <p style={{ fontFamily: settings.font_body === 'system' ? 'inherit' : `'${settings.font_body}', sans-serif` }}>
          {settings.seo_description || 'Quality products, great prices, exceptional service.'}
        </p>
      </footer>
    </div>
  );
}