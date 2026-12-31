'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { 
  Search, Filter, Download, RefreshCw, Eye, 
  ChevronLeft, ChevronRight, MoreVertical,
  User, AlertCircle, CheckCircle, XCircle,
  Database, Settings, Globe, Shield
} from 'lucide-react';
import { motion } from 'framer-motion';

interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  target: string | null;
  metadata: Record<string, any>;
  created_at: string;
  actor?: {
    id: string;
    name: string;
    email: string;
  };
}

export default function SuperAdminAuditLogs() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [actorFilter, setActorFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [actors, setActors] = useState<Array<{id: string, name: string, email: string}>>([]);
  const [actions, setActions] = useState<string[]>([]);

  useEffect(() => {
    fetchLogs();
    fetchFilters();
  }, [search, actionFilter, actorFilter, dateFrom, dateTo, currentPage]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: 'audit',
        search,
        action: actionFilter,
        actor: actorFilter,
        date_from: dateFrom,
        date_to: dateTo,
        page: currentPage.toString(),
      });
      const result = await platformJson<any>(`/api/platform/admin?${params}`);
      setLogs(result.audit || []);
      setTotalPages(Math.ceil((result.total || 0) / 50));
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchFilters = async () => {
    try {
      const result = await platformJson<any>('/api/platform/admin?q=audit&filters=true');
      setActors(result.actors || []);
      setActions(result.actions || []);
    } catch (e) {
      console.error('Failed to fetch filters:', e);
    }
  };

  const getActionIcon = (action: string) => {
    if (action.includes('user')) return User;
    if (action.includes('plan') || action.includes('subscription')) return Database;
    if (action.includes('domain')) return Globe;
    if (action.includes('settings')) return Settings;
    if (action.includes('delete') || action.includes('ban') || action.includes('suspend')) return AlertCircle;
    if (action.includes('create') || action.includes('approve') || action.includes('activate')) return CheckCircle;
    return Shield;
  };

  const getActionColor = (action: string) => {
    if (action.includes('delete') || action.includes('ban') || action.includes('suspend') || action.includes('revoke')) return 'danger';
    if (action.includes('create') || action.includes('approve') || action.includes('activate')) return 'success';
    if (action.includes('update') || action.includes('edit') || action.includes('patch')) return 'warning';
    return 'info';
  };

  if (loading) return <Skeletons rows={8} />;

  return (
    <div className="super-admin-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Audit Logs</h1>
          <p>Track all administrative actions and system events</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={fetchLogs} disabled={loading}>
            <RefreshCw size={18} /> Refresh
          </button>
          <button className="btn btn-secondary" onClick={() => {
            const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.json`;
            a.click();
          }}>
            <Download size={18} /> Export
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar filters-advanced">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search actions, targets, metadata..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="filter-select">
            <option value="all">All Actions</option>
            {actions.map(action => (
              <option key={action} value={action}>{action}</option>
            ))}
          </select>
          <select value={actorFilter} onChange={(e) => setActorFilter(e.target.value)} className="filter-select">
            <option value="all">All Actors</option>
            {actors.map(actor => (
              <option key={actor.id} value={actor.id}>{actor.name} ({actor.email})</option>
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

      {/* Stats */}
      <div className="stats-row">
        <div className="stat-mini">
          <span className="stat-value">{logs.length}</span>
          <span className="stat-label">Showing</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{actions.length}</span>
          <span className="stat-label">Action Types</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{actors.length}</span>
          <span className="stat-label">Unique Actors</span>
        </div>
      </div>

      {/* Logs Table */}
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Target</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} onClick={() => setSelectedLog(log)} style={{ cursor: 'pointer' }}>
                <td className="timestamp">
                  <span className="date">{new Date(log.created_at).toLocaleDateString()}</span>
                  <span className="time">{new Date(log.created_at).toLocaleTimeString()}</span>
                </td>
                <td>
                  {log.actor ? (
                    <div className="actor-info">
                      <div className="actor-avatar">
                        {log.actor.name?.charAt(0).toUpperCase() || 'U'}
                      </div>
                      <div>
                        <span className="actor-name">{log.actor.name || 'System'}</span>
                        <span className="actor-email">{log.actor.email}</span>
                      </div>
                    </div>
                  ) : (
                    <span className="text-muted">System</span>
                  )}
                </td>
                <td>
                  <div className="action-cell">
                    <span className={`action-badge ${getActionColor(log.action)}`}>
                      {(function() { const Icon = getActionIcon(log.action); return <Icon size={12} />; })()}
                      {log.action.replace(/_/g, ' ')}
                    </span>
                  </div>
                </td>
                <td>
                  {log.target ? (
                    <code className="target-code">{log.target}</code>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td>
                  <button 
                    className="details-btn" 
                    onClick={(e) => { e.stopPropagation(); setSelectedLog(log); }}
                  >
                    <MoreVertical size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center">No audit logs found</td>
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
            disabled={currentPage === 1 || loading}
          >
            <ChevronLeft size={18} />
          </button>
          <span className="page-info">Page {currentPage} of {totalPages}</span>
          <button 
            className="btn btn-secondary" 
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages || loading}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {/* Detail Modal */}
      {selectedLog && (
        <div className="modal-overlay" onClick={() => setSelectedLog(null)}>
          <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Audit Log Details</h2>
              <button className="modal-close" onClick={() => setSelectedLog(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-item">
                  <label>Action</label>
                  <div className="detail-value">
                    <span className={`action-badge ${getActionColor(selectedLog.action)}`}>
                      {(function() { const Icon = getActionIcon(selectedLog.action); return <Icon size={14} />; })()}
                      {selectedLog.action}
                    </span>
                  </div>
                </div>
                <div className="detail-item">
                  <label>Timestamp</label>
                  <div className="detail-value">
                    {new Date(selectedLog.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="detail-item">
                  <label>Actor</label>
                  <div className="detail-value">
                    {selectedLog.actor ? (
                      <>
                        <span className="actor-name">{selectedLog.actor.name}</span>
                        <span className="actor-email">({selectedLog.actor.email})</span>
                      </>
                    ) : 'System'}
                  </div>
                </div>
                <div className="detail-item">
                  <label>Actor ID</label>
                  <div className="detail-value"><code>{selectedLog.actor_id || 'N/A'}</code></div>
                </div>
                <div className="detail-item">
                  <label>Target</label>
                  <div className="detail-value">
                    {selectedLog.target ? <code>{selectedLog.target}</code> : 'N/A'}
                  </div>
                </div>
                <div className="detail-item full-width">
                  <label>Metadata</label>
                  <div className="detail-value">
                    <pre className="metadata-json">{JSON.stringify(selectedLog.metadata, null, 2)}</pre>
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