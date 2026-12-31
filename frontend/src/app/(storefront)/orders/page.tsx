'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
  Package, Truck, CheckCircle, XCircle, Clock, 
  ChevronRight, Eye, Download, RotateCcw,
  AlertCircle, Shield
} from 'lucide-react';
import { useAuth } from '@/hooks/storefront/useAuth';
import { orderAPI } from '@/services/api';
import { formatPrice } from '@/lib/utils';
import { ProductImage } from '@/components/ProductImage';

interface Order {
  _id: string;
  user: string;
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

const STATUS_FLOW = ['pending', 'processing', 'packed', 'shipped', 'delivered'];
const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  processing: 'Processing',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!user) return;
    fetchOrders();
  }, [user]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await orderAPI.getMine();
      setOrders(response.data.data || []);
    } catch (e) {
      console.error('Failed to fetch orders:', e);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'delivered': return <CheckCircle size={20} className="status-delivered" />;
      case 'cancelled': return <XCircle size={20} className="status-cancelled" />;
      case 'shipped': return <Truck size={20} className="status-shipped" />;
      case 'packed': return <Package size={20} className="status-packed" />;
      case 'processing': return <AlertCircle size={20} className="status-processing" />;
      default: return <Clock size={20} className="status-pending" />;
    }
  };

  if (authLoading || !user) return null;

  return (
    <div className="orders-page">
      <div className="page-header">
        <h1>My Orders</h1>
        <p>Track and manage your orders</p>
      </div>

      {loading ? (
        <div className="loading-orders">
          {[1, 2, 3].map(i => <div key={i} className="order-skeleton" />)}
        </div>
      ) : orders.length === 0 ? (
        <div className="empty-state">
          <Package size={64} />
          <h2>No Orders Yet</h2>
          <p>When you place an order, it will appear here.</p>
          <Link href="/products" className="btn btn-primary">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <motion.article
              key={order._id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="order-card"
            >
              <div className="order-header">
                <div className="order-meta">
                  <span className="order-id">Order #{order._id.slice(0, 8).toUpperCase()}</span>
                  <span className="order-date">{new Date(order.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                </div>
                <div className="order-status-badge">
                  {getStatusIcon(order.status)}
                  <span className={`status-text ${order.status}`}>{STATUS_LABELS[order.status]}</span>
                </div>
              </div>

              {/* Status Timeline */}
              <div className="order-timeline">
                {STATUS_FLOW.map((status, i) => (
                  <div key={status} className={`timeline-step ${i < STATUS_FLOW.indexOf(order.status) ? 'completed' : i === STATUS_FLOW.indexOf(order.status) ? 'current' : ''}`}>
                    <div className="timeline-dot" />
                    <div className="timeline-line" />
                    <span className="timeline-label">{STATUS_LABELS[status]}</span>
                  </div>
                ))}
              </div>

              <div className="order-items">
                {order.items.map((item, i) => (
                  <Link key={i} href={`/products/${item.product}`} className="order-item-link">
                    <ProductImage src={item.image} alt={item.name} width={80} height={80} sizes="80px" className="order-item-image" />
                    <div className="order-item-details">
                      <span className="order-item-name">{item.name}</span>
                      <span className="order-item-qty">Qty: {item.quantity}</span>
                    </div>
                    <span className="order-item-price">{formatPrice(item.price * item.quantity)}</span>
                  </Link>
                ))}
              </div>

              <div className="order-summary">
                <div className="summary-row">
                  <span>Subtotal</span>
                  <span>{formatPrice(order.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</span>
                </div>
                <div className="summary-row">
                  <span>Shipping</span>
                  <span>{order.shippingPrice === 0 ? 'Free' : formatPrice(order.shippingPrice)}</span>
                </div>
                <div className="summary-row">
                  <span>Tax</span>
                  <span>{formatPrice(order.taxPrice)}</span>
                </div>
                <div className="summary-row total">
                  <span>Total</span>
                  <span>{formatPrice(order.totalPrice)}</span>
                </div>
              </div>

              <div className="order-actions">
                <button 
                  className="btn btn-secondary"
                  onClick={() => setSelectedOrder(order)}
                >
                  <Eye size={18} /> View Details
                </button>
                {order.status === 'delivered' && (
                  <button className="btn btn-secondary">
                    <RotateCcw size={18} /> Reorder
                  </button>
                )}
                {order.status === 'delivered' && (
                  <button className="btn btn-secondary">
                    <Download size={18} /> Invoice
                  </button>
                )}
              </div>
            </motion.article>
          ))}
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
                    <div className="detail-item"><label>Order ID</label><div className="detail-value"><code>{selectedOrder._id}</code></div></div>
                    <div className="detail-item"><label>Date</label><div className="detail-value">{new Date(selectedOrder.createdAt).toLocaleString()}</div></div>
                    <div className="detail-item"><label>Status</label><div className="detail-value"><span className={`status-text ${selectedOrder.status}`}>{getStatusIcon(selectedOrder.status)} {STATUS_LABELS[selectedOrder.status]}</span></div></div>
                    <div className="detail-item"><label>Payment</label><div className="detail-value">{selectedOrder.paymentMethod} {selectedOrder.isPaid && <CheckCircle size={16} className="paid" />}</div></div>
                  </div>
                </div>

                {/* Status Timeline */}
                <div className="detail-section">
                  <h3>Order Timeline</h3>
                  <div className="timeline-vertical">
                    {STATUS_FLOW.map((status, i) => (
                      <div key={status} className={`timeline-item ${i < STATUS_FLOW.indexOf(selectedOrder.status) ? 'completed' : i === STATUS_FLOW.indexOf(selectedOrder.status) ? 'current' : ''}`}>
                        <div className="timeline-marker">
                          <div className="timeline-dot" />
                        </div>
                        <div className="timeline-content">
                          <span className="timeline-status">{STATUS_LABELS[status]}</span>
                          <span className="timeline-time">
                            {i < STATUS_FLOW.indexOf(selectedOrder.status) ? 'Completed' : i === STATUS_FLOW.indexOf(selectedOrder.status) ? 'In Progress' : 'Pending'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Shipping Address */}
                <div className="detail-section">
                  <h3>Shipping Address</h3>
                  <div className="address-card">
                    <p><strong>{selectedOrder.shippingAddress.fullName}</strong></p>
                    <p>{selectedOrder.shippingAddress.address}</p>
                    <p>{selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state} {selectedOrder.shippingAddress.zipCode}</p>
                    <p>{selectedOrder.shippingAddress.country}</p>
                    <p>Phone: {selectedOrder.shippingAddress.phone}</p>
                  </div>
                </div>

                {/* Items */}
                <div className="detail-section">
                  <h3>Items ({selectedOrder.items.length})</h3>
                  <div className="order-items-detail">
                    {selectedOrder.items.map((item, i) => (
                      <div key={i} className="order-item-detail">
                        <ProductImage src={item.image} alt={item.name} width={80} height={80} sizes="80px" />
                        <div className="item-info">
                          <Link href={`/products/${item.product}`} className="item-name">{item.name}</Link>
                          <span className="item-qty">Qty: {item.quantity}</span>
                          <span className="item-price">{formatPrice(item.price)} each</span>
                        </div>
                        <span className="item-total">{formatPrice(item.price * item.quantity)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Price Breakdown */}
                <div className="detail-section">
                  <h3>Price Breakdown</h3>
                  <div className="price-breakdown">
                    <div className="breakdown-row"><span>Subtotal ({selectedOrder.items.length} items)</span><span>{formatPrice(selectedOrder.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</span></div>
                    {selectedOrder.shippingPrice > 0 && <div className="breakdown-row"><span>Shipping</span><span>{formatPrice(selectedOrder.shippingPrice)}</span></div>}
                    <div className="breakdown-row"><span>Tax</span><span>{formatPrice(selectedOrder.taxPrice)}</span></div>
                    <div className="breakdown-row total"><span>Total Paid</span><span>{formatPrice(selectedOrder.totalPrice)}</span></div>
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