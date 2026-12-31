'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { Search, Filter, MoreVertical, Eye, Mail, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';

interface Customer {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  createdAt: string;
  lastLoginAt?: string;
  orderCount: number;
  totalSpent: number;
  status: 'active' | 'inactive' | 'blocked';
  addresses: Array<{
    _id: string;
    fullName: string;
    address: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    phone: string;
    isDefault: boolean;
  }>;
}

export default function DashboardCustomers() {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'blocked'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  useEffect(() => {
    fetchCustomers();
  }, [search, statusFilter, currentPage]);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      // In real app, this would be a dedicated API endpoint
      const response = await platformJson<any>('/api/platform/admin?q=users&search=' + search);
      // Mock customer data for demo
      setCustomers(response.users?.map((u: any) => ({
        ...u,
        orderCount: Math.floor(Math.random() * 20),
        totalSpent: Math.floor(Math.random() * 50000),
        status: 'active',
        addresses: [],
      })) || []);
      setTotalPages(1);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Customers</h1>
          <p>Manage your customer base</p>
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-mini">
          <span className="stat-value">{customers.filter(c => c.status === 'active').length}</span>
          <span className="stat-label">Active</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{customers.length}</span>
          <span className="stat-label">Total Customers</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{formatMoney(customers.reduce((sum, c) => sum + c.totalSpent, 0))}</span>
          <span className="stat-label">Lifetime Value</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{customers.reduce((sum, c) => sum + c.orderCount, 0)}</span>
          <span className="stat-label">Total Orders</span>
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input type="search" placeholder="Search customers..." value={search} onChange={(e) => setSearch(e.target.value)} className="search-input" />
        </div>
        <div className="filter-group">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target as any)} className="filter-select">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Contact</th>
              <th>Orders</th>
              <th>Total Spent</th>
              <th>Status</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer._id}>
                <td>
                  <div className="customer-cell">
                    <div className="customer-avatar">
                      {customer.avatar ? <img src={customer.avatar} alt="" /> : customer.name?.charAt(0).toUpperCase() || 'C'}
                    </div>
                    <span className="customer-name">{customer.name || 'Unnamed'}</span>
                  </div>
                </td>
                <td>
                  <div className="customer-contact">
                    <span>{customer.email}</span>
                    {customer.phone && <span>{customer.phone}</span>}
                  </div>
                </td>
                <td>{customer.orderCount}</td>
                <td>{formatMoney(customer.totalSpent)}</td>
                <td><StatusBadge status={customer.status} /></td>
                <td>{new Date(customer.createdAt).toLocaleDateString()}</td>
                <td>
                  <div className="action-menu">
                    <button className="action-trigger"><MoreVertical size={18} /></button>
                    <div className="action-dropdown">
                      <button onClick={() => setSelectedCustomer(customer)} className="dropdown-item">
                        <Eye size={14} /> View Details
                      </button>
                      <button className="dropdown-item">
                        <Mail size={14} /> Send Email
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {customers.length === 0 && <tr><td colSpan={7} className="text-center">No customers found</td></tr>}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button className="btn btn-secondary" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>
            <ChevronLeft size={18} />
          </button>
          <span className="page-info">Page {currentPage} of {totalPages}</span>
          <button className="btn btn-secondary" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {selectedCustomer && (
        <div className="modal-overlay" onClick={() => setSelectedCustomer(null)}>
          <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Customer Details</h2>
              <button className="modal-close" onClick={() => setSelectedCustomer(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="customer-detail">
                <div className="customer-header">
                  <div className="customer-avatar large">{selectedCustomer.name?.charAt(0).toUpperCase() || 'C'}</div>
                  <div>
                    <h3>{selectedCustomer.name}</h3>
                    <p>{selectedCustomer.email}</p>
                  </div>
                  <StatusBadge status={selectedCustomer.status} />
                </div>
                <div className="detail-grid">
                  <div className="detail-item"><label>Phone</label><div className="detail-value">{selectedCustomer.phone || '—'}</div></div>
                  <div className="detail-item"><label>Orders</label><div className="detail-value">{selectedCustomer.orderCount}</div></div>
                  <div className="detail-item"><label>Total Spent</label><div className="detail-value">{formatMoney(selectedCustomer.totalSpent)}</div></div>
                  <div className="detail-item"><label>Joined</label><div className="detail-value">{new Date(selectedCustomer.createdAt).toLocaleDateString()}</div></div>
                  <div className="detail-item"><label>Last Login</label><div className="detail-value">{selectedCustomer.lastLoginAt ? new Date(selectedCustomer.lastLoginAt).toLocaleString() : 'Never'}</div></div>
                </div>
                <div className="detail-section">
                  <h4>Addresses</h4>
                  {selectedCustomer.addresses.length > 0 ? (
                    selectedCustomer.addresses.map((addr, i) => (
                      <div key={i} className="address-card">
                        <p><strong>{addr.fullName}</strong> {addr.isDefault ? '<span class="badge">Default</span>' : ''}</p>
                        <p>{addr.address}</p>
                        <p>{addr.city}, {addr.state} {addr.zipCode}, {addr.country}</p>
                        <p>Phone: {addr.phone}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-muted">No addresses saved</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}