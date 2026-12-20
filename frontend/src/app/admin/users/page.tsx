'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { fetchAllPlans, platformJson, startImpersonation } from '@/lib/platform/data';
import { ConfirmModal, Skeletons, StatusBadge } from '@/components/platform/ui';
import type { Plan } from '@/lib/platform/types';

export default function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<any[]>([]); const [plans, setPlans] = useState<Plan[]>([]);
  const [search, setSearch] = useState(''); const [loading, setLoading] = useState(true);
  const [banId, setBanId] = useState<string | null>(null); const [preview, setPreview] = useState<any>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await platformJson<any>(`/api/platform/admin?q=users&search=${encodeURIComponent(search)}`); setUsers(r.users || []); }
    catch (e) { showToast(e instanceof Error ? e.message : 'Failed to load users', 'error'); } finally { setLoading(false); }
  }, [search]); // eslint-disable-line
  useEffect(() => { load(); fetchAllPlans().then(setPlans); }, []); // eslint-disable-line

  const patch = async (body: Record<string, unknown>) => {
    try { await platformJson('/api/platform/admin?q=users', { method: 'PATCH', body: JSON.stringify(body) }); showToast('User updated', 'success'); load(); }
    catch (e) { showToast(e instanceof Error ? e.message : 'Update failed', 'error'); }
  };
  const impersonate = async (id: string) => {
    try { const r = await platformJson<any>('/api/platform/admin/impersonate', { method: 'POST', body: JSON.stringify({ user_id: id }) }); startImpersonation(id); setPreview(r); showToast('Read-only support preview opened (no session takeover)', 'info'); }
    catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); }
  };
  const ban = async () => { if (!banId) return; try { await platformJson(`/api/platform/admin?user_id=${banId}`, { method: 'DELETE' }); showToast('User banned & subscription paused', 'success'); load(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } setBanId(null); };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', gap: 8 }}><input className="pf-input" placeholder="Search by email…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 340 }} /><button className="pf-btn pf-btn-primary" onClick={load}>Search</button></div>
      {preview && <div className="pf-card" style={{ borderColor: 'var(--gold,#f59e0b)' }}><strong>Support preview (read-only)</strong> — {preview.user.email} · plan: {preview.subscription?.plan?.name || 'none'} · domains: {(preview.domains || []).length} · orders: {(preview.orders || []).length} <button className="pf-btn" style={{ marginLeft: 10 }} onClick={() => setPreview(null)}>Close</button></div>}
      <div className="pf-card" style={{ overflowX: 'auto' }}>
        {loading ? <Skeletons rows={2} /> : <table className="pf-table"><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Plan</th><th>Actions</th></tr></thead><tbody>
          {users.map((u: any) => (
            <tr key={u.id}><td><strong>{u.name || '—'}</strong><div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{u.email}</div></td>
              <td><select className="pf-select" style={{ width: 130 }} defaultValue={u.role === 'admin' ? 'super_admin' : u.role} onChange={(e) => patch({ user_id: u.id, role: e.target.value })}><option value="user">user</option><option value="super_admin">super_admin</option></select></td>
              <td><StatusBadge status={u.status} /></td>
              <td>{u.subscription?.plan?.name || u.subscription?.status || '—'}<div style={{ display: 'flex', gap: 6, marginTop: 6 }}><select className="pf-select" style={{ width: 140 }} defaultValue="" onChange={(e) => e.target.value && patch({ user_id: u.id, plan_id: e.target.value })}><option value="">Assign plan…</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="pf-btn" onClick={() => patch({ user_id: u.id, extend_days: 30 })}>+30d</button></div></td>
              <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button className="pf-btn" onClick={() => impersonate(u.id)}>Impersonate</button>
                {u.status === 'banned' ? <button className="pf-btn" onClick={() => patch({ user_id: u.id, status: 'active' })}>Unban</button> : <><button className="pf-btn" onClick={() => patch({ user_id: u.id, status: 'suspended' })}>Suspend</button><button className="pf-btn pf-btn-danger" onClick={() => setBanId(u.id)}>Ban</button></>}
              </div></td></tr>
          ))}
        </tbody></table>}
        {!loading && users.length === 0 && <p style={{ color: 'var(--text-secondary)' }}>No users match. Users appear here after they sign up on the storefront.</p>}
      </div>
      <ConfirmModal open={!!banId} title="Ban user?" body="Their subscription will be paused and they will be signed out of protected areas. You can unban later." confirmLabel="Ban user" danger onCancel={() => setBanId(null)} onConfirm={ban} />
    </div>
  );
}
