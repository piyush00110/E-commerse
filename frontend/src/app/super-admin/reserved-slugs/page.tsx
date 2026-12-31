'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, ConfirmModal } from '@/components/platform/ui';
import { 
  Plus, Edit, Trash2, Search, Filter, MoreVertical,
  Shield, Globe, Lock, Unlock, User, Users,
  ChevronDown, ChevronUp, Download, Upload
} from 'lucide-react';

interface ReservedSlug {
  id: string;
  slug: string;
  category: string;
  description: string | null;
  is_system: boolean;
  created_at: string;
}

const DEFAULT_RESERVED = [
  'admin', 'api', 'www', 'app', 'mail', 'login', 'register', 'signup', 'dashboard',
  'support', 'help', 'billing', 'checkout', 'cart', 'orders', 'products', 'seller',
  'manage', 'shipping', 'delivery', 'static', 'assets', 'public', 'cdn', 'auth',
  'oauth', 'webhook', 'webhooks', 'superadmin', 'super-admin', 'root', 'system',
  'platform', 'shop', 'store', 'test', 'demo', 'settings', 'account', 'pricing',
];

export default function SuperAdminReservedSlugs() {
  const { showToast } = useToast();
  const [slugs, setSlugs] = useState<ReservedSlug[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'system' | 'custom'>('all');
  const [modalState, setModalState] = useState<{
    type: 'create' | 'edit' | 'delete' | 'import' | null;
    slug: ReservedSlug | null;
  }>({ type: null, slug: null });
  const [formData, setFormData] = useState({ slug: '', category: 'custom', description: '' });
  const [importText, setImportText] = useState('');

  useEffect(() => {
    fetchSlugs();
  }, []);

  const fetchSlugs = async () => {
    setLoading(true);
    try {
      const result = await platformJson<any>('/api/platform/admin?q=reserved-slugs');
      setSlugs(result.slugs || []);
    } catch (e: any) {
      // Fallback to default reserved slugs
      setSlugs(DEFAULT_RESERVED.map((slug, i) => ({
        id: `default-${i}`,
        slug,
        category: 'system',
        description: 'System reserved slug',
        is_system: true,
        created_at: new Date().toISOString(),
      })));
    } finally {
      setLoading(false);
    }
  };

  const handleAction = (type: 'create' | 'edit' | 'delete' | 'import', slug?: ReservedSlug) => {
    if (type === 'create') {
      setFormData({ slug: '', category: 'custom', description: '' });
      setModalState({ type: 'create', slug: null });
    } else if (type === 'edit' && slug) {
      setFormData({ slug: slug.slug, category: slug.category, description: slug.description || '' });
      setModalState({ type: 'edit', slug });
    } else if (type === 'delete' && slug) {
      setModalState({ type: 'delete', slug });
    } else if (type === 'import') {
      setImportText('');
      setModalState({ type: 'import', slug: null });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { type, slug } = modalState;

    try {
      if (type === 'create') {
        await platformFetch('/api/platform/admin?q=reserved-slugs', {
          method: 'POST',
          body: JSON.stringify(formData),
        });
        showToast('Slug reserved', 'success');
      } else if (type === 'edit' && slug) {
        await platformFetch(`/api/platform/admin?q=reserved-slugs&id=${slug.id}`, {
          method: 'PATCH',
          body: JSON.stringify(formData),
        });
        showToast('Slug updated', 'success');
      } else if (type === 'delete' && slug) {
        await platformFetch(`/api/platform/admin?q=reserved-slugs&id=${slug.id}`, {
          method: 'DELETE',
        });
        showToast('Slug unreserved', 'success');
      } else if (type === 'import') {
        const lines = importText.split('\n').map(l => l.trim()).filter(Boolean);
        for (const line of lines) {
          const [slugValue, ...rest] = line.split(',');
          const category = rest[0]?.trim() || 'custom';
          const description = rest[1]?.trim() || '';
          await platformFetch('/api/platform/admin?q=reserved-slugs', {
            method: 'POST',
            body: JSON.stringify({ slug: slugValue.trim(), category, description }),
          });
        }
        showToast(`${lines.length} slugs imported`, 'success');
      }
      fetchSlugs();
      setModalState({ type: null, slug: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const filteredSlugs = slugs.filter(s => {
    const matchesSearch = s.slug.toLowerCase().includes(search.toLowerCase()) ||
      s.description?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || 
      (categoryFilter === 'system' && s.is_system) ||
      (categoryFilter === 'custom' && !s.is_system);
    return matchesSearch && matchesCategory;
  });

  const systemSlugs = filteredSlugs.filter(s => s.is_system);
  const customSlugs = filteredSlugs.filter(s => !s.is_system);

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="super-admin-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Reserved Slugs</h1>
          <p>Manage reserved subdomain slugs that cannot be claimed by stores</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={() => handleAction('import')}>
            <Upload size={18} /> Import
          </button>
          <button className="btn btn-secondary" onClick={() => {
            const blob = new Blob([slugs.map(s => `${s.slug},${s.category},${s.description || ''}`).join('\n')], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'reserved-slugs.csv';
            a.click();
          }}>
            <Download size={18} /> Export
          </button>
          <button className="btn btn-primary" onClick={() => handleAction('create')}>
            <Plus size={18} /> Reserve Slug
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search slugs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target as any)} className="filter-select">
            <option value="all">All</option>
            <option value="system">System Reserved</option>
            <option value="custom">Custom Reserved</option>
          </select>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-row">
        <div className="stat-mini">
          <span className="stat-value">{slugs.filter(s => s.is_system).length}</span>
          <span className="stat-label">System Reserved</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{slugs.filter(s => !s.is_system).length}</span>
          <span className="stat-label">Custom Reserved</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{slugs.length}</span>
          <span className="stat-label">Total Reserved</span>
        </div>
      </div>

      {/* System Reserved Slugs */}
      <div className="section-card">
        <div className="section-header">
          <h3><Shield size={20} /> System Reserved Slugs</h3>
          <span className="section-count">{systemSlugs.length} slugs</span>
        </div>
        <div className="slugs-grid">
          {systemSlugs.map((slug) => (
            <div key={slug.id} className="slug-card system">
              <code className="slug-code">{slug.slug}</code>
              <span className="slug-category system">System</span>
              {slug.description && <span className="slug-description">{slug.description}</span>}
              <div className="slug-actions">
                <button className="action-btn" disabled title="System slugs cannot be edited">
                  <Edit size={14} />
                </button>
                <button className="action-btn" disabled title="System slugs cannot be deleted">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Reserved Slugs */}
      <div className="section-card">
        <div className="section-header">
          <h3><Lock size={20} /> Custom Reserved Slugs</h3>
          <span className="section-count">{customSlugs.length} slugs</span>
        </div>
        {customSlugs.length === 0 ? (
          <div className="empty-state">
            <Lock size={48} />
            <h3>No custom reserved slugs</h3>
            <p>Add custom slugs to prevent stores from claiming them</p>
            <button className="btn btn-primary" onClick={() => handleAction('create')}>
              <Plus size={18} /> Reserve Slug
            </button>
          </div>
        ) : (
          <div className="slugs-grid">
            {customSlugs.map((slug) => (
              <div key={slug.id} className="slug-card custom">
                <code className="slug-code">{slug.slug}</code>
                <span className="slug-category custom">{slug.category}</span>
                {slug.description && <span className="slug-description">{slug.description}</span>}
                <div className="slug-actions">
                  <button className="action-btn" onClick={() => handleAction('edit', slug)}>
                    <Edit size={14} />
                  </button>
                  <button className="action-btn danger" onClick={() => handleAction('delete', slug)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      <div className="modal-overlay" style={{ display: modalState.type ? 'flex' : 'none' }}>
        <div className="modal-content">
          <div className="modal-header">
            <h2>
              {modalState.type === 'create' ? 'Reserve Slug' :
               modalState.type === 'edit' ? 'Edit Reserved Slug' :
               modalState.type === 'delete' ? 'Delete Reserved Slug' :
               'Import Reserved Slugs'}
            </h2>
            <button className="modal-close" onClick={() => setModalState({ type: null, slug: null })}>×</button>
          </div>
          {modalState.type === 'import' ? (
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group full-width">
                <label>CSV Import (one per line: slug,category,description)</label>
                <textarea 
                  value={importText} 
                  onChange={(e) => setImportText(e.target.value)} 
                  rows={8}
                  placeholder="blog,custom,Blog subdomain&#10;docs,custom,Documentation&#10;api,system,API endpoints"
                />
                <p className="form-hint">Format: slug,category,description (category and description optional)</p>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, slug: null })}>Cancel</button>
                <button type="submit" className="btn btn-primary">Import</button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label>Slug *</label>
                <input 
                  type="text" 
                  value={formData.slug} 
                  onChange={(e) => setFormData(prev => ({ ...prev, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))} 
                  required
                  disabled={modalState.type === 'edit' && modalState.slug?.is_system}
                  placeholder="e.g., blog, docs, api-v2"
                />
              </div>
              <div className="form-group">
                <label>Category</label>
                <select value={formData.category} onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}>
                  <option value="custom">Custom</option>
                  <option value="marketing">Marketing</option>
                  <option value="support">Support</option>
                  <option value="developer">Developer</option>
                  <option value="legal">Legal</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="form-group full-width">
                <label>Description</label>
                <textarea 
                  value={formData.description} 
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))} 
                  rows={3}
                  placeholder="Why is this slug reserved?"
                />
              </div>
              {modalState.type === 'delete' && (
                <div className="modal-confirm">
                  <p>Are you sure you want to unreserve <strong>{modalState.slug?.slug}</strong>?</p>
                  <p className="text-muted">This will allow stores to claim this subdomain.</p>
                </div>
              )}
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, slug: null })}>Cancel</button>
                <button type="submit" className={`btn ${modalState.type === 'delete' ? 'btn-danger' : 'btn-primary'}`}>
                  {modalState.type === 'delete' ? 'Unreserve' : modalState.type === 'create' ? 'Reserve' : 'Update'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}