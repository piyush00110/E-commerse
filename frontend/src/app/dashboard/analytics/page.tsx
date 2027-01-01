'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { 
  TrendingUp, TrendingDown, ShoppingBag, Users, 
  DollarSign, Eye, Clock, RefreshCw,
  ChevronLeft, ChevronRight, Download
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  Legend,
} from 'recharts';

interface AnalyticsData {
  overview: {
    total_revenue: number;
    total_orders: number;
    total_customers: number;
    avg_order_value: number;
    conversion_rate: number;
    revenue_change: number;
    orders_change: number;
    customers_change: number;
    aov_change: number;
  };
  revenue_chart: Array<{ date: string; revenue: number; orders: number }>;
  top_products: Array<{ name: string; revenue: number; quantity: number; orders: number }>;
  top_categories: Array<{ name: string; revenue: number; orders: number }>;
  traffic_sources: Array<{ source: string; visitors: number; conversion: number }>;
  recent_orders: Array<any>;
  currency: string;
}

export default function DashboardAnalytics() {
  const { showToast } = useToast();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d');

  useEffect(() => {
    fetchAnalytics();
  }, [timeRange]);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      // Mock data for demo - in real app, call analytics API
      setData({
        overview: {
          total_revenue: 125430,
          total_orders: 342,
          total_customers: 128,
          avg_order_value: 366.75,
          conversion_rate: 3.2,
          revenue_change: 12.5,
          orders_change: 8.2,
          customers_change: 15.3,
          aov_change: 4.1,
        },
        revenue_chart: Array.from({ length: 30 }, (_, i) => ({
          date: new Date(Date.now() - (29 - i) * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          revenue: Math.floor(Math.random() * 5000) + 1000,
          orders: Math.floor(Math.random() * 20) + 5,
        })),
        top_products: [
          { name: 'Wireless Headphones', revenue: 45000, quantity: 120, orders: 95 },
          { name: 'Smart Watch', revenue: 38000, quantity: 45, orders: 42 },
          { name: 'Running Shoes', revenue: 32000, quantity: 85, orders: 78 },
          { name: 'Cotton T-Shirt', revenue: 18000, quantity: 200, orders: 180 },
          { name: 'Coffee Mug Set', revenue: 12000, quantity: 60, orders: 55 },
        ],
        top_categories: [
          { name: 'Electronics', revenue: 85000, orders: 150 },
          { name: 'Fashion', revenue: 52000, orders: 220 },
          { name: 'Sports', revenue: 35000, orders: 95 },
          { name: 'Home', revenue: 18000, orders: 65 },
        ],
        traffic_sources: [
          { source: 'Direct', visitors: 5200, conversion: 4.2 },
          { source: 'Organic Search', visitors: 3800, conversion: 3.8 },
          { source: 'Social Media', visitors: 2100, conversion: 2.5 },
          { source: 'Email', visitors: 1500, conversion: 5.1 },
          { source: 'Referral', visitors: 800, conversion: 3.2 },
        ],
        recent_orders: [],
        currency: 'INR',
      });
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

  if (loading) return <Skeletons rows={6} />;

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Analytics</h1>
          <p>Track your store&apos;s performance and growth</p>
        </div>
        <div className="header-actions">
          <select value={timeRange} onChange={(e) => setTimeRange(e.target as any)} className="filter-select">
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="1y">Last Year</option>
          </select>
          <button className="btn btn-secondary">
            <Download size={18} /> Export
          </button>
        </div>
      </div>

      {/* Overview Stats */}
      <div className="stats-grid">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0 }} className="stat-card">
          <div className="stat-icon bg-blue-100 dark:bg-blue-900/30 text-blue-600">
            <DollarSign size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{formatMoney(data!.overview.total_revenue, data!.currency)}</div>
            <div className="stat-label">Total Revenue</div>
            <div className="stat-change positive">
              <TrendingUp size={14} />
              <span>{data!.overview.revenue_change}%</span>
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="stat-card">
          <div className="stat-icon bg-green-100 dark:bg-green-900/30 text-green-600">
            <ShoppingBag size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{data!.overview.total_orders.toLocaleString()}</div>
            <div className="stat-label">Total Orders</div>
            <div className="stat-change positive">
              <TrendingUp size={14} />
              <span>{data!.overview.orders_change}%</span>
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card">
          <div className="stat-icon bg-purple-100 dark:bg-purple-900/30 text-purple-600">
            <Users size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{data!.overview.total_customers.toLocaleString()}</div>
            <div className="stat-label">Customers</div>
            <div className="stat-change positive">
              <TrendingUp size={14} />
              <span>{data!.overview.customers_change}%</span>
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="stat-card">
          <div className="stat-icon bg-orange-100 dark:bg-orange-900/30 text-orange-600">
            <DollarSign size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{formatMoney(data!.overview.avg_order_value, data!.currency)}</div>
            <div className="stat-label">Avg Order Value</div>
            <div className="stat-change positive">
              <TrendingUp size={14} />
              <span>{data!.overview.aov_change}%</span>
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="stat-card">
          <div className="stat-icon bg-teal-100 dark:bg-teal-900/30 text-teal-600">
            <Eye size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{data!.overview.conversion_rate}%</div>
            <div className="stat-label">Conversion Rate</div>
            <div className="stat-change neutral">
              <Clock size={14} />
              <span>vs last period</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Charts Row */}
      <div className="charts-grid">
        {/* Revenue Trend */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="chart-card" style={{ gridColumn: 'span 2' }}>
          <div className="chart-header">
            <h3>Revenue & Orders Trend</h3>
            <div className="chart-legend">
              <span className="legend-item"><span className="legend-color" style={{ background: '#3b82f6' }} /> Revenue</span>
              <span className="legend-item"><span className="legend-color" style={{ background: '#10b981' }} /> Orders</span>
            </div>
          </div>
          <div className="chart-container" style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data!.revenue_chart} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis yAxisId="left" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} tickFormatter={(v) => formatMoney(v, data!.currency).replace(/[₹$]/, '')} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px' }}
                  formatter={(value: number, name: string) => [
                    name === 'revenue' ? formatMoney(value, data!.currency) : value,
                    name === 'revenue' ? 'Revenue' : 'Orders'
                  ]}
                />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} dot={false} name="Revenue" />
                <Line yAxisId="right" type="monotone" dataKey="orders" stroke="#10b981" strokeWidth={2} dot={false} name="Orders" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Conversion Rate */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="chart-card">
          <div className="chart-header">
            <h3>Conversion Rate</h3>
          </div>
          <div className="chart-container" style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data!.revenue_chart} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="conversionGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="conversion" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#conversionGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Second Row Charts */}
      <div className="charts-grid">
        {/* Top Products */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="chart-card" style={{ gridColumn: 'span 2' }}>
          <div className="chart-header">
            <h3>Top Products by Revenue</h3>
          </div>
          <div className="chart-container" style={{ height: 350 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data!.top_products} layout="vertical" margin={{ top: 10, right: 30, left: 100, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                <XAxis type="number" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} tickFormatter={(v) => formatMoney(v, data!.currency).replace(/[₹$]/, '')} />
                <YAxis type="category" dataKey="name" tick={{ fill: 'var(--text)', fontSize: 11 }} width={100} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px' }} formatter={(v: number) => [formatMoney(v, data!.currency), 'Revenue']} />
                <Bar dataKey="revenue" fill="#3b82f6" radius={[0, 4, 4, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Category Distribution */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="chart-card">
          <div className="chart-header">
            <h3>Revenue by Category</h3>
          </div>
          <div className="chart-container" style={{ height: 350 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data!.top_categories}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="revenue"
                  nameKey="name"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {data!.top_categories.map((_, i) => (
                    <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px' }} formatter={(v: number) => [formatMoney(v, data!.currency), 'Revenue']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Tables Row */}
      <div className="charts-grid">
        {/* Traffic Sources */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="chart-card">
          <div className="chart-header">
            <h3>Traffic Sources</h3>
          </div>
          <div className="table-container" style={{ maxHeight: 350, overflow: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Visitors</th>
                  <th>Conversion</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {data!.traffic_sources.map((source, i) => (
                  <tr key={source.source}>
                    <td>
                      <div className="source-cell">
                        <span className="source-dot" style={{ background: COLORS[i % COLORS.length] }} />
                        <span>{source.source}</span>
                      </div>
                    </td>
                    <td>{source.visitors.toLocaleString()}</td>
                    <td>{source.conversion}%</td>
                    <td>
                      <div className="traffic-bar">
                        <div style={{ width: `${(source.visitors / data!.traffic_sources[0].visitors) * 100}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* Top Categories Table */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="chart-card">
          <div className="chart-header">
            <h3>Category Performance</h3>
          </div>
          <div className="table-container" style={{ maxHeight: 350, overflow: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Revenue</th>
                  <th>Orders</th>
                  <th>Avg Order</th>
                </tr>
              </thead>
              <tbody>
                {data!.top_categories.map((cat, i) => (
                  <tr key={cat.name}>
                    <td>
                      <div className="category-cell">
                        <span className="category-dot" style={{ background: COLORS[i % COLORS.length] }} />
                        <span>{cat.name}</span>
                      </div>
                    </td>
                    <td>{formatMoney(cat.revenue, data!.currency)}</td>
                    <td>{cat.orders}</td>
                    <td>{formatMoney(cat.revenue / cat.orders, data!.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      </div>
    </div>
  );
}