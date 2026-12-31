'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { 
  User, Package, Heart, CreditCard, Settings, 
  LogOut, ChevronRight, Edit, Bell, Shield,
  MapPin, Mail, Phone, Lock, Key, ChevronDown,
  ChevronUp, Plus, Trash2, CheckCircle
} from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/hooks/storefront/useAuth';
import { formatPrice } from '@/lib/utils';
import { orderAPI } from '@/services/api';

interface Address {
  _id: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

export default function AccountPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { user, loading: authLoading, logout, updateProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'addresses' | 'orders' | 'wishlist' | 'security'>('profile');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [addressForm, setAddressForm] = useState<Address>({
    _id: '',
    fullName: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    country: 'India',
    isDefault: false,
  });

  useEffect(() => {
    if (!user) {
      router.push('/login?redirect=/account');
      return;
    }
    setFormData({ name: user.name || '', email: user.email || '', phone: '', currentPassword: '', newPassword: '', confirmPassword: '' });
    fetchData();
  }, [user, router]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Mock data for demo
      setAddresses([
        { _id: '1', fullName: user?.name || '', phone: '9876543210', address: '123 Main St', city: 'Mumbai', state: 'Maharashtra', zipCode: '400001', country: 'India', isDefault: true },
      ]);
      const orderResponse = await orderAPI.getMine();
      setOrders(orderResponse.data.data || []);
    } catch (e) {
      console.error('Failed to fetch data:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ name: formData.name, email: formData.email });
      showToast('Profile updated', 'success');
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.newPassword !== formData.confirmPassword) {
      showToast('Passwords do not match', 'error');
      return;
    }
    if (formData.newPassword.length < 8) {
      showToast('Password must be at least 8 characters', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ password: formData.newPassword });
      showToast('Password changed', 'success');
      setFormData(prev => ({ ...prev, currentPassword: '', newPassword: '', confirmPassword: '' }));
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // In real app, call API to save address
      showToast(editingAddress ? 'Address updated' : 'Address added', 'success');
      setEditingAddress(null);
      setAddressForm({ _id: '', fullName: '', phone: '', address: '', city: '', state: '', zipCode: '', country: 'India', isDefault: false });
      fetchData();
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!confirm('Delete this address?')) return;
    try {
      // In real app, call API
      showToast('Address deleted', 'success');
      fetchData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'addresses', label: 'Addresses', icon: MapPin },
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'wishlist', label: 'Wishlist', icon: Heart },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  if (authLoading || !user) return null;

