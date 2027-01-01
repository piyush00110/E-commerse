'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { formatMoney, rootHost } from '@/lib/platform/constants';
import { 
  Search, Filter, MoreVertical, Edit, Trash2, Globe, 
  Shield, Ban, Eye, Link as LinkIcon, ExternalLink, 
  CheckCircle, XCircle, Lock, Unlock
} from 'lucide-react';
import { motion } from 'framer-motion';

interface Store {
  id: string;
  subdomain_slug: string;
  custom_domain: string | null;
  verification_status: string;
  ssl_status: string;
  is_primary: boolean;
  settings_json: Record<string, any>;
  user: {
    id: string;
    name: string;
    email: string;
  };
  created_at: string;
}

export default function SuperAdminStores() {
  const { showToast } = useToast();
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'pending' | 'failed'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [modalState, setModalState] = useState<{
    type: 'approve' | 'revoke' | 'suspend' | 'activate' | 'impersonate' | 'delete' | null;
    store: Store | null;
  }>({ type: null, store: null });

  useEffect(() => {
    fetchStores();
  }, [search, statusFilter, currentPage]);

  const fetchStores = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: 'domains',
        search,
        status: statusFilter,
        page: currentPage.toString(),
      });
      const result = await platformJson<any>(`/api/platform/admin?${params}`);
      setStores(result.domains || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (type: 'approve' | 'revoke' | 'suspend' | 'activate' | 'impersonate' | 'delete', store: Store) => {
    if (type === 'impersonate') {
      try {
        const res = await platformFetch('/api/platform/admin/impersonate', {
          method: 'POST',
          body: JSON.stringify({ user_id: store.user.id }),
        });
        const data = await res.json();
        if (data.redirect_url) {
          window.location.href = data.redirect_url;
        }
      } catch (e) {
        showToast('Impersonation failed', 'error');
      }
      return;
    }
    setModalState({ type, store });
  };

  const confirmAction = async () => {
    const { type, store } = modalState;
    if (!store) return;

    try {
      let action = type;
      if (type === 'suspend') action = 'revoke';
      if (type === 'activate') action = 'approve';
      
      await platformFetch('/api/platform/admin?q=domains', {
        method: 'PATCH',
        body: JSON.stringify({ id: store.id, action }),
      });
      showToast(`Store ${type}d`, 'success');
      fetchStores();
      setModalState({ type: null, store: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="super-admin-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Store Management</h1>
          <p>Manage subdomains, custom domains, and store status</p>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="stats-row">
        <div className="stat-mini">
          <span className="stat-value">{stores.filter(s => s.verification_status === 'verified').length}</span>
          <span className="stat-label">Verified Domains</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{stores.filter(s => s.verification_status === 'pending').length}</span>
          <span className="stat-label">Pending Verification</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{stores.filter(s => s.custom_domain).length}</span>
          <span className="stat-label">Custom Domains</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{stores.length}</span>
          <span className="stat-label">Total Stores</span>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search stores by subdomain, domain, or owner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target as any)} className="filter-select">
            <option value="all">All Status</option>
            <option value="verified">Verified</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {/* Stores Table */}
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Store</th>
              <th>Owner</th>
              <th>Subdomain</th>
              <th>Custom Domain</th>
              <th>Verification</th>
              <th>SSL Status</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {stores.map((store) => (
              <tr key={store.id}>
                <td>
                  <div className="store-cell">
                    <div className="store-avatar" style={{ backgroundColor: store.settings_json?.theme_color || '#3b82f6' }}>
                      {store.settings_json?.store_name?.charAt(0).toUpperCase() || store.subdomain_slug?.charAt(0).toUpperCase() || 'S'}
                    </div>
                    <div className="store-info">
                      <span className="store-name">{store.settings_json?.store_name || store.subdomain_slug}</span>
                      <span className="store-tagline">{store.settings_json?.tagline || 'No tagline'}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <div className="owner-info">
                    <span className="owner-name">{store.user.name}</span>
                    <span className="owner-email">{store.user.email}</span>
                  </div>
                </td>
                <td>
                  <code>{store.subdomain_slug}.{rootHost()}</code>
                </td>
                <td>
                  {store.custom_domain ? (
                    <div className="domain-info">
                      <span className="domain-name">{store.custom_domain}</span>
                      {store.is_primary && <span className="primary-badge">Primary</span>}
                    </div>
                  ) : (
                    <span className="text-muted">Not configured</span>
                  )}
                </td>
                <td>
                  <StatusBadge status={store.verification_status} />
                </td>
                <td>
                  <StatusBadge status={store.ssl_status} />
                </td>
                <td>{new Date(store.created_at).toLocaleDateString()}</td>
                <td>
                  <div className="action-menu">
                    <button className="action-trigger" aria-label="More actions">
                      <MoreVertical size={18} />
                    </button>
                    <div className="action-dropdown">
                      <button onClick={() => handleAction('impersonate', store)} className="dropdown-item">
                        <Eye size={14} /> Impersonate Store
                      </button>
                      <button onClick={() => window.open(`${window.location.protocol}//${store.subdomain_slug}.${rootHost()}`, '_blank')} className="dropdown-item">
                        <ExternalLink size={14} /> View Storefront
                      </button>
                      {store.custom_domain && (
                        <button onClick={() => window.open(`https://${store.custom_domain}`, '_blank')} className="dropdown-item">
                          <Globe size={14} /> View Custom Domain
                        </button>
                      )}
                      <hr className="dropdown-divider" />
                      {store.verification_status !== 'verified' && (
                        <button onClick={() => handleAction('approve', store)} className="dropdown-item">
                          <CheckCircle size={14} /> Approve Domain
                        </button>
                      )}
                      {store.verification_status === 'verified' && (
                        <button onClick={() => handleAction('revoke', store)} className="dropdown-item warning">
                          <XCircle size={14} /> Revoke Verification
                        </button>
                      )}
                      <hr className="dropdown-divider" />
                      <button onClick={() => handleAction('suspend', store)} className="dropdown-item warning">
                        <Ban size={14} /> Suspend Store
                      </button>
                      <button onClick={() => handleAction('activate', store)} className="dropdown-item">
                        <Shield size={14} /> Activate Store
                      </button>
                      <hr className="dropdown-divider" />
                      <button onClick={() => handleAction('delete', store)} className="dropdown-item danger">
                        <Trash2 size={14} /> Delete Store
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {stores.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center">No stores found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modals */}
      <ConfirmModal
        open={modalState.type !== null}
        title={
          modalState.type === 'approve' ? 'Approve Domain' :
          modalState.type === 'revoke' ? 'Revoke Verification' :
          modalState.type === 'suspend' ? 'Suspend Store' :
          modalState.type === 'activate' ? 'Activate Store' :
          'Delete Store'
        }
        body={
          <p>Are you sure you want to {modalState.type?.toLowerCase()} <strong>{modalState.store?.settings_json?.store_name || modalState.store?.subdomain_slug}</strong>? This will affect the store&apos;s accessibility.</p>
        }
        confirmLabel={
          modalState.type === 'approve' ? 'Approve' :
          modalState.type === 'revoke' ? 'Revoke' :
          modalState.type === 'suspend' ? 'Suspend' :
          modalState.type === 'activate' ? 'Activate' :
          'Delete'
        }
        danger={['delete', 'revoke', 'suspend'].includes(modalState.type || '')}
        onCancel={() => setModalState({ type: null, store: null })}
        onConfirm={confirmAction}
      />
    </div>
  );
}