'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { productAPI, categoryAPI } from '@/services/api';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { 
  Plus, Search, Filter, MoreVertical, Edit, Trash2, Eye,
  Copy, Archive, Tag, ChevronDown, ChevronUp,
  Image, Box, AlertCircle, CheckCircle
} from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';

type ProductCategory = string | { _id?: string; id?: string; name?: string; slug?: string };

interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  comparePrice?: number;
  images: string[];
  category: ProductCategory;
  countInStock: number;
  rating: number;
  numReviews: number;
  isFeatured: boolean;
  createdAt: string;
}

interface ProductForm {
  name: string;
  description: string;
  price: number;
  comparePrice: number;
  images: string[];
  category: string;
  countInStock: number;
  isFeatured: boolean;
}

interface Category {
  _id: string;
  name: string;
  slug: string;
}

const categoryName = (category: ProductCategory | null | undefined): string => {
  if (!category) return '';
  if (typeof category === 'string') return category;
  return category.name || '';
};

const categoryValue = (category: ProductCategory | null | undefined): string => {
  if (!category) return '';
  if (typeof category === 'string') return category;
  return category._id || category.id || category.slug || '';
};

export default function DashboardProducts() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in-stock' | 'low-stock' | 'out-of-stock'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [modalState, setModalState] = useState<{
    type: 'create' | 'edit' | 'delete' | 'duplicate' | 'view' | null;
    product: Product | null;
  }>({ type: null, product: null });
  const [formData, setFormData] = useState<ProductForm>({
    name: '',
    description: '',
    price: 0,
    comparePrice: 0,
    images: [],
    category: '',
    countInStock: 0,
    isFeatured: false,
  });
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [search, categoryFilter, stockFilter, currentPage]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page: currentPage,
        limit: 20,
        sort: '-createdAt',
      };
      if (search) params.search = search;
      if (categoryFilter !== 'all') params.category = categoryFilter;
      if (stockFilter === 'in-stock') params.minStock = 1;
      if (stockFilter === 'out-of-stock') params.maxStock = 0;
      if (stockFilter === 'low-stock') params.maxStock = 10;

      const response = await productAPI.getAll(params);
      setProducts(response.data.data);
      setTotalPages(response.data.pagination?.pages || 1);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await categoryAPI.getAll();
      setCategories((response.data.data || []) as unknown as Category[]);
    } catch (e) {
      console.error('Failed to fetch categories:', e);
    }
  };

  const handleAction = (type: 'create' | 'edit' | 'delete' | 'duplicate' | 'view', product?: Product) => {
    if (type === 'create') {
      resetForm();
      setModalState({ type: 'create', product: null });
    } else if (type === 'edit' && product) {
      setFormData({
        name: product.name,
        description: product.description,
        price: product.price,
        comparePrice: product.comparePrice || 0,
        images: product.images || [],
        category: categoryValue(product.category),
        countInStock: product.countInStock,
        isFeatured: product.isFeatured,
      });
      setImagePreviews(product.images || []);
      setModalState({ type: 'edit', product });
    } else if (type === 'duplicate' && product) {
      setFormData({
        name: `${product.name} (Copy)`,
        description: product.description,
        price: product.price,
        comparePrice: product.comparePrice || 0,
        images: [],
        category: categoryValue(product.category),
        countInStock: product.countInStock,
        isFeatured: false,
      });
      setImagePreviews([]);
      setModalState({ type: 'create', product: null });
    } else if (type === 'view' && product) {
      setModalState({ type: 'view', product });
    } else if (type === 'delete' && product) {
      setModalState({ type: 'delete', product });
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      price: 0,
      comparePrice: 0,
      images: [],
      category: '',
      countInStock: 0,
      isFeatured: false,
    });
    setImagePreviews([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { type, product } = modalState;
    const data = {
      ...formData,
      images: imagePreviews,
      price: Number(formData.price),
      comparePrice: Number(formData.comparePrice) || undefined,
      countInStock: Number(formData.countInStock),
    };

    try {
      if (type === 'create') {
        await productAPI.create(data);
        showToast('Product created', 'success');
      } else if (type === 'edit' && product) {
        await productAPI.update(product._id, data);
        showToast('Product updated', 'success');
      }
      fetchProducts();
      setModalState({ type: null, product: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async () => {
    const { product } = modalState;
    if (!product) return;
    try {
      await productAPI.delete(product._id);
      showToast('Product deleted', 'success');
      fetchProducts();
      setModalState({ type: null, product: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleImageUpload = async (files: FileList) => {
    const newPreviews = [...imagePreviews];
    for (const file of Array.from(files)) {
      if (newPreviews.length >= 10) break;
      // In real app, upload to storage and get URL
      const url = URL.createObjectURL(file);
      newPreviews.push(url);
    }
    setImagePreviews(newPreviews);
    setFormData(prev => ({ ...prev, images: newPreviews }));
  };

  const removeImage = (index: number) => {
    const newPreviews = imagePreviews.filter((_, i) => i !== index);
    setImagePreviews(newPreviews);
    setFormData(prev => ({ ...prev, images: newPreviews }));
  };

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Products</h1>
          <p>Manage your product catalog</p>
        </div>
        <button className="btn btn-primary" onClick={() => handleAction('create')}>
          <Plus size={18} /> Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="filter-select">
            <option value="all">All Categories</option>
            {categories.map(cat => (
              <option key={cat._id} value={cat._id}>{cat.name}</option>
            ))}
          </select>
          <select value={stockFilter} onChange={(e) => setStockFilter(e.target as any)} className="filter-select">
            <option value="all">All Stock</option>
            <option value="in-stock">In Stock</option>
            <option value="low-stock">Low Stock (≤10)</option>
            <option value="out-of-stock">Out of Stock</option>
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th>Rating</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product._id}>
                <td>
                  <div className="product-cell">
                    <img src={product.images[0] || '/placeholder.svg'} alt={product.name} className="product-thumb" />
                    <div className="product-info">
                      <span className="product-name">{product.name}</span>
                      {product.isFeatured && <span className="featured-badge">Featured</span>}
                    </div>
                  </div>
                </td>
                <td>{categoryName(product.category)}</td>
                <td>
                  <div className="price-cell">
                    <span className="current-price">{formatMoney(product.price)}</span>
                    {product.comparePrice && (
                      <span className="compare-price">{formatMoney(product.comparePrice)}</span>
                    )}
                  </div>
                </td>
                <td>
                  <span className={`stock-badge ${product.countInStock === 0 ? 'out' : product.countInStock <= 10 ? 'low' : 'in'}`}>
                    {product.countInStock === 0 ? 'Out of Stock' : product.countInStock <= 10 ? `Low (${product.countInStock})` : product.countInStock}
                  </span>
                </td>
                <td>
                  <StatusBadge status={product.countInStock > 0 ? 'active' : 'inactive'} />
                </td>
                <td>
                  <div className="rating-cell">
                    <span className="rating-value">{product.rating.toFixed(1)}</span>
                    <span className="rating-count">({product.numReviews})</span>
                  </div>
                </td>
                <td>{new Date(product.createdAt).toLocaleDateString()}</td>
                <td>
                  <div className="action-menu">
                    <button className="action-trigger" aria-label="More actions">
                      <MoreVertical size={18} />
                    </button>
                    <div className="action-dropdown">
                      <button onClick={() => handleAction('view', product)} className="dropdown-item">
                        <Eye size={14} /> View
                      </button>
                      <button onClick={() => handleAction('edit', product)} className="dropdown-item">
                        <Edit size={14} /> Edit
                      </button>
                      <button onClick={() => handleAction('duplicate', product)} className="dropdown-item">
                        <Copy size={14} /> Duplicate
                      </button>
                      <hr className="dropdown-divider" />
                      <button onClick={() => handleAction('delete', product)} className="dropdown-item danger">
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center">No products found</td>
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
      <div className="modal-overlay" style={{ display: modalState.type ? 'flex' : 'none' }}>
        <div className="modal-content modal-large" style={{ maxWidth: '900px' }}>
          <div className="modal-header">
            <h2>
              {modalState.type === 'create' ? 'Add Product' :
               modalState.type === 'edit' ? 'Edit Product' :
               modalState.type === 'view' ? 'Product Details' :
               'Delete Product'}
            </h2>
            <button className="modal-close" onClick={() => setModalState({ type: null, product: null })}>×</button>
          </div>
          {modalState.type === 'view' && modalState.product ? (
            <div className="modal-body product-view">
              <div className="product-view-grid">
                <div className="product-images">
                  <div className="main-image">
                    <img src={modalState.product.images[0] || '/placeholder.svg'} alt={modalState.product.name} />
                  </div>
                  <div className="thumbnails">
                    {(modalState.product.images || []).map((img, i) => (
                      <img key={i} src={img} alt={`${modalState.product?.name ?? 'Product'} ${i + 1}`} />
                    ))}
                  </div>
                </div>
                <div className="product-details">
                  <h3>{modalState.product.name}</h3>
                  <p>{modalState.product.description}</p>
                  <div className="detail-row">
                    <span>Price:</span>
                    <span>{formatMoney(modalState.product.price)}</span>
                  </div>
                  {modalState.product.comparePrice && (
                    <div className="detail-row">
                      <span>Compare at:</span>
                      <span className="compare-price">{formatMoney(modalState.product.comparePrice)}</span>
                    </div>
                  )}
                  <div className="detail-row">
                    <span>Stock:</span>
                    <span className={modalState.product.countInStock === 0 ? 'out' : modalState.product.countInStock <= 10 ? 'low' : ''}>
                      {modalState.product.countInStock}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span>Category:</span>
                    <span>{categoryName(modalState.product.category)}</span>
                  </div>
                  <div className="detail-row">
                    <span>Rating:</span>
                    <span>{modalState.product.rating.toFixed(1)} ({modalState.product.numReviews} reviews)</span>
                  </div>
                  <div className="detail-row">
                    <span>Featured:</span>
                    <span>{modalState.product.isFeatured ? 'Yes' : 'No'}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group full-width">
                  <label>Product Name *</label>
                  <input 
                    type="text" 
                    value={formData.name} 
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} 
                    required
                    placeholder="Enter product name"
                  />
                </div>
                <div className="form-group full-width">
                  <label>Description *</label>
                  <textarea 
                    value={formData.description} 
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))} 
                    required
                    rows={4}
                    placeholder="Product description"
                  />
                </div>
                <div className="form-group">
                  <label>Price *</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={formData.price} 
                    onChange={(e) => setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) }))} 
                    required
                    min="0"
                  />
                </div>
                <div className="form-group">
                  <label>Compare at Price</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={formData.comparePrice} 
                    onChange={(e) => setFormData(prev => ({ ...prev, comparePrice: parseFloat(e.target.value) }))} 
                    min="0"
                  />
                </div>
                <div className="form-group">
                  <label>Category *</label>
                  <select 
                    value={formData.category} 
                    onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))} 
                    required
                  >
                    <option value="">Select category</option>
                    {categories.map(cat => (
                      <option key={cat._id} value={cat._id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Stock Quantity *</label>
                  <input 
                    type="number" 
                    value={formData.countInStock} 
                    onChange={(e) => setFormData(prev => ({ ...prev, countInStock: parseInt(e.target.value) }))} 
                    required
                    min="0"
                  />
                </div>
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input 
                      type="checkbox" 
                      checked={formData.isFeatured} 
                      onChange={(e) => setFormData(prev => ({ ...prev, isFeatured: e.target.checked }))} 
                    />
                    <span>Featured Product</span>
                  </label>
                </div>
              </div>

              <div className="form-section">
                <h3>Product Images</h3>
                <div className="image-upload-area">
                  <input 
                    type="file" 
                    accept="image/*" 
                    multiple
                    onChange={(e) => e.target.files && handleImageUpload(e.target.files)}
                    className="file-input"
                    id="image-upload"
                  />
                  <label htmlFor="image-upload" className="upload-label">
                    <Image size={32} />
                    <span>Click or drag to upload images (max 10)</span>
                  </label>
                  {imagePreviews.length > 0 && (
                    <div className="image-previews">
                      {imagePreviews.map((preview, i) => (
                        <div key={i} className="image-preview">
                          <img src={preview} alt={`Preview ${i + 1}`} />
                          <button type="button" onClick={() => removeImage(i)} className="remove-image">×</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, product: null })}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={modalState.type === 'view'}>
                  {modalState.type === 'create' ? 'Create Product' : 'Update Product'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Delete Confirmation */}
      <ConfirmModal
        open={modalState.type === 'delete'}
        title="Delete Product"
        body={<p>Are you sure you want to delete <strong>{modalState.product?.name}</strong>? This action cannot be undone.</p>}
        confirmLabel="Delete"
        danger
        onCancel={() => setModalState({ type: null, product: null })}
        onConfirm={handleDelete}
      />
    </div>
  );
}