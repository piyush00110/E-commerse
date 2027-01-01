'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { 
  Plus, Search, MoreVertical, Edit, Trash2, Globe, 
  Shield, CheckCircle, XCircle, Lock, Unlock, 
  ExternalLink, Copy, ChevronLeft, ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import { rootHost } from '@/lib/platform/constants';

interface Domain {
  id: string;
  subdomain_slug: string;
  custom_domain: string | null;
  verification_status: string;
  ssl_status: string;
  is_primary: boolean;
  verification_token: string | null;
  settings_json: Record<string, any>;
  created_at: string;
}

export default function DashboardDomains() {
  const { showToast } = useToast();
  const [domains, setDomains] = useState<Domain[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalState, setModalState] = useState<{
    type: 'add-subdomain' | 'add-custom' | 'verify' | 'delete' | 'dns-info' | null;
    domain: Domain | null;
  }>({ type: null, domain: null });
  const [formData, setFormData] = useState({ subdomain: '', custom_domain: '', type: 'subdomain' });
  const [dnsRecords, setDnsRecords] = useState<Array<{type: string, name: string, value: string, status: string}>>([]);

  useEffect(() => {
    fetchDomains();
  }, []);

  const fetchDomains = async () => {
    setLoading(true);
    try {
      const response = await platformJson<any>('/api/platform/me');
      setDomains(response.domains || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const checkSlug = async (slug: string) => {
    try {
      const res = await platformFetch(`/api/platform/domains/check-slug?slug=${encodeURIComponent(slug)}`);
      return res.json();
    } catch {
      return { available: false, error: 'Check failed' };
    }
  };

  const buildDnsRecords = (domain: Domain) => [
    { type: 'CNAME', name: domain.custom_domain || '', value: `target.${rootHost()}`, status: domain.verification_status || 'pending' },
    { type: 'TXT', name: `_pf-verify.${domain.custom_domain}`, value: domain.verification_token || '', status: domain.verification_status || 'pending' },
  ];

  const handleAction = (type: 'add-subdomain' | 'add-custom' | 'verify' | 'delete' | 'dns-info', domain?: Domain) => {
    if (type === 'add-subdomain') {
      setFormData({ subdomain: '', custom_domain: '', type: 'subdomain' });
      setModalState({ type: 'add-subdomain', domain: null });
    } else if (type === 'add-custom') {
      setFormData({ subdomain: '', custom_domain: '', type: 'custom' });
      setModalState({ type: 'add-custom', domain: null });
    } else if (type === 'dns-info' && domain) {
      setDnsRecords(buildDnsRecords(domain));
      setModalState({ type: 'dns-info', domain });
    } else if (type === 'verify' && domain) {
      setDnsRecords(buildDnsRecords(domain));
      setModalState({ type: 'dns-info', domain });
    } else if (type === 'delete' && domain) {
      setModalState({ type: 'delete', domain });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { type } = modalState;

    try {
      if (type === 'add-subdomain' && formData.subdomain) {
        const check = await checkSlug(formData.subdomain);
        if (!check.available) throw new Error(check.error || 'Subdomain not available');

        await platformJson('/api/platform/domains', {
          method: 'POST',
          body: JSON.stringify({ action: 'subdomain', slug: formData.subdomain }),
        });
        showToast('Subdomain claimed!', 'success');
      } else if (type === 'add-custom' && formData.custom_domain) {
        const result = await platformJson<{ domain: Domain; dns_instructions?: any }>('/api/platform/domains', {
          method: 'POST',
          body: JSON.stringify({ action: 'custom_domain', custom_domain: formData.custom_domain }),
        });
        showToast('Custom domain added! Verification required.', 'success');
        setDnsRecords(buildDnsRecords(result.domain));
        setModalState({ type: 'dns-info', domain: result.domain });
        fetchDomains();
        return;
      }
      fetchDomains();
      setModalState({ type: null, domain: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleVerify = async () => {
    const { domain } = modalState;
    if (!domain) return;
    try {
      const result = await platformJson<{ domain: Domain; verified: boolean }>('/api/platform/domains', {
        method: 'POST',
        body: JSON.stringify({ action: 'verify', domain_id: domain.id }),
      });
      showToast(result.verified ? 'Domain verified!' : 'DNS not verified yet. Check your records and try again.', result.verified ? 'success' : 'error');
      fetchDomains();
      if (result.verified) setModalState({ type: null, domain: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleSetPrimary = async (domain: Domain) => {
    try {
      await platformJson('/api/platform/domains', {
        method: 'POST',
        body: JSON.stringify({ action: 'set_primary', domain_id: domain.id }),
      });
      showToast('Primary domain updated', 'success');
      fetchDomains();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async () => {
    const { domain } = modalState;
    if (!domain) return;
    try {
      await platformFetch(`/api/platform/domains?id=${domain.id}`, { method: 'DELETE' });
      showToast('Domain removed', 'success');
      fetchDomains();
      setModalState({ type: null, domain: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast('Copied to clipboard', 'success');
  };

  const rootDomain = rootHost();

  if (loading) return <Skeletons rows={3} />;

  const primaryDomain = domains.find(d => d.is_primary) || domains[0];

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Domains</h1>
          <p>Manage your store&apos;s subdomain and custom domains</p>
        </div>
      </div>

      {/* Current Domain Status */}
      <div className="domain-status-card">
        <div className="domain-status-header">
          <h3>Your Store URL</h3>
          {primaryDomain && (
            <a href={`https://${primaryDomain.subdomain_slug}.${rootDomain}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
              <ExternalLink size={16} /> View Store
            </a>
          )}
        </div>
        {primaryDomain ? (
          <div className="primary-domain-display">
            <div className="domain-url">
              <code>https://{primaryDomain.subdomain_slug}.{rootDomain}</code>
              <button className="copy-btn" onClick={() => copyToClipboard(`https://${primaryDomain.subdomain_slug}.${rootDomain}`)}>
                <Copy size={16} />
              </button>
            </div>
            <div className="domain-badges">
              <StatusBadge status={primaryDomain.verification_status} />
              <StatusBadge status={primaryDomain.ssl_status} />
              {primaryDomain.is_primary && <span className="primary-badge">Primary</span>}
            </div>
          </div>
        ) : (
          <div className="no-domain">
            <p>No subdomain claimed yet</p>
            <button className="btn btn-primary" onClick={() => handleAction('add-subdomain')}>
              <Plus size={16} /> Claim Subdomain
            </button>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="domain-actions">
        <button className="btn btn-outline" onClick={() => handleAction('add-subdomain')}>
          <Plus size={18} /> Claim Subdomain
        </button>
        <button className="btn btn-outline" onClick={() => handleAction('add-custom')}>
          <Globe size={18} /> Add Custom Domain
        </button>
      </div>

      {/* Domains List */}
      {domains.length > 0 && (
        <div className="section-card">
          <h3>All Domains</h3>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Domain</th>
                  <th>Type</th>
                  <th>Verification</th>
                  <th>SSL</th>
                  <th>Primary</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {domains.map((domain) => (
                  <tr key={domain.id}>
                    <td>
                      <div className="domain-cell">
                        {domain.custom_domain ? (
                          <>
                            <span className="domain-name">{domain.custom_domain}</span>
                            <span className="domain-type custom">Custom</span>
                          </>
                        ) : (
                          <>
                            <span className="domain-name">{domain.subdomain_slug}.{rootDomain}</span>
                            <span className="domain-type subdomain">Subdomain</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`domain-type ${domain.custom_domain ? 'custom' : 'subdomain'}`}>
                        {domain.custom_domain ? 'Custom Domain' : 'Subdomain'}
                      </span>
                    </td>
                    <td><StatusBadge status={domain.verification_status} /></td>
                    <td><StatusBadge status={domain.ssl_status} /></td>
                    <td>{domain.is_primary ? <CheckCircle size={18} className="yes-icon" /> : <span className="text-muted">—</span>}</td>
                    <td>{new Date(domain.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className="action-menu">
                        <button className="action-trigger"><MoreVertical size={18} /></button>
                        <div className="action-dropdown">
                          {domain.custom_domain && domain.verification_status !== 'verified' && (
                            <button onClick={() => handleAction('verify', domain)} className="dropdown-item">
                              <CheckCircle size={14} /> Verify Domain
                            </button>
                          )}
                          {domain.custom_domain && (
                            <button onClick={() => handleAction('dns-info', domain)} className="dropdown-item">
                              <Lock size={14} /> DNS Settings
                            </button>
                          )}
                          {domain.custom_domain && (
                            <a href={`https://${domain.custom_domain}`} target="_blank" rel="noopener noreferrer" className="dropdown-item">
                              <ExternalLink size={14} /> Visit Domain
                            </a>
                          )}
                          {!domain.custom_domain && (
                            <a href={`https://${domain.subdomain_slug}.${rootDomain}`} target="_blank" rel="noopener noreferrer" className="dropdown-item">
                              <ExternalLink size={14} /> Visit Store
                            </a>
                          )}
                          {domain.is_primary ? null : (
                            <button onClick={() => handleSetPrimary(domain)} className="dropdown-item">
                              <Shield size={14} /> Set Primary
                            </button>
                          )}
                          <hr className="dropdown-divider" />
                          <button onClick={() => handleAction('delete', domain)} className="dropdown-item danger">
                            <Trash2 size={14} /> Remove
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DNS Verification Guide */}
      <div className="section-card">
        <h3>Custom Domain Setup Guide</h3>
        <div className="setup-steps">
          <div className="step">
            <span className="step-number">1</span>
            <div>
              <h4>Add Domain</h4>
              <p>Enter your custom domain (e.g., shop.mystore.com)</p>
            </div>
          </div>
          <div className="step">
            <span className="step-number">2</span>
            <div>
              <h4>Configure DNS</h4>
              <p>Add CNAME record pointing to {rootDomain}</p>
            </div>
          </div>
          <div className="step">
            <span className="step-number">3</span>
            <div>
              <h4>Verify</h4>
              <p>Click &quot;Verify Domain&quot; after DNS propagates</p>
            </div>
          </div>
          <div className="step">
            <span className="step-number">4</span>
            <div>
              <h4>SSL</h4>
              <p>SSL certificate auto-provisioned</p>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <div className="modal-overlay" style={{ display: modalState.type ? 'flex' : 'none' }}>
        <div className="modal-content modal-large">
          <div className="modal-header">
            <h2>
              {modalState.type === 'add-subdomain' ? 'Claim Subdomain' :
               modalState.type === 'add-custom' ? 'Add Custom Domain' :
               modalState.type === 'dns-info' ? 'DNS Configuration' :
               'Remove Domain'}
            </h2>
            <button className="modal-close" onClick={() => setModalState({ type: null, domain: null })}>×</button>
          </div>
          {modalState.type === 'dns-info' && modalState.domain ? (
            <div className="modal-body dns-info-modal">
              <p>Configure these DNS records for <strong>{modalState.domain.custom_domain}</strong>:</p>
              <div className="dns-records-table">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Name</th>
                      <th>Value</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dnsRecords.map((record, i) => (
                      <tr key={i}>
                        <td><code>{record.type}</code></td>
                        <td><code>{record.name}</code></td>
                        <td><code>{record.value}</code></td>
                        <td><StatusBadge status={record.status} /></td>
                        <td>
                          <button className="btn btn-sm btn-secondary" onClick={() => copyToClipboard(record.value)}>
                            <Copy size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="dns-note">
                <p><strong>Note:</strong> DNS changes can take up to 48 hours to propagate. After adding records, click &quot;Verify Domain&quot; below.</p>
              </div>
              <div className="form-actions">
                <button className="btn btn-secondary" onClick={() => setModalState({ type: null, domain: null })}>Close</button>
                <button className="btn btn-primary" onClick={handleVerify} disabled={modalState.domain?.verification_status === 'verified'}>
                  <CheckCircle size={16} /> Verify Domain
                </button>
              </div>
            </div>
          ) : modalState.type !== 'delete' ? (
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label>{modalState.type === 'add-subdomain' ? 'Subdomain' : 'Custom Domain'} *</label>
                <div className="input-with-suffix">
                  <input 
                    type="text" 
                    value={modalState.type === 'add-subdomain' ? formData.subdomain : formData.custom_domain} 
                    onChange={(e) => setFormData(prev => ({ ...prev, [modalState.type === 'add-subdomain' ? 'subdomain' : 'custom_domain']: e.target.value }))} 
                    required
                    placeholder={modalState.type === 'add-subdomain' ? 'mystore' : 'shop.mystore.com'}
                  />
                  <span className="input-suffix">{modalState.type === 'add-subdomain' ? `.${rootDomain}` : ''}</span>
                </div>
                <p className="form-hint">
                  {modalState.type === 'add-subdomain' 
                    ? 'Lowercase letters, numbers, and hyphens only (3-63 characters)' 
                    : 'Enter your full domain (e.g., shop.mystore.com). You will need to configure DNS records.'}
                </p>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, domain: null })}>Cancel</button>
                <button type="submit" className="btn btn-primary">
                  {modalState.type === 'add-subdomain' ? 'Claim Subdomain' : 'Add Domain'}
                </button>
              </div>
            </form>
          ) : (
            <div className="modal-confirm">
              <p>Are you sure you want to remove this domain?</p>
              <p className="text-muted">{modalState.domain?.custom_domain || modalState.domain?.subdomain_slug + '.' + rootDomain}</p>
              <div className="form-actions">
                <button className="btn btn-secondary" onClick={() => setModalState({ type: null, domain: null })}>Cancel</button>
                <button className="btn btn-danger" onClick={handleDelete}>Remove Domain</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}