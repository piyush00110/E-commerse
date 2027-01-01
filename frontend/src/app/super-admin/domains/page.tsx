'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { rootHost } from '@/lib/platform/constants';
import {
  Search, RefreshCw, Globe, CheckCircle, XCircle, Clock,
  Trash2, ExternalLink, ShieldCheck,
} from 'lucide-react';

interface DomainRow {
  id: string;
  user_id: string;
  subdomain_slug: string;
  custom_domain: string | null;
  verification_status: string;
  ssl_status: string;
  is_primary: boolean;
  created_at: string;
  user?: { name?: string; email?: string } | null;
}

export default function SuperAdminDomains() {
  const { showToast } = useToast();
  const [domains, setDomains] = useState<DomainRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [confirm, setConfirm] = useState<{ action: string; domain: DomainRow } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ q: 'domains', search, status: statusFilter });
      const result = await platformJson<any>(`/api/platform/admin?${params}`);
      setDomains(result.domains || []);
    } catch (e: any) {
      showToast(e.message || 'Failed to load domains', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => { load(); }, [load]);

  const act = async (domain: DomainRow, action: string) => {
    try {
      await platformFetch('/api/platform/admin?q=domains', {
        method: 'PATCH',
        body: JSON.stringify({ id: domain.id, action }),
      });
      showToast(`Domain ${action === 'delete' ? 'deleted' : action + 'd'}`, 'success');
      setConfirm(null);
      load();
    } catch (e: any) {
      showToast(e.message || 'Action failed', 'error');
    }
  };

  return (
    <div className="super-admin-page">
      <div className="page-header">
        <div>
          <h1>Domains &amp; Stores</h1>
          <p>Approve, verify, suspend or remove every tenant subdomain and custom domain</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search subdomain or custom domain..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Verification status">
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {loading ? <Skeletons rows={6} /> : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Store</th>
                <th>Custom Domain</th>
                <th>Owner</th>
                <th>Verification</th>
                <th>SSL</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {domains.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div className="domain-cell">
                      <strong><Globe size={13} /> {d.subdomain_slug}.{rootHost()}</strong>
                      <a
                        className="edit-link"
                        href={`${typeof window !== 'undefined' ? window.location.protocol : 'https:'}//${d.subdomain_slug}.${rootHost()}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink size={12} /> Open store
                      </a>
                    </div>
                  </td>
                  <td>{d.custom_domain ? <code>{d.custom_domain}</code> : <span className="text-muted">—</span>}</td>
                  <td>
                    <div>{d.user?.name || '—'}</div>
                    <small className="text-muted">{d.user?.email || d.user_id.slice(0, 8)}</small>
                  </td>
                  <td><StatusBadge status={d.verification_status} /></td>
                  <td><StatusBadge status={d.ssl_status} /></td>
                  <td>
                    <div className="action-buttons">
                      {d.verification_status !== 'verified' && (
                        <button className="btn btn-sm btn-primary" onClick={() => act(d, 'approve')} title="Approve & activate SSL">
                          <CheckCircle size={14} /> Approve
                        </button>
                      )}
                      {d.verification_status !== 'pending' && (
                        <button className="btn btn-sm btn-secondary" onClick={() => act(d, 'pending')} title="Mark pending">
                          <Clock size={14} /> Pending
                        </button>
                      )}
                      {d.verification_status !== 'failed' && (
                        <button className="btn btn-sm btn-secondary" onClick={() => act(d, 'revoke')} title="Revoke access">
                          <XCircle size={14} /> Revoke
                        </button>
                      )}
                      <button className="btn btn-sm btn-secondary" onClick={() => setConfirm({ action: 'delete', domain: d })} title="Delete domain">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {domains.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center">
                    <ShieldCheck size={28} /> No domains match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={!!confirm}
        title="Delete domain?"
        body={confirm ? `Remove ${confirm.domain.custom_domain || `${confirm.domain.subdomain_slug}.${rootHost()}`}? The storefront will stop resolving on this host.` : ''}
        confirmLabel="Delete domain"
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={() => { if (confirm) act(confirm.domain, confirm.action); }}
      />
    </div>
  );
}
