'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { ConfirmModal, Skeletons, StatusBadge } from '@/components/platform/ui';
import { useRootHost } from '@/lib/platform/useRootHost';

export default function AdminDomainsPage() {
  const { showToast } = useToast();
  const host = useRootHost();
  const [domains, setDomains] = useState<any[]>([]); const [loading, setLoading] = useState(true);
  const [revokeId, setRevokeId] = useState<string | null>(null); const [newReserved, setNewReserved] = useState('');
  const load = useCallback(async () => { setLoading(true); try { const r = await platformJson<any>('/api/platform/admin?q=domains'); setDomains(r.domains || []); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } finally { setLoading(false); } }, []); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  const act = async (id: string, action: string) => { try { await platformJson('/api/platform/admin?q=domains', { method: 'PATCH', body: JSON.stringify({ id, action }) }); showToast(`Domain ${action}d`, 'success'); load(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } setRevokeId(null); };
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="pf-card"><h3 style={{ marginTop: 0 }}>Reserved slugs</h3><p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Always blocked: <code>admin, api, www, app, mail, login, dashboard, support, auth, webhooks…</code> (see <code>RESERVED_SLUGS</code> + <code>reserved_slugs</code> table, seeded by migration).</p>
        <div style={{ display: 'flex', gap: 8 }}><input className="pf-input" style={{ maxWidth: 220 }} placeholder="block-this-slug" value={newReserved} onChange={(e) => setNewReserved(e.target.value)} /><button className="pf-btn" onClick={() => showToast('Add slugs via Supabase SQL: INSERT INTO reserved_slugs … (RLS admin-only) — or extend RESERVED_SLUGS in constants.ts', 'info')}>How to block</button></div></div>
      <div className="pf-card" style={{ overflowX: 'auto' }}>
        {loading ? <Skeletons rows={2} /> : domains.length === 0 ? <p style={{ color: 'var(--text-secondary)' }}>No domains claimed yet.</p> : (
          <table className="pf-table"><thead><tr><th>Owner</th><th>Subdomain</th><th>Custom domain</th><th>Verification</th><th>SSL</th><th>Actions</th></tr></thead><tbody>
            {domains.map((d: any) => <tr key={d.id}><td>{d.user?.email || d.user_id}</td><td>{d.subdomain_slug ? `${d.subdomain_slug}.${host}` : '—'}</td><td>{d.custom_domain || '—'}</td><td><StatusBadge status={d.verification_status} /></td><td><StatusBadge status={d.ssl_status} /></td>
              <td><div style={{ display: 'flex', gap: 6 }}><button className="pf-btn" onClick={() => act(d.id, 'approve')}>Approve</button><button className="pf-btn pf-btn-danger" onClick={() => setRevokeId(d.id)}>Revoke</button></div></td></tr>)}
          </tbody></table>)}
      </div>
      <ConfirmModal open={!!revokeId} title="Revoke domain?" body="The storefront will stop resolving on this domain until it is re-verified." confirmLabel="Revoke" danger onCancel={() => setRevokeId(null)} onConfirm={() => revokeId && act(revokeId, 'revoke')} />
    </div>
  );
}
