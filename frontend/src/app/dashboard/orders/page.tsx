'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { orderAPI } from '@/services/api';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { 
  Search, Filter, MoreVertical, Edit, Eye, 
  Truck, CheckCircle, XCircle, Clock, 
  Package, Send, Download, RefreshCw,
  ChevronLeft, ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';

interface Order {
  _id: string;
  user: { _id: string; name: string; email: string } | string;
  items: Array<{
    _id: string;
    product: string;
    name: string;
    image: string;
    price: number;
    quantity: number;
  }>;
  shippingAddress: {
    fullName: string;
    address: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    phone: string;
  };
  paymentMethod: string;
  taxPrice: number;
  shippingPrice: number;
  totalPrice: number;
  isPaid: boolean;
  paidAt?: string;
  isDelivered: boolean;
  deliveredAt?: string;
  status: 'pending' | 'processing' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

const STATUS_FLOW: Order['status'][] = ['pending', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'];
const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  processing: 'Processing',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const STATUS_COLORS: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
  pending: 'info',
  processing: 'warning',
  packed: 'warning',
  shipped: 'info',
  delivered: 'success',
  cancelled: 'danger',
};

export default function DashboardOrders() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Order['status']>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  useEffect(() => {
    fetchOrders();
  }, [search, statusFilter, dateFrom, dateTo, currentPage]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await orderAPI.getAll();
      let filtered: Order[] = (response.data.data || []) as Order[];

      if (search) {
        const searchLower = search.toLowerCase();
        filtered = filtered.filter((order: Order) => 
          order._id.toLowerCase().includes(searchLower) ||
          (typeof order.user === 'object' && order.user.name.toLowerCase().includes(searchLower)) ||
          (typeof order.user === 'object' && order.user.email.toLowerCase().includes(searchLower)) ||
          order.items.some(item => item.name.toLowerCase().includes(searchLower))
        );
      }

      if (statusFilter !== 'all') {
        filtered = filtered.filter((order: Order) => order.status === statusFilter);
      }

      if (dateFrom) {
        filtered = filtered.filter((order: Order) => new Date(order.createdAt) >= new Date(dateFrom));
      }

      if (dateTo) {
        filtered = filtered.filter((order: Order) => new Date(order.createdAt) <= new Date(dateTo));
      }

      // Sort by newest first
      filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      setAllOrders(filtered);
      setTotalPages(Math.max(1, Math.ceil(filtered.length / 20)));
      setOrders(filtered.slice((currentPage - 1) * 20, currentPage * 20));
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: Order['status']) => {
    setUpdatingStatus(orderId);
    try {
      await orderAPI.updateStatus(orderId, { status: newStatus });
      showToast(`Order status updated to ${STATUS_LABELS[newStatus]}`, 'success');
      fetchOrders();
      if (selectedOrder?._id === orderId) {
        setSelectedOrder(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setUpdatingStatus(null);
    }
  };

  const getNextStatus = (currentStatus: Order['status']) => {
    const currentIndex = STATUS_FLOW.indexOf(currentStatus);
    if (currentIndex < STATUS_FLOW.length - 1) {
      return STATUS_FLOW[currentIndex + 1];
    }
    return null;
  };

  const getPreviousStatus = (currentStatus: Order['status']) => {
    const currentIndex = STATUS_FLOW.indexOf(currentStatus);
    if (currentIndex > 0) {
      return STATUS_FLOW[currentIndex - 1];
    }
    return null;
  };

  const exportOrders = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Order ID', 'Date', 'Customer', 'Email', 'Items', 'Total', 'Payment', 'Status'].map(esc).join(','),
      ...allOrders.map((o) => {
        const user = typeof o.user === 'object' && o.user ? o.user : null;
        return [
          o._id,
          o.createdAt,
          user?.name || '',
          user?.email || '',
          (o.items || []).map((i) => `${i.name} x${i.quantity}`).join('; '),
          o.totalPrice,
          o.paymentMethod,
          o.status,
        ].map(esc).join(',');
      }),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Orders exported as CSV', 'success');
  };

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Orders</h1>
          <p>Manage and fulfill customer orders</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={fetchOrders} disabled={loading}>
            <RefreshCw size={18} /> Refresh
          </button>
          <button type="button" className="btn btn-secondary" onClick={exportOrders} disabled={!allOrders.length}>
            <Download size={18} /> Export CSV
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-row">
        <div className="stat-mini">
          <span className="stat-value">{orders.filter(o => o.status === 'pending').length}</span>
          <span className="stat-label">Pending</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{orders.filter(o => o.status === 'processing' || o.status === 'packed').length}</span>
          <span className="stat-label">Processing</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{orders.filter(o => o.status === 'shipped').length}</span>
          <span className="stat-label">Shipped</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{orders.filter(o => o.status === 'delivered').length}</span>
          <span className="stat-label">Delivered</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{formatMoney(orders.reduce((sum, o) => sum + o.totalPrice, 0))}</span>
          <span className="stat-label">Total Revenue</span>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search orders by ID, customer, product..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target as any)} className="filter-select">
            <option value="all">All Status</option>
            {STATUS_FLOW.map(status => (
              <option key={status} value={status}>{STATUS_LABELS[status]}</option>
            ))}
          </select>
          <input 
            type="date" 
            value={dateFrom} 
            onChange={(e) => setDateFrom(e.target.value)} 
            className="filter-select date-input"
            placeholder="From"
          />
          <input 
            type="date" 
            value={dateTo} 
            onChange={(e) => setDateTo(e.target.value)} 
            className="filter-select date-input"
            placeholder="To"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Amount</th>
              <th>Payment</th>
              <th>Status</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order._id}>
                <td>
                  <code>{order._id.slice(0, 8).toUpperCase()}</code>
                </td>
                <td>
                  {typeof order.user === 'object' ? (
                    <div className="customer-info">
                      <span className="customer-name">{order.user.name}</span>
                      <span className="customer-email">{order.user.email}</span>
                    </div>
                  ) : (
                    <span className="text-muted">Guest</span>
                  )}
                </td>
                <td>
                  <div className="order-items-preview">
                    {order.items.slice(0, 2).map((item, i) => (
                      <div key={i} className="item-preview">
                        <img src={item.image} alt={item.name} />
                        <span>{item.name} × {item.quantity}</span>
                      </div>
                    ))}
                    {order.items.length > 2 && (
                      <span className="more-items">+{order.items.length - 2} more</span>
                    )}
                  </div>
                </td>
                <td>
                  <div className="amount-cell">
                    <span className="total-price">{formatMoney(order.totalPrice)}</span>
                    <span className="price-breakdown">
                      {order.items.length} items
                    </span>
                  </div>
                </td>
                <td>
                  <span className="payment-method">{order.paymentMethod}</span>
                  {order.isPaid && <CheckCircle size={14} className="paid-icon" />}
                </td>
                <td>
                  <div className="status-cell">
                    <StatusBadge status={order.status} />
                    <div className="status-flow">
                      {STATUS_FLOW.map((status, i) => (
                        <span 
                          key={status} 
                          className={`flow-step ${i < STATUS_FLOW.indexOf(order.status) ? 'completed' : i === STATUS_FLOW.indexOf(order.status) ? 'current' : ''}`}
                          title={STATUS_LABELS[status]}
                        >
                          {status.charAt(0).toUpperCase()}
                        </span>
                      ))}
                    </div>
                  </div>
                </td>
                <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                <td>
                  <div className="action-menu">
                    <button className="action-trigger"><MoreVertical size={18} /></button>
                    <div className="action-dropdown">
                      <button onClick={() => setSelectedOrder(order)} className="dropdown-item">
                        <Eye size={14} /> View Details
                      </button>
                      <hr className="dropdown-divider" />
                      {getPreviousStatus(order.status) && (
                        <button 
                          onClick={() => updateOrderStatus(order._id, getPreviousStatus(order.status)!)}
                          className="dropdown-item"
                          disabled={updatingStatus === order._id}
                        >
                          <ChevronLeft size={14} /> Move Back
                        </button>
                      )}
                      {getNextStatus(order.status) && order.status !== 'cancelled' && (
                        <button 
                          onClick={() => updateOrderStatus(order._id, getNextStatus(order.status)!)}
                          className="dropdown-item"
                          disabled={updatingStatus === order._id}
                        >
                          {order.status === 'packed' ? (
                            <>
                              <Truck size={14} /> Mark as Shipped
                            </>
                          ) : order.status === 'shipped' ? (
                            <>
                              <CheckCircle size={14} /> Mark as Delivered
                            </>
                          ) : (
                            <>
                              <ChevronRight size={14} /> Next: {STATUS_LABELS[getNextStatus(order.status)!]}
                            </>
                          )}
                        </button>
                      )}
                      {order.status !== 'cancelled' && order.status !== 'delivered' && (
                        <button 
                          onClick={() => updateOrderStatus(order._id, 'cancelled')}
                          className="dropdown-item danger"
                          disabled={updatingStatus === order._id}
                        >
                          <XCircle size={14} /> Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center">No orders found</td>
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
            <ChevronLeft size={18} />
          </button>
          <span className="page-info">Page {currentPage} of {totalPages}</span>
          <button 
            className="btn btn-secondary" 
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal-content modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Order Details</h2>
              <button className="modal-close" onClick={() => setSelectedOrder(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="order-detail-grid">
                {/* Order Info */}
                <div className="detail-section">
                  <h3>Order Information</h3>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <label>Order ID</label>
                      <div className="detail-value"><code>{selectedOrder._id}</code></div>
                    </div>
                    <div className="detail-item">
                      <label>Status</label>
                      <div className="detail-value">
                        <StatusBadge status={selectedOrder.status} />
                        <div className="status-flow">
                          {STATUS_FLOW.map((status, i) => (
                            <span 
                              key={status} 
                              className={`flow-step ${i < STATUS_FLOW.indexOf(selectedOrder.status) ? 'completed' : i === STATUS_FLOW.indexOf(selectedOrder.status) ? 'current' : ''}`}
                            >
                              {status.charAt(0).toUpperCase()}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="detail-item">
                      <label>Date</label>
                      <div className="detail-value">{new Date(selectedOrder.createdAt).toLocaleString()}</div>
                    </div>
                    <div className="detail-item">
                      <label>Payment</label>
                      <div className="detail-value">
                        {selectedOrder.paymentMethod}
                        {selectedOrder.isPaid && <CheckCircle size={14} className="paid-icon" />}
                      </div>
                    </div>
                    <div className="detail-item">
                      <label>Paid</label>
                      <div className="detail-value">{selectedOrder.isPaid ? 'Yes' + (selectedOrder.paidAt ? ` (${new Date(selectedOrder.paidAt).toLocaleString()})` : '') : 'No'}</div>
                    </div>
                    <div className="detail-item">
                      <label>Delivered</label>
                      <div className="detail-value">{selectedOrder.isDelivered ? 'Yes' + (selectedOrder.deliveredAt ? ` (${new Date(selectedOrder.deliveredAt).toLocaleString()})` : '') : 'No'}</div>
                    </div>
                  </div>
                </div>

                {/* Customer Info */}
                <div className="detail-section">
                  <h3>Customer</h3>
                  {typeof selectedOrder.user === 'object' ? (
                    <div className="detail-grid">
                      <div className="detail-item">
                        <label>Name</label>
                        <div className="detail-value">{selectedOrder.user.name}</div>
                      </div>
                      <div className="detail-item">
                        <label>Email</label>
                        <div className="detail-value">{selectedOrder.user.email}</div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-muted">Guest checkout</p>
                  )}
                </div>

                {/* Shipping Address */}
                <div className="detail-section">
                  <h3>Shipping Address</h3>
                  <div className="address-card">
                    <p>{selectedOrder.shippingAddress.fullName}</p>
                    <p>{selectedOrder.shippingAddress.address}</p>
                    <p>{selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state} {selectedOrder.shippingAddress.zipCode}</p>
                    <p>{selectedOrder.shippingAddress.country}</p>
                    <p>Phone: {selectedOrder.shippingAddress.phone}</p>
                  </div>
                </div>

                {/* Items */}
                <div className="detail-section">
                  <h3>Order Items ({selectedOrder.items.length})</h3>
                  <div className="order-items-detail">
                    {selectedOrder.items.map((item, i) => (
                      <div key={i} className="order-item-detail">
                        <img src={item.image} alt={item.name} />
                        <div className="item-info">
                          <span className="item-name">{item.name}</span>
                          <span className="item-price">{formatMoney(item.price)} × {item.quantity}</span>
                        </div>
                        <span className="item-total">{formatMoney(item.price * item.quantity)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Price Breakdown */}
                <div className="detail-section">
                  <h3>Price Breakdown</h3>
                  <div className="price-breakdown">
                    <div className="breakdown-row">
                      <span>Subtotal ({selectedOrder.items.length} items)</span>
                      <span>{formatMoney(selectedOrder.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</span>
                    </div>
                    {selectedOrder.shippingPrice > 0 && (
                      <div className="breakdown-row">
                        <span>Shipping</span>
                        <span>{formatMoney(selectedOrder.shippingPrice)}</span>
                      </div>
                    )}
                    {selectedOrder.taxPrice > 0 && (
                      <div className="breakdown-row">
                        <span>Tax</span>
                        <span>{formatMoney(selectedOrder.taxPrice)}</span>
                      </div>
                    )}
                    <div className="breakdown-row total">
                      <span>Total</span>
                      <span>{formatMoney(selectedOrder.totalPrice)}</span>
                    </div>
                  </div>
                </div>

                {/* Status Actions */}
                <div className="detail-section">
                  <h3>Update Status</h3>
                  <div className="status-actions">
                    {getPreviousStatus(selectedOrder.status) && (
                      <button 
                        className="btn btn-secondary"
                        onClick={() => updateOrderStatus(selectedOrder._id, getPreviousStatus(selectedOrder.status)!)}
                        disabled={updatingStatus === selectedOrder._id}
                      >
                        <ChevronLeft size={16} /> Move Back
                      </button>
                    )}
                    {getNextStatus(selectedOrder.status) && selectedOrder.status !== 'cancelled' && (
                      <button 
                        className="btn btn-primary"
                        onClick={() => updateOrderStatus(selectedOrder._id, getNextStatus(selectedOrder.status)!)}
                        disabled={updatingStatus === selectedOrder._id}
                      >
                        {selectedOrder.status === 'packed' ? (
                          <>
                            <Truck size={16} /> Mark as Shipped
                          </>
                        ) : selectedOrder.status === 'shipped' ? (
                          <>
                            <CheckCircle size={16} /> Mark as Delivered
                          </>
                        ) : (
                          <>
                            <ChevronRight size={16} /> Next: {STATUS_LABELS[getNextStatus(selectedOrder.status)!]}
                          </>
                        )}
                      </button>
                    )}
                    {selectedOrder.status !== 'cancelled' && selectedOrder.status !== 'delivered' && (
                      <button 
                        className="btn btn-danger"
                        onClick={() => updateOrderStatus(selectedOrder._id, 'cancelled')}
                        disabled={updatingStatus === selectedOrder._id}
                      >
                        <XCircle size={16} /> Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}