'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { 
  CreditCard, Truck, Shield, RotateCcw, User, 
  Mail, MapPin, Phone, Lock, ChevronRight,
  CheckCircle, XCircle, AlertCircle, Radio
} from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/hooks/storefront/useAuth';
import { useCart } from '@/hooks/storefront/useCart';
import { formatPrice } from '@/lib/utils';
import { ProductImage } from '@/components/ProductImage';

interface Address {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh',
  'Chandigarh', 'Dadra and Nagar Haveli', 'Daman and Diu', 'Lakshadweep', 'Puducherry',
];

const PAYMENT_METHODS = [
  { id: 'razorpay', name: 'Razorpay (UPI, Cards, Net Banking)', icon: CreditCard, description: 'Pay securely with UPI, Credit/Debit Cards, Net Banking, Wallets' },
  { id: 'cod', name: 'Cash on Delivery (COD)', icon: Truck, description: 'Pay when your order arrives at your doorstep' },
];

export default function CheckoutPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { user } = useAuth();
  const { cart, cartCount, clearCart, refreshCart } = useCart();
  const [step, setStep] = useState(1); // 1: Address, 2: Payment, 3: Review
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<'razorpay' | 'cod'>('razorpay');
  const [formData, setFormData] = useState<Address>({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    country: 'India',
  });
  const [errors, setErrors] = useState<Partial<Address>>({});
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);

  useEffect(() => {
    if (!user) {
      router.push('/login?redirect=/checkout');
      return;
    }
    if (!cart?.items?.length) {
      router.push('/cart');
      return;
    }
    // Load saved addresses from user profile
    fetchSavedAddresses();
  }, [user, cart, router]);

  const fetchSavedAddresses = async () => {
    // In real app, fetch from API
    // For demo, use mock data
    if (user) {
      setSavedAddresses([
        { fullName: user.name || '', email: user.email || '', phone: '', address: '', city: '', state: '', zipCode: '', country: 'India' },
      ]);
    }
  };

  const validateStep1 = () => {
    const newErrors: Partial<Address> = {};
    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    else if (!/^\+?[0-9]{10,15}$/.test(formData.phone.replace(/\s/g, ''))) newErrors.phone = 'Invalid phone number';
    if (!formData.address.trim()) newErrors.address = 'Address is required';
    if (!formData.city.trim()) newErrors.city = 'City is required';
    if (!formData.state) newErrors.state = 'State is required';
    if (!formData.zipCode.trim()) newErrors.zipCode = 'PIN code is required';
    else if (!/^[0-9]{6}$/.test(formData.zipCode)) newErrors.zipCode = 'Invalid PIN code (6 digits)';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (step === 1) {
      if (validateStep1()) {
        setStep(2);
      }
      return;
    }

    if (step === 2) {
      setStep(3);
      return;
    }

    if (step === 3) {
      await placeOrder();
    }
  };

  const placeOrder = async () => {
    setProcessing(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shippingAddress: formData,
          paymentMethod: selectedPayment,
          paymentData: selectedPayment === 'razorpay' ? {} : null,
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'Order failed');
      }

      if (selectedPayment === 'razorpay' && data.razorpayOrderId) {
        // Redirect to Razorpay payment
        const razorpayOptions = {
          key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_key',
          amount: data.amount,
          currency: 'INR',
          name: 'ShopSmart',
          description: 'Order Payment',
          order_id: data.razorpayOrderId,
          handler: async (response: any) => {
            // Verify payment
            await fetch('/api/orders/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: data.orderId,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              }),
            });
            router.push(`/order-confirmation/${data.orderId}`);
          },
          prefill: { name: formData.fullName, email: formData.email, contact: formData.phone },
          theme: { color: '#141414' },
        };
        // In real app: const rzp = new Razorpay(razorpayOptions); rzp.open();
        // For demo, simulate success
        showToast('Payment successful!', 'success');
        await clearCart();
        router.push(`/order-confirmation/${data.orderId}`);
      } else {
        // COD order
        showToast('Order placed successfully!', 'success');
        await clearCart();
        router.push(`/order-confirmation/${data.orderId}`);
      }
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const goBack = () => setStep(step - 1);
  const goNext = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2) setStep(3);
  };

  const subtotal = cart?.items.reduce((sum, item) => sum + item.price * item.quantity, 0) || 0;
  const shipping = subtotal >= 499 ? 0 : 99;
  const total = subtotal + shipping;

  if (!user || !cart?.items?.length) return null;

  return (
    <div className="checkout-page">
      {/* Progress Steps */}
      <div className="checkout-progress">
        {[
          { num: 1, label: 'Shipping', icon: Truck },
          { num: 2, label: 'Payment', icon: CreditCard },
          { num: 3, label: 'Review', icon: Shield },
        ].map((s) => (
          <div key={s.num} className={`progress-step ${step >= s.num ? 'active' : ''} ${step > s.num ? 'completed' : ''}`}>
            <div className="step-circle">
              {step > s.num ? <CheckCircle size={16} /> : <span>{s.num}</span>}
            </div>
            <span className="step-label">{s.label}</span>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="checkout-form">
        {/* Step 1: Shipping Address */}
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="checkout-step"
            >
              <h2>Shipping Address</h2>
              
              {savedAddresses.length > 0 && (
                <div className="saved-addresses">
                  <h3>Saved Addresses</h3>
                  <div className="address-cards">
                    {savedAddresses.map((addr, i) => (
                      <label key={i} className="address-card">
                        <input type="radio" name="savedAddress" onChange={() => setFormData(addr)} />
                        <div className="address-preview">
                          <strong>{addr.fullName}</strong>
                          <p>{addr.address}, {addr.city}, {addr.state} {addr.zipCode}</p>
                          <p>{addr.phone} | {addr.email}</p>
                        </div>
                      </label>
                    ))}
                    <label className="address-card new-address">
                      <input type="radio" name="savedAddress" onChange={() => setFormData({ fullName: '', email: '', phone: '', address: '', city: '', state: '', zipCode: '', country: 'India' })} />
                      <div className="address-preview new">
                        <Plus size={20} />
                        <span>Add New Address</span>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              <div className="form-grid">
                <div className="form-group">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                    placeholder="John Doe"
                    error={errors.fullName}
                  />
                  {errors.fullName && <span className="error-text">{errors.fullName}</span>}
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="john@example.com"
                    error={errors.email}
                  />
                  {errors.email && <span className="error-text">{errors.email}</span>}
                </div>
                <div className="form-group">
                  <label>Phone *</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    error={errors.phone}
                  />
                  {errors.phone && <span className="error-text">{errors.phone}</span>}
                </div>
                <div className="form-group full-width">
                  <label>Address *</label>
                  <textarea
                    value={formData.address}
                    onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                    placeholder="House/Flat No., Building, Street, Area"
                    rows={2}
                    error={errors.address}
                  />
                  {errors.address && <span className="error-text">{errors.address}</span>}
                </div>
                <div className="form-group">
                  <label>City *</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))}
                    placeholder="Mumbai"
                    error={errors.city}
                  />
                  {errors.city && <span className="error-text">{errors.city}</span>}
                </div>
                <div className="form-group">
                  <label>State *</label>
                  <select
                    value={formData.state}
                    onChange={(e) => setFormData(prev => ({ ...prev, state: e.target.value }))}
                    error={errors.state}
                  >
                    <option value="">Select State</option>
                    {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  {errors.state && <span className="error-text">{errors.state}</span>}
                </div>
                <div className="form-group">
                  <label>PIN Code *</label>
                  <input
                    type="text"
                    value={formData.zipCode}
                    onChange={(e) => setFormData(prev => ({ ...prev, zipCode: e.target.value }))}
                    placeholder="400001"
                    maxLength={6}
                    error={errors.zipCode}
                  />
                  {errors.zipCode && <span className="error-text">{errors.zipCode}</span>}
                </div>
                <div className="form-group">
                  <label>Country</label>
                  <select
                    value={formData.country}
                    onChange={(e) => setFormData(prev => ({ ...prev, country: e.target.value }))}
                  >
                    <option value="India">India</option>
                  </select>
                </div>
              </div>

              <div className="step-actions">
                <button type="button" className="btn btn-secondary" onClick={goBack} disabled={step === 1}>
                  <ChevronRight size={18} className="rotate-180" />
                  Back
                </button>
                <button type="submit" className="btn btn-primary">
                  Continue to Payment
                  <ChevronRight size={18} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Step 2: Payment */}
        <AnimatePresence mode="wait">
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="checkout-step"
            >
              <h2>Payment Method</h2>
              
              <div className="payment-methods">
                {PAYMENT_METHODS.map((method) => (
                  <label key={method.id} className={`payment-method ${selectedPayment === method.id ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="payment"
                      value={method.id}
                      checked={selectedPayment === method.id}
                      onChange={() => setSelectedPayment(method.id)}
                    />
                    <div className="payment-method-content">
                      <div className="payment-icon">
                        <method.icon size={28} />
                      </div>
                      <div className="payment-info">
                        <span className="payment-name">{method.name}</span>
                        <span className="payment-desc">{method.description}</span>
                      </div>
                      <div className="payment-radio">
                        <Radio size={20} />
                      </div>
                    </div>
                  </label>
                ))}
              </div>

              <div className="step-actions">
                <button type="button" className="btn btn-secondary" onClick={goBack}>
                  <ChevronRight size={18} className="rotate-180" />
                  Back
                </button>
                <button type="submit" className="btn btn-primary">
                  Continue to Review
                  <ChevronRight size={18} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Step 3: Review */}
        <AnimatePresence mode="wait">
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="checkout-step"
            >
              <h2>Review Order</h2>

              {/* Address Summary */}
              <div className="review-section">
                <h3>
                  <MapPin size={18} />
                  Shipping Address
                </h3>
                <p className="address-summary">
                  {formData.fullName}<br />
                  {formData.address}<br />
                  {formData.city}, {formData.state} {formData.zipCode}<br />
                  {formData.country}<br />
                  Phone: {formData.phone}<br />
                  Email: {formData.email}
                </p>
                <button type="button" className="edit-link" onClick={() => setStep(1)}>
                  <ChevronRight size={14} className="rotate-180" />
                  Edit Address
                </button>
              </div>

              {/* Payment Summary */}
              <div className="review-section">
                <h3>
                  <CreditCard size={18} />
                  Payment Method
                </h3>
                <p className="payment-summary">
                  {PAYMENT_METHODS.find(m => m.id === selectedPayment)?.name}
                </p>
                <button type="button" className="edit-link" onClick={() => setStep(2)}>
                  <ChevronRight size={14} className="rotate-180" />
                  Change Payment
                </button>
              </div>

              {/* Order Items */}
              <div className="review-section">
                <h3>Order Items ({cartCount})</h3>
                <div className="review-items">
                  {cart?.items.map((item, i) => (
                    <div key={i} className="review-item">
                      <ProductImage src={item.image} alt={item.name} width={60} height={60} sizes="60px" />
                      <div className="review-item-info">
                        <span>{item.name}</span>
                        <span>Qty: {item.quantity}</span>
                      </div>
                      <span>{formatPrice(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Price Summary */}
              <div className="review-summary">
                <h3>Price Summary</h3>
                <div className="summary-lines">
                  <div className="summary-line"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
                  <div className="summary-line"><span>Shipping</span><span>{shipping === 0 ? 'Free' : formatPrice(shipping)}</span></div>
                  <div className="summary-line total"><span>Total</span><span>{formatPrice(total)}</span></div>
                </div>
              </div>

              <div className="step-actions">
                <button type="button" className="btn btn-secondary" onClick={goBack}>
                  <ChevronRight size={18} className="rotate-180" />
                  Back
                </button>
                <button type="submit" className="btn btn-primary btn-lg" disabled={processing}>
                  {processing ? 'Processing...' : selectedPayment === 'cod' ? 'Place Order' : 'Pay Now'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </div>
  );
}