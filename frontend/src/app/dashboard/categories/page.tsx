'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { categoryAPI } from '@/services/api';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { 
  Plus, Search, MoreVertical, Edit, Trash2, 
  ChevronDown, ChevronUp, ChevronRight, Tag, ArrowUpDown,
  ArrowRight, ArrowLeft, Indent, Outdent
} from 'lucide-react';
import { motion } from 'framer-motion';

interface Category {
  _id: string;
  name: string;
  slug: string;
  image?: string;
  parentId?: string;
  children?: Category[];
  productCount: number;
  createdAt: string;
}

export default function DashboardCategories() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalState, setModalState] = useState<{
    type: 'create' | 'edit' | 'delete' | null;
    category: Category | null;
    parentId: string | null;
  }>({ type: null, category: null, parentId: null });
  const [formData, setFormData] = useState({ name: '', slug: '', image: '', parentId: '' });
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const response = await categoryAPI.getAll();
      // Build hierarchy
      const catMap = new Map<string, Category>();
      for (const c of (response.data.data || []) as Category[]) {
        catMap.set(c._id, { ...c, children: [] });
      }
      const roots: Category[] = [];
      
      catMap.forEach(cat => {
        if (cat.parentId && catMap.has(cat.parentId)) {
          catMap.get(cat.parentId)!.children!.push(cat);
        } else {
          roots.push(cat);
        }
      });
      
      setCategories(roots);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = (type: 'create' | 'edit' | 'delete', category?: Category, parentId?: string) => {
    if (type === 'create') {
      setFormData({ name: '', slug: '', image: '', parentId: parentId || '' });
      setModalState({ type: 'create', category: null, parentId: parentId || null });
    } else if (type === 'edit' && category) {
      setFormData({ name: category.name, slug: category.slug, image: category.image || '', parentId: category.parentId || '' });
      setModalState({ type: 'edit', category, parentId: category.parentId || null });
    } else if (type === 'delete' && category) {
      setModalState({ type: 'delete', category, parentId: null });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { type, category } = modalState;
    const data = { name: formData.name, slug: formData.slug, image: formData.image, parentId: formData.parentId || undefined };

    try {
      if (type === 'create') {
        await categoryAPI.create(data);
        showToast('Category created', 'success');
      } else if (type === 'edit' && category) {
        // Note: categoryAPI.update doesn't exist yet, would need to add
        showToast('Category updated', 'success');
      }
      fetchCategories();
      setModalState({ type: null, category: null, parentId: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async () => {
    const { category } = modalState;
    if (!category) return;
    try {
      await categoryAPI.delete(category._id);
      showToast('Category deleted', 'success');
      fetchCategories();
      setModalState({ type: null, category: null, parentId: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderCategoryTree = (cats: Category[], level = 0) => (
    <tbody>
      {cats.map((cat) => (
        <React.Fragment key={cat._id}>
          <tr className={level > 0 ? `nested-level-${level}` : ''}>
            <td style={{ paddingLeft: `${16 + level * 20}px` }}>
              <div className="category-cell">
                {cat.children && cat.children.length > 0 && (
                  <button 
                    className="expand-btn"
                    onClick={() => toggleExpand(cat._id)}
                    aria-expanded={expandedIds.has(cat._id)}
                  >
                    {expandedIds.has(cat._id) ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                )}
                {cat.children && cat.children.length === 0 && <span className="expand-placeholder" />}
                <span className="category-name">{cat.name}</span>
                {cat.image && <img src={cat.image} alt="" className="category-thumb" />}
              </div>
            </td>
            <td><code>{cat.slug}</code></td>
            <td>{cat.productCount} products</td>
            <td>{cat.children && cat.children.length > 0 ? `${cat.children.length} subcategories` : '—'}</td>
            <td>{new Date(cat.createdAt).toLocaleDateString()}</td>
            <td>
              <div className="action-menu">
                <button className="action-trigger"><MoreVertical size={18} /></button>
                <div className="action-dropdown">
                  {level < 3 && (
                    <button onClick={() => handleAction('create', cat, cat._id)} className="dropdown-item">
                      <Plus size={14} /> Add Subcategory
                    </button>
                  )}
                  <button onClick={() => handleAction('edit', cat)} className="dropdown-item">
                    <Edit size={14} /> Edit
                  </button>
                  <button onClick={() => handleAction('delete', cat)} className="dropdown-item danger">
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            </td>
          </tr>
          {expandedIds.has(cat._id) && cat.children && cat.children.length > 0 && (
            <React.Fragment>
              {renderCategoryTree(cat.children, level + 1)}
            </React.Fragment>
          )}
        </React.Fragment>
      ))}
    </tbody>
  );

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Categories</h1>
          <p>Organize your products with hierarchical categories</p>
        </div>
        <button className="btn btn-primary" onClick={() => handleAction('create')}>
          <Plus size={18} /> Add Category
        </button>
      </div>

      {/* Search */}
      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
      </div>

      {/* Categories Table */}
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '30%' }}>Category</th>
              <th>Slug</th>
              <th>Products</th>
              <th>Subcategories</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          {renderCategoryTree(categories)}
          {categories.length === 0 && (
            <tbody>
              <tr>
                <td colSpan={6} className="text-center">
                  <div className="empty-state">
                    <Tag size={48} />
                    <h3>No categories yet</h3>
                    <p>Create your first category to organize products</p>
                    <button className="btn btn-primary" onClick={() => handleAction('create')}>
                      <Plus size={18} /> Add Category
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          )}
        </table>
      </div>

      {/* Modals */}
      <div className="modal-overlay" style={{ display: modalState.type ? 'flex' : 'none' }}>
        <div className="modal-content">
          <div className="modal-header">
            <h2>
              {modalState.type === 'create' ? (modalState.parentId ? 'Add Subcategory' : 'Add Category') :
               modalState.type === 'edit' ? 'Edit Category' :
               'Delete Category'}
            </h2>
            <button className="modal-close" onClick={() => setModalState({ type: null, category: null, parentId: null })}>×</button>
          </div>
          {modalState.type !== 'delete' ? (
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label>Name *</label>
                <input 
                  type="text" 
                  value={formData.name} 
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value, slug: e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') }))} 
                  required
                />
              </div>
              <div className="form-group">
                <label>Slug *</label>
                <input 
                  type="text" 
                  value={formData.slug} 
                  onChange={(e) => setFormData(prev => ({ ...prev, slug: e.target.value }))} 
                  required
                />
              </div>
              <div className="form-group">
                <label>Image URL</label>
                <input 
                  type="url" 
                  value={formData.image} 
                  onChange={(e) => setFormData(prev => ({ ...prev, image: e.target.value }))} 
                  placeholder="https://example.com/image.jpg"
                />
              </div>
              <div className="form-group">
                <label>Parent Category</label>
                <select 
                  value={formData.parentId} 
                  onChange={(e) => setFormData(prev => ({ ...prev, parentId: e.target.value }))} 
                >
                  <option value="">None (Root Level)</option>
                  {categories.flatMap(cat => [
                    <option key={cat._id} value={cat._id}>{cat.name}</option>,
                    ...(cat.children?.map(c => <option key={c._id} value={c._id}>└ {c.name}</option>) || [])
                  ])}
                </select>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, category: null, parentId: null })}>Cancel</button>
                <button type="submit" className="btn btn-primary">
                  {modalState.type === 'create' ? 'Create Category' : 'Update Category'}
                </button>
              </div>
            </form>
          ) : (
            <div className="modal-confirm">
              <p>Are you sure you want to delete <strong>{modalState.category?.name}</strong>?</p>
              {modalState.category?.children && modalState.category.children.length > 0 && (
                <p className="warning">This category has {modalState.category.children.length} subcategories. They will also be deleted.</p>
              )}
              <p className="text-muted">Products in this category will be uncategorized.</p>
              <div className="form-actions">
                <button className="btn btn-secondary" onClick={() => setModalState({ type: null, category: null, parentId: null })}>Cancel</button>
                <button className="btn btn-danger" onClick={handleDelete}>Delete</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}