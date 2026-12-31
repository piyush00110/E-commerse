'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { 
  Plus, Search, MoreVertical, Edit, Trash2, UserPlus, 
  Mail, Shield, UserCheck, UserX, ChevronLeft, ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';

interface StaffMember {
  _id: string;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'staff';
  status: 'active' | 'invited' | 'inactive';
  invitedAt: string;
  lastActiveAt?: string;
  permissions: string[];
}

const ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: ['all'],
  manager: ['products', 'orders', 'customers', 'analytics', 'coupons'],
  staff: ['orders', 'products'],
};

export default function DashboardStaff() {
  const { showToast } = useToast();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'manager' | 'staff'>('all');
  const [modalState, setModalState] = useState<{
    type: 'invite' | 'edit' | 'delete' | 'resend' | null;
    member: StaffMember | null;
  }>({ type: null, member: null });
  const [formData, setFormData] = useState({ name: '', email: '', role: 'staff' as 'admin' | 'manager' | 'staff', permissions: [] as string[] });

  useEffect(() => {
    fetchStaff();
  }, [search, roleFilter]);

  const fetchStaff = async () => {
    setLoading(true);
    try {
      // Mock data for demo
      setStaff([
        { _id: '1', name: 'John Doe', email: 'john@store.com', role: 'admin', status: 'active', invitedAt: '2024-01-15', lastActiveAt: '2024-12-30', permissions: ['all'] },
        { _id: '2', name: 'Jane Smith', email: 'jane@store.com', role: 'manager', status: 'active', invitedAt: '2024-03-20', lastActiveAt: '2024-12-29', permissions: ['products', 'orders', 'customers'] },
        { _id: '3', name: 'Bob Wilson', email: 'bob@store.com', role: 'staff', status: 'invited', invitedAt: '2024-12-25', permissions: ['orders'] },
      ]);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = (type: 'invite' | 'edit' | 'delete' | 'resend', member?: StaffMember) => {
    if (type === 'invite') {
      setFormData({ name: '', email: '', role: 'staff', permissions: ROLE_PERMISSIONS.staff });
      setModalState({ type: 'invite', member: null });
    } else if (type === 'edit' && member) {
      setFormData({ name: member.name, email: member.email, role: member.role, permissions: member.permissions });
      setModalState({ type: 'edit', member });
    } else if (type === 'delete' && member) {
      setModalState({ type: 'delete', member });
    } else if (type === 'resend' && member) {
      showToast('Invitation resent', 'success');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { type, member } = modalState;

    try {
      if (type === 'invite') {
        // In real app: send invitation email
        showToast('Invitation sent to ' + formData.email, 'success');
      } else if (type === 'edit' && member) {
        // In real app: update staff member
        showToast('Staff member updated', 'success');
      }
      fetchStaff();
      setModalState({ type: null, member: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async () => {
    const { member } = modalState;
    if (!member) return;
    try {
      showToast('Staff member removed', 'success');
      fetchStaff();
      setModalState({ type: null, member: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const togglePermission = (perm: string) => {
    setFormData(prev => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter(p => p !== perm)
        : [...prev.permissions, perm]
    }));
  };

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Staff & Team</h1>
          <p>Manage team members and their permissions</p>
        </div>
        <button className="btn btn-primary" onClick={() => handleAction('invite')}>
          <UserPlus size={18} /> Invite Member
        </button>
      </div>

      <div className="stats-row">
        <div className="stat-mini">
          <span className="stat-value">{staff.filter(s => s.status === 'active').length}</span>
          <span className="stat-label">Active</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{staff.filter(s => s.status === 'invited').length}</span>
          <span className="stat-label">Pending</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{staff.filter(s => s.role === 'admin').length}</span>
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
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target as any)} className="filter-select">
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
            {staff.map((member) => (
              <tr key={member._id}>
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
                    {member.permissions.slice(0, 3).map(p => (
                      <span key={p} className="permission-tag">{p}</span>
                    ))}
                    {member.permissions.length > 3 && (
                      <span className="more-permissions">+{member.permissions.length - 3} more</span>
                    )}
                  </div>
                </td>
                <td>{new Date(member.invitedAt).toLocaleDateString()}</td>
                <td>{member.lastActiveAt ? new Date(member.lastActiveAt).toLocaleDateString() : 'Never'}</td>
                <td>
                  <div className="action-menu">
                    <button className="action-trigger"><MoreVertical size={18} /></button>
                    <div className="action-dropdown">
                      <button onClick={() => handleAction('edit', member)} className="dropdown-item">
                        <Edit size={14} /> Edit
                      </button>
                      {member.status === 'invited' && (
                        <button onClick={() => handleAction('resend', member)} className="dropdown-item">
                          <Mail size={14} /> Resend Invite
                        </button>
                      )}
                      {member.status === 'active' && (
                        <button onClick={() => handleAction('delete', member)} className="dropdown-item danger">
                          <Trash2 size={14} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {staff.length === 0 && <tr><td colSpan={7} className="text-center">No team members yet</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Modals */}
      <div className="modal-overlay" style={{ display: modalState.type ? 'flex' : 'none' }}>
        <div className="modal-content modal-large">
          <div className="modal-header">
            <h2>{modalState.type === 'invite' ? 'Invite Team Member' : modalState.type === 'edit' ? 'Edit Member' : 'Remove Member'}</h2>
            <button className="modal-close" onClick={() => setModalState({ type: null, member: null })}>×</button>
          </div>
          {modalState.type !== 'delete' ? (
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Name *</label>
                  <input type="text" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input type="email" value={formData.email} onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label>Role *</label>
                  <select value={formData.role} onChange={(e) => {
                    const role = e.target.value as 'admin' | 'manager' | 'staff';
                    setFormData(prev => ({ ...prev, role, permissions: ROLE_PERMISSIONS[role] }));
                  }}>
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="form-section">
                <h3>Permissions</h3>
                <div className="permissions-grid">
                  {['products', 'orders', 'customers', 'analytics', 'coupons', 'settings', 'theme'].map(perm => (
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
              </div>

              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, member: null })}>Cancel</button>
                <button type="submit" className="btn btn-primary">{modalState.type === 'invite' ? 'Send Invitation' : 'Update Member'}</button>
              </div>
            </form>
          ) : (
            <div className="modal-confirm">
              <p>Are you sure you want to remove <strong>{modalState.member?.name}</strong> ({modalState.member?.email})?</p>
              <p className="text-muted">They will lose access to the store dashboard immediately.</p>
              <div className="form-actions">
                <button className="btn btn-secondary" onClick={() => setModalState({ type: null, member: null })}>Cancel</button>
                <button className="btn btn-danger" onClick={handleDelete}>Remove Member</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}