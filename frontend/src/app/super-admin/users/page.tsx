'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { 
  Search, Filter, MoreVertical, Edit, Trash2, UserPlus, 
  Shield, Ban, Eye, Mail, Download, Upload
} from 'lucide-react';
import { motion } from 'framer-motion';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
  subscription?: {
    plan?: { name: string };
    status: string;
    current_period_end: string;
  } | null;
}

export default function SuperAdminUsers() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'banned'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'admin' | 'super_admin'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [modalState, setModalState] = useState<{
    type: 'delete' | 'ban' | 'suspend' | 'activate' | 'role' | 'impersonate' | null;
    user: User | null;
  }>({ type: null, user: null });
  const [newRole, setNewRole] = useState<'user' | 'admin' | 'super_admin'>('user');

  useEffect(() => {
    fetchUsers();
  }, [search, statusFilter, roleFilter, currentPage]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: 'users',
        search,
        status: statusFilter,
        role: roleFilter,
        page: currentPage.toString(),
      });
      const result = await platformJson<any>(`/api/platform/admin?${params}`);
      setUsers(result.users || []);
      setTotalPages(Math.ceil((result.total || 0) / 20));
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (type: 'delete' | 'ban' | 'suspend' | 'activate' | 'role' | 'impersonate', user: User) => {
    if (type === 'impersonate') {
      // Handle impersonation
      try {
        const res = await platformFetch('/api/platform/admin/impersonate', {
          method: 'POST',
          body: JSON.stringify({ user_id: user.id }),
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

    if (type === 'role') {
      setNewRole(user.role as any);
    }
    setModalState({ type, user });
  };

  const confirmAction = async () => {
    const { type, user } = modalState;
    if (!user) return;

    try {
      if (type === 'delete') {
        await platformFetch(`/api/platform/admin?user_id=${user.id}`, { method: 'DELETE' });
        showToast('User deleted', 'success');
      } else if (type === 'ban' || type === 'suspend' || type === 'activate') {
        const status = type === 'activate' ? 'active' : type === 'ban' ? 'banned' : 'suspended';
        await platformFetch('/api/platform/admin', {
          method: 'PATCH',
          body: JSON.stringify({ user_id: user.id, status }),
        });
        showToast(`User ${status}`, 'success');
      } else if (type === 'role') {
        await platformFetch('/api/platform/admin', {
          method: 'PATCH',
          body: JSON.stringify({ user_id: user.id, role: newRole }),
        });
        showToast('Role updated', 'success');
      }
      fetchUsers();
      setModalState({ type: null, user: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const toggleSelect = (userId: string) => {
    setSelectedUsers(prev => prev.includes(userId) 
      ? prev.filter(id => id !== userId) 
      : [...prev, userId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedUsers.length === users.length) {
      setSelectedUsers([]);
    } else {
      setSelectedUsers(users.map(u => u.id));
    }
  };

  const handleBulkAction = async (action: 'ban' | 'suspend' | 'activate' | 'delete') => {
    if (selectedUsers.length === 0) return;
    
    try {
      for (const userId of selectedUsers) {
        if (action === 'delete') {
          await platformFetch(`/api/platform/admin?user_id=${userId}`, { method: 'DELETE' });
        } else {
          const status = action === 'activate' ? 'active' : action === 'ban' ? 'banned' : 'suspended';
          await platformFetch('/api/platform/admin', {
            method: 'PATCH',
            body: JSON.stringify({ user_id: userId, status }),
          });
        }
      }
      showToast(`${selectedUsers.length} users ${action}d`, 'success');
      setSelectedUsers([]);
      fetchUsers();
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
          <h1>User Management</h1>
          <p>Search, manage, and monitor platform users</p>
        </div>
        <button className="btn btn-primary" onClick={() => showToast('Invite user feature coming soon', 'info')}>
          <UserPlus size={18} /> Invite User
        </button>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search users by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target as any)} className="filter-select">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="banned">Banned</option>
          </select>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target as any)} className="filter-select">
            <option value="all">All Roles</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedUsers.length > 0 && (
        <div className="bulk-actions-bar">
          <span>{selectedUsers.length} selected</span>
          <div className="bulk-buttons">
            <button className="btn btn-secondary" onClick={() => handleBulkAction('activate')}>Activate</button>
            <button className="btn btn-secondary" onClick={() => handleBulkAction('suspend')}>Suspend</button>
            <button className="btn btn-secondary" onClick={() => handleBulkAction('ban')}>Ban</button>
            <button className="btn btn-danger" onClick={() => handleBulkAction('delete')}>Delete</button>
            <button className="btn btn-ghost" onClick={() => setSelectedUsers([])}>Clear</button>
          </div>
        </div>
      )}

      {/* Users Table */}
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>
                <input 
                  type="checkbox" 
                  checked={selectedUsers.length === users.length && users.length > 0}
                  onChange={toggleSelectAll}
                  aria-label="Select all users"
                />
              </th>
              <th>User</th>
              <th>Role</th>
              <th>Status</th>
              <th>Plan</th>
              <th>Subscription</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>
                  <input 
                    type="checkbox" 
                    checked={selectedUsers.includes(user.id)}
                    onChange={() => toggleSelect(user.id)}
                    aria-label={`Select ${user.name}`}
                  />
                </td>
                <td>
                  <div className="user-cell">
                    <div className="user-avatar">
                      {user.name?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    <div className="user-info">
                      <span className="user-name">{user.name || 'Unnamed'}</span>
                      <span className="user-email">{user.email}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span className={`role-badge ${user.role}`}>
                    {user.role === 'super_admin' && <Shield size={12} />}
                    {user.role}
                  </span>
                </td>
                <td>
                  <StatusBadge status={user.status} />
                </td>
                <td>
                  {user.subscription?.plan?.name || 'No Plan'}
                </td>
                <td>
                  {user.subscription ? (
                    <StatusBadge status={user.subscription.status} />
                  ) : (
                    <span className="text-muted">No subscription</span>
                  )}
                </td>
                <td>{new Date(user.created_at).toLocaleDateString()}</td>
                <td>
                  <div className="action-menu">
                    <button className="action-trigger" aria-label="More actions">
                      <MoreVertical size={18} />
                    </button>
                    <div className="action-dropdown">
                      <button onClick={() => handleAction('impersonate', user)} className="dropdown-item">
                        <Eye size={14} /> Impersonate
                      </button>
                      <button onClick={() => handleAction('role', user)} className="dropdown-item">
                        <Edit size={14} /> Change Role
                      </button>
                      <button onClick={() => handleAction('activate', user)} className="dropdown-item">
                        <Shield size={14} /> Activate
                      </button>
                      <button onClick={() => handleAction('suspend', user)} className="dropdown-item warning">
                        <Ban size={14} /> Suspend
                      </button>
                      <button onClick={() => handleAction('ban', user)} className="dropdown-item danger">
                        <Ban size={14} /> Ban
                      </button>
                      <button onClick={() => handleAction('delete', user)} className="dropdown-item danger">
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center">No users found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="pagination">
          <button 
            className="btn btn-secondary" 
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          <span className="page-info">Page {currentPage} of {totalPages}</span>
          <button 
            className="btn btn-secondary" 
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
          >
            Next
          </button>
        </div>
      )}

      {/* Modals */}
      <ConfirmModal
        open={modalState.type !== null}
        title={
          modalState.type === 'delete' ? 'Delete User' :
          modalState.type === 'ban' ? 'Ban User' :
          modalState.type === 'suspend' ? 'Suspend User' :
          modalState.type === 'activate' ? 'Activate User' :
          'Change Role'
        }
        body={
          modalState.type === 'role' ? (
            <>
              <p>Change role for <strong>{modalState.user?.name}</strong> ({modalState.user?.email})</p>
              <select 
                value={newRole} 
                onChange={(e) => setNewRole(e.target.value as any)}
                className="modal-select"
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </>
          ) : (
            <p>Are you sure you want to {modalState.type} <strong>{modalState.user?.name}</strong> ({modalState.user?.email})? This action cannot be undone.</p>
          )
        }
        confirmLabel={
          modalState.type === 'delete' ? 'Delete' :
          modalState.type === 'ban' ? 'Ban' :
          modalState.type === 'suspend' ? 'Suspend' :
          modalState.type === 'activate' ? 'Activate' :
          'Update Role'
        }
        danger={['delete', 'ban', 'suspend'].includes(modalState.type || '')}
        onCancel={() => setModalState({ type: null, user: null })}
        onConfirm={confirmAction}
      />
    </div>
  );
}