  return (
    <div className="account-page">
      <div className="account-header">
        <div className="account-avatar">
          {user.avatar ? <img src={user.avatar} alt="" /> : user.name?.charAt(0).toUpperCase() || 'U'}
        </div>
        <div className="account-info">
          <h1>{user.name}</h1>
          <p>{user.email}</p>
          <span className="member-since">Member since {new Date().getFullYear()}</span>
        </div>
      </div>

      <div className="account-layout">
        <aside className="account-sidebar">
          <nav aria-label="Account sections">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`account-nav-item ${activeTab === id ? 'active' : ''}`}
                onClick={() => setActiveTab(id as any)}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            ))}
            <div className="nav-divider" />
            <button className="account-nav-item danger" onClick={handleLogout}>
              <LogOut size={20} />
              <span>Sign Out</span>
            </button>
          </nav>
        </aside>

        <main className="account-content">
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="account-section">
              <h2>Profile Information</h2>
              <form onSubmit={handleSaveProfile} className="account-form">
                <div className="form-grid">
                  <div className="form-group">
                    <label>Full Name *</label>
                    <input type="text" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label>Email *</label>
                    <input type="email" value={formData.email} onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label>Phone</label>
                    <input type="tel" value={formData.phone} onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))} placeholder="+91 98765 43210" />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </form>

              <div className="section-divider" />
              
              <h3>Change Password</h3>
              <form onSubmit={handleChangePassword} className="account-form">
                <div className="form-grid">
                  <div className="form-group">
                    <label>Current Password</label>
                    <input type="password" value={formData.currentPassword} onChange={(e) => setFormData(prev => ({ ...prev, currentPassword: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label>New Password</label>
                    <input type="password" value={formData.newPassword} onChange={(e) => setFormData(prev => ({ ...prev, newPassword: e.target.value }))} minLength={8} required />
                  </div>
                  <div className="form-group">
                    <label>Confirm New Password</label>
                    <input type="password" value={formData.confirmPassword} onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))} required />
                  </div>
                </div>
                <button type="submit" className="btn btn-secondary" disabled={saving}>
                  {saving ? 'Updating...' : 'Change Password'}
                </button>
              </form>
            </div>
          )}

          {/* Addresses Tab */}
          {activeTab === 'addresses' && (
            <div className="account-section">
              <div className="section-header">
                <h2>Saved Addresses</h2>
                <button className="btn btn-primary" onClick={() => { setEditingAddress(null); setAddressForm({ _id: '', fullName: '', phone: '', address: '', city: '', state: '', zipCode: '', country: 'India', isDefault: false }); }}>
                  <Plus size={18} /> Add Address
                </button>
              </div>

              {addresses.length === 0 ? (
                <div className="empty-state">
                  <MapPin size={48} />
                  <h3>No addresses saved</h3>
                  <p>Add an address for faster checkout</p>
                  <button className="btn btn-primary" onClick={() => setEditingAddress(null)}>
                    <Plus size={18} /> Add Address
                  </button>
                </div>
              ) : (
                <div className="addresses-grid">
                  {addresses.map((addr) => (
                    <div key={addr._id} className="address-card">
                      <div className="address-header">
                        <div className="address-type">
                          {addr.isDefault && <span className="default-badge">Default</span>}
                        </div>
                        <div className="address-actions">
                          <button className="action-btn" onClick={() => { setEditingAddress(addr); setAddressForm(addr); }}>
                            <Edit size={16} />
                          </button>
                          <button className="action-btn danger" onClick={() => handleDeleteAddress(addr._id)}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      <div className="address-body">
                        <strong>{addr.fullName}</strong>
                        <p>{addr.phone}</p>
                        <p>{addr.address}</p>
                        <p>{addr.city}, {addr.state} {addr.zipCode}</p>
                        <p>{addr.country}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Address Form Modal */}
              {editingAddress !== null || addressForm.fullName && (
                <div className="modal-overlay" onClick={() => { setEditingAddress(null); setAddressForm({ _id: '', fullName: '', phone: '', address: '', city: '', state: '', zipCode: '', country: 'India', isDefault: false }); }}>
                  <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-header">
                      <h2>{editingAddress ? 'Edit Address' : 'Add New Address'}</h2>
                      <button className="modal-close" onClick={() => { setEditingAddress(null); setAddressForm({ _id: '', fullName: '', phone: '', address: '', city: '', state: '', zipCode: '', country: 'India', isDefault: false }); }}>×</button>
                    </div>
                    <form onSubmit={handleAddressSubmit} className="modal-form">
                      <div className="form-grid">
                        <div className="form-group"><label>Full Name *</label><input type="text" value={addressForm.fullName} onChange={(e) => setAddressForm(prev => ({ ...prev, fullName: e.target.value }))} required /></div>
                        <div className="form-group"><label>Phone *</label><input type="tel" value={addressForm.phone} onChange={(e) => setAddressForm(prev => ({ ...prev, phone: e.target.value }))} required /></div>
                        <div className="form-group full-width"><label>Address *</label><textarea value={addressForm.address} onChange={(e) => setAddressForm(prev => ({ ...prev, address: e.target.value }))} rows={2} required /></div>
                        <div className="form-group"><label>City *</label><input type="text" value={addressForm.city} onChange={(e) => setAddressForm(prev => ({ ...prev, city: e.target.value }))} required /></div>
                        <div className="form-group"><label>State *</label><select value={addressForm.state} onChange={(e) => setAddressForm(prev => ({ ...prev, state: e.target.value }))} required><option value="">Select</option>{INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
                        <div className="form-group"><label>PIN Code *</label><input type="text" value={addressForm.zipCode} onChange={(e) => setAddressForm(prev => ({ ...prev, zipCode: e.target.value }))} maxLength={6} required /></div>
                        <div className="form-group"><label>Country</label><select value={addressForm.country} onChange={(e) => setAddressForm(prev => ({ ...prev, country: e.target.value }))}><option value="India">India</option></select></div>
                        <div className="form-group checkbox-group"><label className="checkbox-label"><input type="checkbox" checked={addressForm.isDefault} onChange={(e) => setAddressForm(prev => ({ ...prev, isDefault: e.target.checked }))} /><span>Set as default</span></label></div>
                      </div>
                      <div className="form-actions">
                        <button type="button" className="btn btn-secondary" onClick={() => { setEditingAddress(null); setAddressForm({ _id: '', fullName: '', phone: '', address: '', city: '', state: '', zipCode: '', country: 'India', isDefault: false }); }}>Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : (editingAddress ? 'Update' : 'Add')}</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Orders Tab */}
          {activeTab === 'orders' && (
            <div className="account-section">
              <h2>Order History</h2>
              {loading ? (
                <div className="loading-orders">Loading...</div>
              ) : orders.length === 0 ? (
                <div className="empty-state">
                  <Package size={48} />
                  <h3>No orders yet</h3>
                  <p>Your order history will appear here</p>
                  <a href="/products" className="btn btn-primary">Start Shopping</a>
                </div>
              ) : (
                <div className="orders-list">
                  {orders.map((order) => (
                    <motion.div key={order._id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="order-card">
                      <div className="order-header">
                        <div>
                          <span className="order-id">#{order._id.slice(0, 8).toUpperCase()}</span>
                          <span className="order-date">{new Date(order.createdAt).toLocaleDateString()}</span>
                        </div>
                        <span className={`order-status ${order.status}`}>{order.status}</span>
                      </div>
                      <div className="order-items-preview">
                        {order.items.slice(0, 3).map((item: any, i: number) => (
                          <div key={i} className="order-item-mini">
                            <ProductImage src={item.image} alt={item.name} width={50} height={50} sizes="50px" />
                            <span>{item.name} × {item.quantity}</span>
                          </div>
                        ))}
                        {order.items.length > 3 && <span className="more-items">+{order.items.length - 3} more</span>}
                      </div>
                      <div className="order-footer">
                        <span className="order-total">{formatPrice(order.totalPrice)}</span>
                        <a href={`/orders/${order._id}`} className="btn btn-secondary btn-sm">View Details</a>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Wishlist Tab */}
          {activeTab === 'wishlist' && (
            <div className="account-section">
              <h2>Wishlist</h2>
              <div className="empty-state">
                <Heart size={48} />
                <h3>Your wishlist is empty</h3>
                <p>Save items you love for later</p>
                <a href="/products" className="btn btn-primary">Start Shopping</a>
              </div>
            </div>
          )}

          {/* Security Tab */}
          {activeTab === 'security' && (
            <div className="account-section">
              <h2>Security Settings</h2>
              
              <div className="security-options">
                <div className="security-card">
                  <div className="security-icon"><Lock size={24} /></div>
                  <div>
                    <h3>Two-Factor Authentication</h3>
                    <p>Add an extra layer of security to your account</p>
                  </div>
                  <button className="btn btn-secondary" disabled>Enable 2FA</button>
                </div>

                <div className="security-card">
                  <div className="security-icon"><Key size={24} /></div>
                  <div>
                    <h3>Password</h3>
                    <p>Last changed: Never</p>
                  </div>
                  <button className="btn btn-secondary">Change Password</button>
                </div>

                <div className="security-card">
                  <div className="security-icon"><Shield size={24} /></div>
                  <div>
                    <h3>Login Activity</h3>
                    <p>View recent login sessions</p>
                  </div>
                  <button className="btn btn-secondary">View Sessions</button>
                </div>

                <div className="security-card">
                  <div className="security-icon"><Bell size={24} /></div>
                  <div>
                    <h3>Notifications</h3>
                    <p>Manage email and push notifications</p>
                  </div>
                  <button className="btn btn-secondary">Preferences</button>
                </div>
              </div>

              <div className="section-divider" />
              
              <div className="danger-zone">
                <h3>Danger Zone</h3>
                <p>Irreversible actions</p>
                <button className="btn btn-danger">Delete Account</button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

// Need INDIAN_STATES
const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh',
  'Chandigarh', 'Dadra and Nagar Haveli', 'Daman and Diu', 'Lakshadweep', 'Puducherry',
];