'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { Search, MoreVertical, Edit, Trash2, UserPlus, Mail, Shield, RefreshCw, Copy, CheckCircle } from 'lucide-react';

interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'staff';
  status: 'active' | 'invited' | 'inactive';
  invited_at: string;
  last_active_at?: string | null;
  permissions: string[];
}

const ROLE_PERMISSIONS: Record<'admin' | 'manager' | 'staff', string[]> = {
  admin: ['all'],
  manager: ['products', 'orders', 'customers', 'analytics', 'coupons'],
  staff: ['orders', 'products'],
};

const ALL_PERMISSIONS = ['products', 'orders', 'customers', 'analytics', 'coupons', 'settings', 'theme'];

export default function DashboardStaff() {
  const { showToast } = useToast();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'manager' | 'staff'>('all');
  const [modalState, setModalState] = useState<{
    type: 'invite' | 'edit' | 'delete' | null;
    member: StaffMember | null;
  }>({ type: null, member: null });
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'staff' as 'admin' | 'manager' | 'staff',
    status: 'invited' as 'active' | 'invited' | 'inactive',
    permissions: [] as string[],
  });

  const fetchStaff = useCallback(async () => {
    setLoading(true);
    try {
      const result = await platformJson<{ staff: StaffMember[] }>('/api/platform/staff');
      setStaff(result.staff || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { fetchStaff(); }, [fetchStaff]);

  const filtered = useMemo(() => staff.filter((m) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
    const matchesRole = roleFilter === 'all' || m.role === roleFilter;
    return matchesSearch && matchesRole;
  }), [staff, search, roleFilter]);

  const handleAction = async (type: 'invite' | 'edit' | 'delete' | 'resend' | 'activate' | 'deactivate', member?: StaffMember) => {
    if (type === 'invite') {
      setFormData({ name: '', email: '', role: 'staff', status: 'invited', permissions: ROLE_PERMISSIONS.staff });
      setModalState({ type: 'invite', member: null });
    } else if (type === 'edit' && member) {
      setFormData({ name: member.name, email: member.email, role: member.role, status: member.status, permissions: member.permissions });
      setModalState({ type: 'edit', member });
    } else if (type === 'delete' && member) {
      setModalState({ type: 'delete', member });
    } else if ((type === 'resend' || type === 'activate' || type === 'deactivate') && member) {
      try {
        if (type === 'resend') {
          await platformJson('/api/platform/staff', {
            method: 'PATCH',
            body: JSON.stringify({ id: member.id, action: 'resend' }),
          });
          showToast(`Invite resent to ${member.email}`, 'success');
        } else {
          const status = type === 'activate' ? 'active' : 'inactive';
          await platformJson('/api/platform/staff', {
            method: 'PATCH',
            body: JSON.stringify({ id: member.id, status }),
          });
          showToast(`${member.name} marked ${status}`, 'success');
        }
        fetchStaff();
      } catch (e: any) {
        showToast(e.message, 'error');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { type, member } = modalState;
    setSaving(true);
    try {
      if (type === 'invite') {
        await platformJson('/api/platform/staff', {
          method: 'POST',
          body: JSON.stringify({
            name: formData.name,
            email: formData.email,
            role: formData.role,
            permissions: formData.permissions,
          }),
        });
        showToast('Team member invited', 'success');
      } else if (type === 'edit' && member) {
        await platformJson('/api/platform/staff', {
          method: 'PATCH',
          body: JSON.stringify({
            id: member.id,
            name: formData.name,
            email: formData.email,
            role: formData.role,
            status: formData.status,
            permissions: formData.permissions,
          }),
        });
        showToast('Team member updated', 'success');
      }
      await fetchStaff();
      setModalState({ type: null, member: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const { member } = modalState;
    if (!member) return;
    setSaving(true);
    try {
      await platformJson(`/api/platform/staff?id=${encodeURIComponent(member.id)}`, { method: 'DELETE' });
      showToast('Team member removed', 'success');
      await fetchStaff();
      setModalState({ type: null, member: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const togglePermission = (perm: string) => {
    setFormData((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm],
    }));
  };

  const copyInvite = async (member: StaffMember) => {
    const text = `You're invited to join ${window.location.origin} as ${member.role}. Sign in with ${member.email}.`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Invite message copied', 'success');
    } catch {
      showToast('Could not copy invite message', 'error');
    }
  };

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Staff &amp; Team</h1>
          <p>Manage team members and their permissions</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={fetchStaff}>
            <RefreshCw size={18} /> Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={() => handleAction('invite')}>
            <UserPlus size={18} /> Invite Member
          </button>
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-mini">
          <span className="stat-value">{staff.filter((s) => s.status === 'active').length}</span>
          <span className="stat-label">Active</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{staff.filter((s) => s.status === 'invited').length}</span>
          <span className="stat-label">Pending</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{staff.filter((s) => s.role === 'admin').length}</span>
          <span className="stat-label">Admins</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{staff.length}</span>
          <span className="stat-label">Total Team</span>
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input type="search" placeholder="Search team members..." value={search} onChange={(e) => setSearch(e.target.value)} className="search-input" />
        </div>
        <div className="filter-group">
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)} className="filter-select">
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="manager">Manager</option>
            <option value="staff">Staff</option>
          </select>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Role</th>
              <th>Status</th>
              <th>Permissions</th>
              <th>Invited</th>
              <th>Last Active</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((member) => (
              <tr key={member.id}>
                <td>
                  <div className="staff-cell">
                    <div className="staff-avatar">{member.name?.charAt(0).toUpperCase() || 'U'}</div>
                    <div>
                      <span className="staff-name">{member.name}</span>
                      <span className="staff-email">{member.email}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span className={`role-badge ${member.role}`}>
                    {member.role === 'admin' && <Shield size={12} />}
                    {member.role.charAt(0).toUpperCase() + member.role.slice(1)}
                  </span>
                </td>
                <td><StatusBadge status={member.status} /></td>
                <td>
                  <div className="permissions-tags">
                    {member.permissions.slice(0, 3).map((p) => (
                      <span key={p} className="permission-tag">{p}</span>
                    ))}
                    {member.permissions.length > 3 && (
                      <span className="more-permissions">+{member.permissions.length - 3} more</span>
                    )}
                    {member.permissions.length === 0 && <span className="text-muted">None</span>}
                  </div>
                </td>
                <td>{new Date(member.invited_at).toLocaleDateString()}</td>
                <td>{member.last_active_at ? new Date(member.last_active_at).toLocaleDateString() : 'Never'}</td>
                <td>
                  <div className="action-menu">
                    <button type="button" className="action-trigger" aria-label={`Actions for ${member.name}`}><MoreVertical size={18} /></button>
                    <div className="action-dropdown">
                      <button type="button" onClick={() => handleAction('edit', member)} className="dropdown-item">
                        <Edit size={14} /> Edit
                      </button>
                      {member.status === 'invited' && (
                        <>
                          <button type="button" onClick={() => handleAction('resend', member)} className="dropdown-item">
                            <Mail size={14} /> Resend Invite
                          </button>
                          <button type="button" onClick={() => copyInvite(member)} className="dropdown-item">
                            <Copy size={14} /> Copy Invite
                          </button>
                        </>
                      )}
                      {member.status !== 'active' && (
                        <button type="button" onClick={() => handleAction('activate', member)} className="dropdown-item">
                          <CheckCircle size={14} /> Mark Active
                        </button>
                      )}
                      {member.status === 'active' && (
                        <button type="button" onClick={() => handleAction('deactivate', member)} className="dropdown-item">
                          <Shield size={14} /> Deactivate
                        </button>
                      )}
                      <hr className="dropdown-divider" />
                      <button type="button" onClick={() => handleAction('delete', member)} className="dropdown-item danger">
                        <Trash2 size={14} /> Remove
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={7} className="text-center">No team members yet</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Modals */}
      <div className="modal-overlay" style={{ display: modalState.type ? 'flex' : 'none' }}>
        <div className="modal-content modal-large">
          <div className="modal-header">
            <h2>{modalState.type === 'invite' ? 'Invite Team Member' : modalState.type === 'edit' ? 'Edit Member' : 'Remove Member'}</h2>
            <button type="button" className="modal-close" onClick={() => setModalState({ type: null, member: null })} aria-label="Close">×</button>
          </div>
          {modalState.type !== 'delete' ? (
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Name *</label>
                  <input type="text" value={formData.name} onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))} required minLength={2} />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input type="email" value={formData.email} onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label>Role *</label>
                  <select value={formData.role} onChange={(e) => {
                    const role = e.target.value as 'admin' | 'manager' | 'staff';
                    setFormData((prev) => ({ ...prev, role, permissions: ROLE_PERMISSIONS[role] }));
                  }}>
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                {modalState.type === 'edit' && (
                  <div className="form-group">
                    <label>Status</label>
                    <select value={formData.status} onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value as typeof prev.status }))}>
                      <option value="invited">Invited</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="form-section">
                <h3>Permissions</h3>
                <div className="permissions-grid">
                  {ALL_PERMISSIONS.map((perm) => (
                    <label key={perm} className="permission-checkbox">
                      <input
                        type="checkbox"
                        checked={formData.permissions.includes(perm) || formData.permissions.includes('all')}
                        onChange={() => togglePermission(perm)}
                        disabled={formData.permissions.includes('all')}
                      />
                      <span>{perm.charAt(0).toUpperCase() + perm.slice(1)}</span>
                    </label>
                  ))}
                </div>
                {formData.permissions.includes('all') && <p className="form-hint">Admins have full access to every section.</p>}
              </div>

              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, member: null })}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : modalState.type === 'invite' ? 'Send Invitation' : 'Update Member'}
                </button>
              </div>
            </form>
          ) : (
            <div className="modal-confirm">
              <p>Are you sure you want to remove <strong>{modalState.member?.name}</strong> ({modalState.member?.email})?</p>
              <p className="text-muted">They will lose access to the store dashboard immediately.</p>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, member: null })}>Cancel</button>
                <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={saving}>Remove Member</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
