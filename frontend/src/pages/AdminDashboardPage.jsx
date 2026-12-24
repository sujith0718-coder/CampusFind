import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getActiveLostReports,
  getPendingFoundQueries,
  getAdminMetrics,
  updateLostReport,
  updateFoundQuery,
  purgeRejectedRecord,
  resolveMatch,
  adminLogout,
} from '../api/adminApi';
import { extractErrorMessage } from '../api/apiClient';
import {
  ITEM_CATEGORIES,
  getStatusSelectOptions,
  formatShortDate,
  formatDateTime,
  getDisplayReference,
} from '../utils/constants';
import { Button } from '../components/Button';
import { ErrorMessage } from '../components/ErrorMessage';
import { StatusBadge } from '../components/StatusBadge';
import { SecureEvidenceImage } from '../components/SecureEvidenceImage';
import { sound } from '../utils/sounds';
import {
  Shield,
  LogOut,
  RefreshCw,
  Search,
  LayoutDashboard,
  FileSearch,
  PackageCheck,
  ArchiveX,
  Eye,
  CheckCircle2,
  AlertTriangle,
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Save,
  ArrowRight,
  Image as ImageIcon,
  Clock,
  Lock,
} from 'lucide-react';

const PAGE_LIMIT = 10;

const INITIAL_FILTERS = {
  search: '',
  category: '',
  status: 'all_open',
  location: '',
  fromDate: '',
  toDate: '',
  sort: 'newest',
  page: 1,
};

export function AdminDashboardPage() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview'); // overview | lost | found | rejected
  const [metrics, setMetrics] = useState(null);
  const [metricsLoading, setMetricsLoading] = useState(true);

  const [lostFilters, setLostFilters] = useState({ ...INITIAL_FILTERS });
  const [foundFilters, setFoundFilters] = useState({ ...INITIAL_FILTERS });

  const [lostState, setLostState] = useState({ data: [], total: 0, page: 1, totalPages: 1, loading: false });
  const [foundState, setFoundState] = useState({ data: [], total: 0, page: 1, totalPages: 1, loading: false });
  const [rejectedState, setRejectedState] = useState({ lost: [], found: [], loading: false });

  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [fetchError, setFetchError] = useState('');

  // Staged records for side-by-side manual resolution
  const [stagedLost, setStagedLost] = useState(null);
  const [stagedFound, setStagedFound] = useState(null);

  // Case inspection modal state
  const [inspectTarget, setInspectTarget] = useState(null); // { kind: 'lost' | 'found', record }
  const [editStatus, setEditStatus] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [isSavingDetail, setIsSavingDetail] = useState(false);

  // Resolution confirmation modal state
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);
  const [resolvedCategory, setResolvedCategory] = useState('');
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [resolveError, setResolveError] = useState('');

  // Rejected purge confirmation state
  const [purgeTarget, setPurgeTarget] = useState(null); // { kind, record }
  const [isPurging, setIsPurging] = useState(false);

  useEffect(() => {
    document.title = 'Staff Casebook Console — CampusFind';
  }, []);

  const handleAuthError = useCallback(
    (err) => {
      if (err?.response?.status === 401) {
        adminLogout();
        navigate('/admin/login', { replace: true });
        return true;
      }
      return false;
    },
    [navigate]
  );

  const loadMetrics = useCallback(async () => {
    setMetricsLoading(true);
    try {
      const res = await getAdminMetrics();
      setMetrics(res);
    } catch (err) {
      if (!handleAuthError(err)) {
        setFetchError(extractErrorMessage(err, 'Failed to load casebook metrics.'));
      }
    } finally {
      setMetricsLoading(false);
    }
  }, [handleAuthError]);

  const loadLostReports = useCallback(
    async (filters) => {
      setLostState((prev) => ({ ...prev, loading: true }));
      try {
        const params = {
          page: filters.page,
          limit: PAGE_LIMIT,
          sort: filters.sort,
          status: filters.status || 'all_open',
        };
        if (filters.search.trim()) params.search = filters.search.trim();
        if (filters.category) params.category = filters.category;
        if (filters.location.trim()) params.location = filters.location.trim();
        if (filters.fromDate) params.fromDate = filters.fromDate;
        if (filters.toDate) params.toDate = filters.toDate;

        const res = await getActiveLostReports(params);
        setLostState({
          data: res.data || [],
          total: res.total ?? (res.data?.length || 0),
          page: res.page || 1,
          totalPages: res.totalPages || 1,
          loading: false,
        });
      } catch (err) {
        setLostState((prev) => ({ ...prev, loading: false }));
        if (!handleAuthError(err)) {
          setFetchError(extractErrorMessage(err, 'Failed to retrieve lost reports.'));
        }
      }
    },
    [handleAuthError]
  );

  const loadFoundQueries = useCallback(
    async (filters) => {
      setFoundState((prev) => ({ ...prev, loading: true }));
      try {
        const params = {
          page: filters.page,
          limit: PAGE_LIMIT,
          sort: filters.sort,
          status: filters.status || 'all_open',
        };
        if (filters.search.trim()) params.search = filters.search.trim();
        if (filters.category) params.category = filters.category;
        if (filters.location.trim()) params.location = filters.location.trim();
        if (filters.fromDate) params.fromDate = filters.fromDate;
        if (filters.toDate) params.toDate = filters.toDate;

        const res = await getPendingFoundQueries(params);
        setFoundState({
          data: res.data || [],
          total: res.total ?? (res.data?.length || 0),
          page: res.page || 1,
          totalPages: res.totalPages || 1,
          loading: false,
        });
      } catch (err) {
        setFoundState((prev) => ({ ...prev, loading: false }));
        if (!handleAuthError(err)) {
          setFetchError(extractErrorMessage(err, 'Failed to retrieve found registrations.'));
        }
      }
    },
    [handleAuthError]
  );

  const loadRejectedRecords = useCallback(async () => {
    setRejectedState((prev) => ({ ...prev, loading: true }));
    try {
      const [lostRes, foundRes] = await Promise.all([
        getActiveLostReports({ status: 'rejected', page: 1, limit: 50 }),
        getPendingFoundQueries({ status: 'rejected', page: 1, limit: 50 }),
      ]);
      setRejectedState({
        lost: lostRes.data || [],
        found: foundRes.data || [],
        loading: false,
      });
    } catch (err) {
      setRejectedState((prev) => ({ ...prev, loading: false }));
      if (!handleAuthError(err)) {
        setFetchError(extractErrorMessage(err, 'Failed to retrieve rejected records.'));
      }
    }
  }, [handleAuthError]);

  const refreshAll = useCallback(async () => {
    setFetchError('');
    await Promise.all([
      loadMetrics(),
      loadLostReports(lostFilters),
      loadFoundQueries(foundFilters),
      activeTab === 'rejected' ? loadRejectedRecords() : Promise.resolve(),
    ]);
  }, [loadMetrics, loadLostReports, loadFoundQueries, loadRejectedRecords, lostFilters, foundFilters, activeTab]);

  // Initial load
  useEffect(() => {
    loadMetrics();
    loadLostReports(INITIAL_FILTERS);
    loadFoundQueries(INITIAL_FILTERS);
  }, [loadMetrics, loadLostReports, loadFoundQueries]);

  // Load rejected queue when switching to rejected tab
  useEffect(() => {
    if (activeTab === 'rejected') {
      loadRejectedRecords();
    }
  }, [activeTab, loadRejectedRecords]);

  // Escape key closes open modals safely
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isResolveModalOpen && !isResolving) {
        setIsResolveModalOpen(false);
      } else if (inspectTarget && !isSavingDetail) {
        setInspectTarget(null);
      } else if (purgeTarget && !isPurging) {
        setPurgeTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isResolveModalOpen, isResolving, inspectTarget, isSavingDetail, purgeTarget, isPurging]);

  const openInspect = (kind, record) => {
    sound.paper();
    setInspectTarget({ kind, record });
    setEditStatus(record.status || (kind === 'found' ? 'pending' : 'active'));
    setEditNotes(record.internalNotes || '');
  };

  const handleSaveDetail = async (e) => {
    e.preventDefault();
    if (!inspectTarget) return;
    setIsSavingDetail(true);
    setFeedback({ type: '', message: '' });

    try {
      const { kind, record } = inspectTarget;
      const updater = kind === 'lost' ? updateLostReport : updateFoundQuery;
      const res = await updater(record._id, {
        status: editStatus,
        internalNotes: editNotes,
      });

      const updated = res.data;
      setInspectTarget({ kind, record: updated });

      // Update staged reference if matching
      if (kind === 'lost' && stagedLost?._id === updated._id) {
        setStagedLost(updated.status === 'rejected' ? null : updated);
      }
      if (kind === 'found' && stagedFound?._id === updated._id) {
        setStagedFound(updated.status === 'rejected' ? null : updated);
      }

      sound.check();
      setFeedback({
        type: 'success',
        message: `Updated ${getDisplayReference(updated, kind)} (${kind === 'lost' ? 'Lost Report' : 'Found Registration'}).`,
      });
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setFeedback({ type: 'danger', message: extractErrorMessage(err, 'Failed to save case updates.') });
      }
    } finally {
      setIsSavingDetail(false);
    }
  };

  const openResolveModal = () => {
    if (!stagedLost || !stagedFound) return;
    setResolvedCategory(stagedLost.itemCategory || stagedFound.category || 'Other');
    setConfirmChecked(false);
    setResolveError('');
    setIsResolveModalOpen(true);
  };

  const handleConfirmResolve = async () => {
    if (!stagedLost || !stagedFound || !confirmChecked) return;
    setIsResolving(true);
    setResolveError('');

    try {
      const payload = {
        lostReportId: stagedLost._id,
        foundQueryId: stagedFound._id,
        resolvedCategory: resolvedCategory || stagedLost.itemCategory || stagedFound.category || 'Other',
      };
      const res = await resolveMatch(payload);

      sound.stamp();
      setIsResolveModalOpen(false);
      setStagedLost(null);
      setStagedFound(null);
      setFeedback({
        type: 'success',
        message: `${res?.message || 'Match confirmed. Sensitive data purged. Audit log created.'}${
          res?.auditDigest ? ` (Audit digest: ${res.auditDigest})` : ''
        }`,
      });
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        sound.error();
        setResolveError(extractErrorMessage(err, 'Resolution failed. Operational records were kept intact where possible.'));
      }
    } finally {
      setIsResolving(false);
    }
  };

  const handleConfirmPurgeRejected = async () => {
    if (!purgeTarget) return;
    setIsPurging(true);
    try {
      const res = await purgeRejectedRecord(purgeTarget.kind, purgeTarget.record._id);
      sound.stamp();
      setPurgeTarget(null);
      setFeedback({
        type: 'success',
        message: res?.message || 'Rejected record permanently purged.',
      });
      await Promise.all([loadMetrics(), loadRejectedRecords()]);
    } catch (err) {
      if (!handleAuthError(err)) {
        sound.error();
        setFeedback({ type: 'danger', message: extractErrorMessage(err, 'Failed to purge rejected record.') });
      }
    } finally {
      setIsPurging(false);
    }
  };

  const handleLogout = () => {
    adminLogout();
    navigate('/admin/login', { replace: true });
  };

  const applyFilters = (kind, nextPartial) => {
    if (kind === 'lost') {
      const next = { ...lostFilters, ...nextPartial, page: nextPartial.page ?? 1 };
      setLostFilters(next);
      loadLostReports(next);
    } else {
      const next = { ...foundFilters, ...nextPartial, page: nextPartial.page ?? 1 };
      setFoundFilters(next);
      loadFoundQueries(next);
    }
  };

  const resetFilters = (kind) => {
    const clean = { ...INITIAL_FILTERS };
    if (kind === 'lost') {
      setLostFilters(clean);
      loadLostReports(clean);
    } else {
      setFoundFilters(clean);
      loadFoundQueries(clean);
    }
  };

  const renderFilterToolbar = (kind, filters) => (
    <div className="filter-toolbar" role="search" aria-label={`Filter ${kind} cases`}>
      <div>
        <label htmlFor={`${kind}-search`} className="filter-field-label">Search Ref / Item / Student</label>
        <div className="search-wrap">
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            id={`${kind}-search`}
            type="text"
            className="form-control filter-control"
            value={filters.search}
            onChange={(e) => setFiltersDraft(kind, { search: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyFilters(kind, { search: e.currentTarget.value });
            }}
            placeholder="Ref #, name, roll #, item..."
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${kind}-category`} className="filter-field-label">Category</label>
        <select
          id={`${kind}-category`}
          className="form-control filter-control"
          value={filters.category}
          onChange={(e) => applyFilters(kind, { category: e.target.value })}
        >
          <option value="">All Categories</option>
          {ITEM_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${kind}-status`} className="filter-field-label">Status</label>
        <select
          id={`${kind}-status`}
          className="form-control filter-control"
          value={filters.status}
          onChange={(e) => applyFilters(kind, { status: e.target.value })}
        >
          <option value="all_open">All Open Cases</option>
          {getStatusSelectOptions(kind)
            .filter((o) => o.value !== 'rejected')
            .map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${kind}-sort`} className="filter-field-label">Sort By</label>
        <select
          id={`${kind}-sort`}
          className="form-control filter-control"
          value={filters.sort}
          onChange={(e) => applyFilters(kind, { sort: e.target.value })}
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="updated">Recently Updated</option>
          <option value="name_asc">Item Name (A–Z)</option>
          <option value="name_desc">Item Name (Z–A)</option>
        </select>
      </div>

      <div className="filter-toolbar-secondary">
        <div>
          <label htmlFor={`${kind}-location`} className="filter-field-label">Location</label>
          <input
            id={`${kind}-location`}
            type="text"
            className="form-control filter-control"
            value={filters.location}
            onChange={(e) => setFiltersDraft(kind, { location: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyFilters(kind, { location: e.currentTarget.value });
            }}
            placeholder="e.g. Library, Lab 3"
          />
        </div>

        <div>
          <label htmlFor={`${kind}-from`} className="filter-field-label">From Date</label>
          <input
            id={`${kind}-from`}
            type="date"
            className="form-control filter-control"
            value={filters.fromDate}
            onChange={(e) => applyFilters(kind, { fromDate: e.target.value })}
          />
        </div>

        <div>
          <label htmlFor={`${kind}-to`} className="filter-field-label">To Date</label>
          <input
            id={`${kind}-to`}
            type="date"
            className="form-control filter-control"
            value={filters.toDate}
            onChange={(e) => applyFilters(kind, { toDate: e.target.value })}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.45rem' }}>
          <Button
            variant="primary"
            className="btn-sm"
            onClick={() => applyFilters(kind, {})}
          >
            Apply
          </Button>
          <Button
            variant="secondary"
            className="btn-sm"
            onClick={() => resetFilters(kind)}
          >
            Reset
          </Button>
        </div>
      </div>
    </div>
  );

  const setFiltersDraft = (kind, partial) => {
    if (kind === 'lost') {
      setLostFilters((prev) => ({ ...prev, ...partial }));
    } else {
      setFoundFilters((prev) => ({ ...prev, ...partial }));
    }
  };

  const renderCaseTable = (kind, state, filters) => {
    const isLost = kind === 'lost';
    const stagedRecord = isLost ? stagedLost : stagedFound;

    if (state.loading) {
      return (
        <div className="skeleton-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton-card">
              <div className="skeleton-line" style={{ width: '40%' }} />
              <div className="skeleton-line" style={{ width: '80%' }} />
              <div className="skeleton-line" style={{ width: '60%' }} />
            </div>
          ))}
        </div>
      );
    }

    if (state.data.length === 0) {
      return (
        <div className="empty-state-box">
          {isLost ? <FileSearch size={34} aria-hidden="true" /> : <PackageCheck size={34} aria-hidden="true" />}
          <h3 className="empty-state-title">
            No {isLost ? 'lost reports' : 'found registrations'} match
          </h3>
          <p className="empty-state-desc">
            Try clearing your active search filters or check back when new submissions arrive.
          </p>
          <Button variant="secondary" className="btn-sm" onClick={() => resetFilters(kind)}>
            Clear Filters
          </Button>
        </div>
      );
    }

    return (
      <>
        <div className="table-wrap">
          <table className="case-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Item &amp; Category</th>
                <th>{isLost ? 'Student' : 'Finder'}</th>
                <th>Location</th>
                <th>Status</th>
                <th>Filed</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {state.data.map((record) => {
                const isStaged = stagedRecord?._id === record._id;
                const refCode = getDisplayReference(record, kind);
                const category = isLost ? record.itemCategory : record.category;
                const loc = isLost ? record.approxLostLocation : record.location;
                const personName = isLost ? record.studentName : record.name;
                const personRoll = isLost ? record.studentRollNumber : record.rollNumber;

                return (
                  <tr
                    key={record._id}
                    className={isStaged ? (isLost ? 'is-staged-lost' : 'is-staged-found') : ''}
                  >
                    <td>
                      <span className="ref-chip">{refCode}</span>
                      {record.itemImage && (
                        <span className="cell-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 6 }}>
                          <ImageIcon size={11} aria-hidden="true" />
                          <span>Photo</span>
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="cell-primary">{record.itemName}</span>
                      <span className="cell-secondary">{category}</span>
                    </td>
                    <td>
                      <span className="cell-primary">{personName}</span>
                      <span className="cell-secondary font-mono">{personRoll}</span>
                    </td>
                    <td>
                      <span>{loc}</span>
                    </td>
                    <td>
                      <StatusBadge status={record.status} />
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
                      {formatShortDate(record.createdAt)}
                    </td>
                    <td>
                      <div className="cell-actions">
                        <Button
                          variant="secondary"
                          className="btn-sm"
                          icon={Eye}
                          onClick={() => openInspect(kind, record)}
                          aria-label={`Inspect ${refCode}`}
                        >
                          Inspect
                        </Button>
                        <Button
                          variant={isStaged ? (isLost ? 'brass' : 'primary') : 'ghost'}
                          className="btn-sm"
                          onClick={() => {
                            sound.tick();
                            if (isLost) setStagedLost(isStaged ? null : record);
                            else setStagedFound(isStaged ? null : record);
                          }}
                        >
                          {isStaged ? 'Staged' : 'Stage'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar">
          <span>
            Showing {(state.page - 1) * PAGE_LIMIT + 1}–{Math.min(state.page * PAGE_LIMIT, state.total)} of{' '}
            <strong>{state.total}</strong> records
          </span>
          <div className="pagination-controls">
            <Button
              variant="secondary"
              className="btn-sm"
              icon={ChevronLeft}
              disabled={state.page <= 1}
              onClick={() => applyFilters(kind, { page: state.page - 1 })}
              aria-label="Previous page"
            >
              Prev
            </Button>
            <span className="font-mono" style={{ fontSize: '0.78rem', padding: '0 0.4rem' }}>
              Page {state.page} / {state.totalPages}
            </span>
            <Button
              variant="secondary"
              className="btn-sm"
              disabled={state.page >= state.totalPages}
              onClick={() => applyFilters(kind, { page: state.page + 1 })}
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </>
    );
  };

  const pendingActionCount =
    (metrics?.underReviewCount || 0) +
    (metrics?.potentialMatchCount || 0) +
    (metrics?.awaitingVerificationCount || 0) +
    (metrics?.readyForHandoverCount || 0);

  return (
    <div className="admin-workspace animate-fade-in">
      {/* Header Bar */}
      <header className="admin-header-bar">
        <div>
          <span className="kicker kicker-forest">
            <Shield size={13} aria-hidden="true" />
            <span>RESTRICTED STAFF CASEBOOK</span>
          </span>
          <h1 className="admin-page-title">Casebook Console</h1>
          <p className="admin-page-sub">
            Review dossiers, inspect protected photos, and resolve matches privately.
          </p>
        </div>

        <div className="admin-header-actions">
          {metrics && (
            <span
              className={`status-badge ${metrics.transactionsSupported ? 'status-handover' : 'status-submitted'}`}
              title={
                metrics.transactionsSupported
                  ? 'Connected MongoDB supports multi-document ACID transactions.'
                  : 'Standalone MongoDB detected: resolution uses compensating rollback fallback.'
              }
            >
              <span className="badge-dot" aria-hidden="true" />
              <span>{metrics.transactionsSupported ? 'ACID Transactions' : 'Rollback Fallback'}</span>
            </span>
          )}
          <Button
            variant="secondary"
            className="btn-sm"
            icon={RefreshCw}
            onClick={() => {
              sound.tick();
              refreshAll();
            }}
            disabled={metricsLoading}
          >
            Refresh
          </Button>
          <Button
            variant="secondary"
            className="btn-sm"
            icon={LogOut}
            onClick={handleLogout}
          >
            Sign Out
          </Button>
        </div>
      </header>

      {/* Alerts */}
      {feedback.message && (
        <div className={`alert-box alert-${feedback.type === 'danger' ? 'danger' : 'success'}`} role="status">
          {feedback.type === 'danger' ? (
            <AlertTriangle size={18} className="alert-icon" aria-hidden="true" />
          ) : (
            <CheckCircle2 size={18} className="alert-icon" aria-hidden="true" />
          )}
          <div className="alert-content">{feedback.message}</div>
          <button
            type="button"
            className="alert-close-btn"
            onClick={() => setFeedback({ type: '', message: '' })}
            aria-label="Dismiss alert"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <ErrorMessage
        title="Unable to load data"
        message={fetchError}
        onDismiss={() => setFetchError('')}
      />

      {/* Live KPI Cards (strictly DB-backed) */}
      <section className="metrics-grid" aria-label="Live operational metrics">
        <div className="metric-card metric-card-lost">
          <span className="metric-label">Active Lost Reports</span>
          <span className="metric-value">{metricsLoading ? '—' : metrics?.activeLostCount ?? 0}</span>
          <span className="metric-sub">Open student dossiers</span>
        </div>
        <div className="metric-card metric-card-found">
          <span className="metric-label">Found Registrations</span>
          <span className="metric-value">{metricsLoading ? '—' : metrics?.pendingFoundCount ?? 0}</span>
          <span className="metric-sub">Open intake records</span>
        </div>
        <div className="metric-card metric-card-review">
          <span className="metric-label">Active In Progress</span>
          <span className="metric-value">{metricsLoading ? '—' : pendingActionCount}</span>
          <span className="metric-sub">Review, match &amp; handover states</span>
        </div>
        <div className="metric-card metric-card-resolved">
          <span className="metric-label">Resolved Cases</span>
          <span className="metric-value">{metricsLoading ? '—' : metrics?.totalResolutions ?? 0}</span>
          <span className="metric-sub">
            {metrics?.avgTimeToResolveDays != null
              ? `Avg ${metrics.avgTimeToResolveDays}d turnaround`
              : 'Anonymized audit entries'}
          </span>
        </div>
      </section>

      {/* Manual Match Comparison Dock */}
      {(stagedLost || stagedFound) && (
        <section
          className={`comparison-dock ${stagedLost && stagedFound ? 'is-ready' : ''}`}
          aria-label="Manual match staging tray"
        >
          <div className="dock-slots">
            <div className={`dock-slot ${stagedLost ? 'is-filled-lost' : ''}`}>
              <span className="font-mono" style={{ fontSize: '0.68rem', fontWeight: 700 }}>LOST</span>
              <span className="dock-slot-name">
                {stagedLost ? `${getDisplayReference(stagedLost, 'lost')} · ${stagedLost.itemName}` : 'Select a lost report'}
              </span>
              {stagedLost && (
                <button
                  type="button"
                  className="dock-slot-clear"
                  onClick={() => setStagedLost(null)}
                  aria-label="Clear staged lost report"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <ArrowRight size={15} style={{ color: 'var(--ink-subtle)' }} aria-hidden="true" />

            <div className={`dock-slot ${stagedFound ? 'is-filled-found' : ''}`}>
              <span className="font-mono" style={{ fontSize: '0.68rem', fontWeight: 700 }}>FOUND</span>
              <span className="dock-slot-name">
                {stagedFound ? `${getDisplayReference(stagedFound, 'found')} · ${stagedFound.itemName}` : 'Select a found item'}
              </span>
              {stagedFound && (
                <button
                  type="button"
                  className="dock-slot-clear"
                  onClick={() => setStagedFound(null)}
                  aria-label="Clear staged found registration"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="dock-actions">
            <Button
              variant="secondary"
              className="btn-sm"
              onClick={() => {
                setStagedLost(null);
                setStagedFound(null);
              }}
            >
              Clear
            </Button>
            <Button
              variant="primary"
              className="btn-sm"
              icon={CheckCircle2}
              disabled={!stagedLost || !stagedFound}
              onClick={openResolveModal}
            >
              Review &amp; Resolve Match
            </Button>
          </div>
        </section>
      )}

      {/* Workspace Navigation Tabs */}
      <div className="admin-tabs" role="tablist" aria-label="Casebook sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          className={`admin-tab-btn ${activeTab === 'overview' ? 'is-active' : ''}`}
          onClick={() => {
            sound.tick();
            setActiveTab('overview');
          }}
        >
          <LayoutDashboard size={15} aria-hidden="true" />
          <span>Overview</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'lost'}
          className={`admin-tab-btn ${activeTab === 'lost' ? 'is-active' : ''}`}
          onClick={() => {
            sound.tick();
            setActiveTab('lost');
          }}
        >
          <FileSearch size={15} aria-hidden="true" />
          <span>Lost Reports</span>
          <span className="tab-count">{metrics?.activeLostCount ?? lostState.total}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'found'}
          className={`admin-tab-btn ${activeTab === 'found' ? 'is-active' : ''}`}
          onClick={() => {
            sound.tick();
            setActiveTab('found');
          }}
        >
          <PackageCheck size={15} aria-hidden="true" />
          <span>Found Registrations</span>
          <span className="tab-count">{metrics?.pendingFoundCount ?? foundState.total}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rejected'}
          className={`admin-tab-btn ${activeTab === 'rejected' ? 'is-active' : ''}`}
          onClick={() => {
            sound.tick();
            setActiveTab('rejected');
          }}
        >
          <ArchiveX size={15} aria-hidden="true" />
          <span>Rejected</span>
          <span className="tab-count">{metrics?.rejectedCount ?? 0}</span>
        </button>
      </div>

      {/* TAB 1: Overview */}
      {activeTab === 'overview' && (
        <div className="overview-grid admin-tab-panel">
          <section className="card">
            <h2 className="panel-heading">Open Case Breakdown by Category</h2>
            <p className="panel-sub">Real counts across unresolved Lost Reports (brass) and Found Registrations (forest).</p>

            {metrics?.categoryBreakdown?.length > 0 ? (
              <div className="category-bars">
                {metrics.categoryBreakdown.map((item) => {
                  const maxTotal = Math.max(
                    ...metrics.categoryBreakdown.map((c) => c.lost + c.found),
                    1
                  );
                  const lostPct = (item.lost / maxTotal) * 100;
                  const foundPct = (item.found / maxTotal) * 100;
                  return (
                    <div key={item.category} className="cat-bar-row">
                      <div className="cat-bar-label">
                        <span>{item.category}</span>
                        <span className="cat-bar-counts">
                          {item.lost} lost &middot; {item.found} found
                        </span>
                      </div>
                      <div className="cat-bar-track" aria-hidden="true">
                        <div className="cat-bar-lost" style={{ width: `${lostPct}%` }} />
                        <div className="cat-bar-found" style={{ width: `${foundPct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state-box" style={{ padding: '1.75rem 1rem' }}>
                <p className="empty-state-desc">No open cases currently registered in the database.</p>
              </div>
            )}

            <div className="status-breakdown-grid" aria-label="Workflow status counts">
              <div className="status-mini-tile">
                <span>Under Review</span>
                <strong>{metrics?.underReviewCount ?? 0}</strong>
              </div>
              <div className="status-mini-tile">
                <span>Potential Match</span>
                <strong>{metrics?.potentialMatchCount ?? 0}</strong>
              </div>
              <div className="status-mini-tile">
                <span>Awaiting Verification</span>
                <strong>{metrics?.awaitingVerificationCount ?? 0}</strong>
              </div>
              <div className="status-mini-tile">
                <span>Ready for Handover</span>
                <strong>{metrics?.readyForHandoverCount ?? 0}</strong>
              </div>
            </div>
          </section>

          <section className="card">
            <h2 className="panel-heading">Recent Audit Activity</h2>
            <p className="panel-sub">Anonymized resolution log (zero personal information retained).</p>

            {metrics?.recentActivity?.length > 0 ? (
              <ul className="activity-list">
                {metrics.recentActivity.map((entry, idx) => (
                  <li key={`${entry.timestamp}-${idx}`} className="activity-item">
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                        {entry.eventType === 'rejected_purged' ? 'Rejected Case Purged' : 'Match Resolved & Purged'}
                      </div>
                      <div className="cell-secondary">
                        {entry.resolvedCategory || 'Uncategorized'}
                        {typeof entry.timeToResolveDays === 'number'
                          ? ` · ${entry.timeToResolveDays}d turnaround`
                          : ''}
                        {entry.caseRefDigest ? ` · #${entry.caseRefDigest}` : ''}
                      </div>
                    </div>
                    <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                      {formatShortDate(entry.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty-state-box" style={{ padding: '1.75rem 1rem' }}>
                <Clock size={26} aria-hidden="true" />
                <p className="empty-state-desc">No completed resolutions logged yet.</p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Lost Reports */}
      {activeTab === 'lost' && (
        <section className="admin-tab-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} aria-label="Lost Reports">
          {renderFilterToolbar('lost', lostFilters)}
          {renderCaseTable('lost', lostState, lostFilters)}
        </section>
      )}

      {/* TAB 3: Found Registrations */}
      {activeTab === 'found' && (
        <section className="admin-tab-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} aria-label="Found Registrations">
          {renderFilterToolbar('found', foundFilters)}
          {renderCaseTable('found', foundState, foundFilters)}
        </section>
      )}

      {/* TAB 4: Rejected Records */}
      {activeTab === 'rejected' && (
        <section className="admin-tab-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} aria-label="Rejected records">
          <div className="alert-box alert-info" style={{ marginBottom: 0 }}>
            <Lock size={18} className="alert-icon" aria-hidden="true" />
            <div className="alert-content">
              Records marked <strong>Rejected</strong> remain here for review or reopening. Staff can permanently purge them to remove personal information and photos immediately.
            </div>
          </div>

          {rejectedState.loading ? (
            <div className="empty-state-box"><p className="empty-state-desc">Loading rejected records...</p></div>
          ) : rejectedState.lost.length === 0 && rejectedState.found.length === 0 ? (
            <div className="empty-state-box">
              <ArchiveX size={32} aria-hidden="true" />
              <h3 className="empty-state-title">No rejected records</h3>
              <p className="empty-state-desc">Cases closed as invalid or duplicate will appear here.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="case-table">
                <thead>
                  <tr>
                    <th>Type &amp; Ref</th>
                    <th>Item</th>
                    <th>Contact</th>
                    <th>Filed</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ...rejectedState.lost.map((r) => ({ kind: 'lost', record: r })),
                    ...rejectedState.found.map((r) => ({ kind: 'found', record: r })),
                  ].map(({ kind, record }) => (
                    <tr key={`${kind}-${record._id}`}>
                      <td>
                        <span className="ref-chip">{getDisplayReference(record, kind)}</span>
                        <span className="cell-secondary">{kind === 'lost' ? 'Lost Report' : 'Found Item'}</span>
                      </td>
                      <td>
                        <span className="cell-primary">{record.itemName}</span>
                        <span className="cell-secondary">{kind === 'lost' ? record.itemCategory : record.category}</span>
                      </td>
                      <td>
                        <span className="cell-primary">{kind === 'lost' ? record.studentName : record.name}</span>
                        <span className="cell-secondary">{kind === 'lost' ? record.studentRollNumber : record.rollNumber}</span>
                      </td>
                      <td className="font-mono" style={{ fontSize: '0.76rem' }}>
                        {formatShortDate(record.createdAt)}
                      </td>
                      <td>
                        <div className="cell-actions">
                          <Button variant="secondary" className="btn-sm" icon={Eye} onClick={() => openInspect(kind, record)}>
                            Inspect
                          </Button>
                          <Button
                            variant="danger"
                            className="btn-sm"
                            icon={Trash2}
                            onClick={() => setPurgeTarget({ kind, record })}
                          >
                            Purge
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* MODAL: Inspect & Update Case Details */}
      {inspectTarget && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="inspect-modal-title">
          <div className="modal-dialog animate-fade-in-up">
            <div className="modal-header">
              <div>
                <span className="kicker">
                  {inspectTarget.kind === 'lost' ? 'LOST REPORT DOSSIER' : 'FOUND ITEM DOSSIER'} &middot;{' '}
                  {getDisplayReference(inspectTarget.record, inspectTarget.kind)}
                </span>
                <h2 id="inspect-modal-title" className="modal-title">
                  {inspectTarget.record.itemName}
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => !isSavingDetail && setInspectTarget(null)}
                disabled={isSavingDetail}
                aria-label="Close case details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="detail-grid detail-grid-2">
              <div className={`detail-box ${inspectTarget.kind === 'lost' ? 'detail-box-lost' : 'detail-box-found'}`}>
                <dl className="detail-dl">
                  <div className="detail-row">
                    <dt>Status</dt>
                    <dd style={{ marginTop: 4 }}><StatusBadge status={inspectTarget.record.status} /></dd>
                  </div>
                  <div className="detail-row">
                    <dt>Category</dt>
                    <dd>{inspectTarget.kind === 'lost' ? inspectTarget.record.itemCategory : inspectTarget.record.category}</dd>
                  </div>
                  <div className="detail-row">
                    <dt>Characteristics</dt>
                    <dd>{inspectTarget.kind === 'lost' ? inspectTarget.record.itemCharacteristics : inspectTarget.record.characteristics}</dd>
                  </div>
                  <div className="detail-row">
                    <dt>{inspectTarget.kind === 'lost' ? 'Approximate Lost Location' : 'Found Location'}</dt>
                    <dd>{inspectTarget.kind === 'lost' ? inspectTarget.record.approxLostLocation : inspectTarget.record.location}</dd>
                  </div>
                  {inspectTarget.kind === 'lost' && (
                    <div className="detail-row">
                      <dt>Approximate Lost Time</dt>
                      <dd>{formatDateTime(inspectTarget.record.approxLostTime)}</dd>
                    </div>
                  )}
                  <div className="detail-row">
                    <dt>{inspectTarget.kind === 'lost' ? 'Student (Authorized View)' : 'Finder (Authorized View)'}</dt>
                    <dd>
                      <strong>{inspectTarget.kind === 'lost' ? inspectTarget.record.studentName : inspectTarget.record.name}</strong>{' '}
                      <span className="font-mono" style={{ fontSize: '0.82rem' }}>
                        ({inspectTarget.kind === 'lost' ? inspectTarget.record.studentRollNumber : inspectTarget.record.rollNumber})
                      </span>
                    </dd>
                  </div>
                  <div className="detail-row">
                    <dt>Contact</dt>
                    <dd>
                      {inspectTarget.kind === 'lost' ? inspectTarget.record.studentEmail : inspectTarget.record.email}
                      <br />
                      {inspectTarget.kind === 'lost' ? inspectTarget.record.studentPhone : inspectTarget.record.phone}
                    </dd>
                  </div>
                  <div className="detail-row">
                    <dt>Filed At</dt>
                    <dd className="font-mono" style={{ fontSize: '0.82rem' }}>{formatDateTime(inspectTarget.record.createdAt)}</dd>
                  </div>
                </dl>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <SecureEvidenceImage
                  filename={inspectTarget.record.itemImage}
                  label={inspectTarget.kind === 'lost' ? 'Reference Photo' : 'Found Item Photo'}
                />
                {inspectTarget.kind === 'found' && inspectTarget.record.locationImage && (
                  <SecureEvidenceImage
                    filename={inspectTarget.record.locationImage}
                    label="Location Photo"
                  />
                )}
              </div>
            </div>

            <form onSubmit={handleSaveDetail} className="detail-box" style={{ marginTop: '1.25rem' }}>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', color: 'var(--ink-primary)' }}>
                Case Management Updates
              </h3>
              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label htmlFor="detail-status" className="form-label">Workflow Status</label>
                  <select
                    id="detail-status"
                    className="form-control"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    disabled={isSavingDetail}
                  >
                    {getStatusSelectOptions(inspectTarget.kind).map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Resolution Note</label>
                  <p className="form-help-hint">
                    To mark a case as <strong>Resolved</strong>, stage one Lost Report and one Found Registration together and use the Match Resolution workflow.
                  </p>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="detail-notes" className="form-label">Confidential Staff Notes</label>
                <textarea
                  id="detail-notes"
                  className="form-control"
                  rows={3}
                  maxLength={2000}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Record verification steps, handover shelf number, or follow-up notes..."
                  disabled={isSavingDetail}
                />
                <span className="form-help-hint">Notes are purged permanently when this case is resolved.</span>
              </div>

              <div className="modal-actions" style={{ marginTop: '0.5rem', paddingTop: '0.85rem' }}>
                {inspectTarget.record.status !== 'rejected' && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      if (inspectTarget.kind === 'lost') setStagedLost(inspectTarget.record);
                      else setStagedFound(inspectTarget.record);
                      setInspectTarget(null);
                    }}
                  >
                    Stage for Match
                  </Button>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  icon={Save}
                  loading={isSavingDetail}
                  loadingText="Saving..."
                >
                  Save Updates
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Side-by-Side Manual Resolution & Data Purge */}
      {isResolveModalOpen && stagedLost && stagedFound && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="resolve-modal-title">
          <div className="modal-dialog modal-dialog-danger animate-fade-in-up">
            <div className="modal-header">
              <div>
                <span className="kicker" style={{ color: 'var(--danger)' }}>
                  <AlertTriangle size={13} aria-hidden="true" />
                  <span>IRREVERSIBLE RESOLUTION &amp; PURGE</span>
                </span>
                <h2 id="resolve-modal-title" className="modal-title">
                  Compare &amp; Confirm Match Resolution
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => !isResolving && setIsResolveModalOpen(false)}
                disabled={isResolving}
                aria-label="Close resolution dialog"
              >
                <X size={20} />
              </button>
            </div>

            <ErrorMessage
              title="Resolution failed"
              message={resolveError}
              onDismiss={() => setResolveError('')}
            />

            <div className="detail-grid detail-grid-2">
              <div className="detail-box detail-box-lost">
                <span className="kicker">LOST REPORT &middot; {getDisplayReference(stagedLost, 'lost')}</span>
                <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem' }}>{stagedLost.itemName}</h3>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{stagedLost.itemCharacteristics}</p>
                <dl className="detail-dl" style={{ fontSize: '0.84rem' }}>
                  <div className="detail-row"><dt>Category</dt><dd>{stagedLost.itemCategory}</dd></div>
                  <div className="detail-row"><dt>Location</dt><dd>{stagedLost.approxLostLocation}</dd></div>
                  <div className="detail-row"><dt>Student</dt><dd>{stagedLost.studentName} ({stagedLost.studentRollNumber})</dd></div>
                  <div className="detail-row"><dt>Record ID</dt><dd className="font-mono" style={{ fontSize: '0.72rem' }}>{stagedLost._id}</dd></div>
                </dl>
                <SecureEvidenceImage filename={stagedLost.itemImage} label="Lost Reference Photo" />
              </div>

              <div className="detail-box detail-box-found">
                <span className="kicker kicker-forest">FOUND ITEM &middot; {getDisplayReference(stagedFound, 'found')}</span>
                <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem' }}>{stagedFound.itemName}</h3>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{stagedFound.characteristics}</p>
                <dl className="detail-dl" style={{ fontSize: '0.84rem' }}>
                  <div className="detail-row"><dt>Category</dt><dd>{stagedFound.category}</dd></div>
                  <div className="detail-row"><dt>Location</dt><dd>{stagedFound.location}</dd></div>
                  <div className="detail-row"><dt>Finder</dt><dd>{stagedFound.name} ({stagedFound.rollNumber})</dd></div>
                  <div className="detail-row"><dt>Record ID</dt><dd className="font-mono" style={{ fontSize: '0.72rem' }}>{stagedFound._id}</dd></div>
                </dl>
                <SecureEvidenceImage filename={stagedFound.itemImage} label="Found Evidence Photo" />
              </div>
            </div>

            <div className="form-group" style={{ marginTop: '1.15rem', maxWidth: 340 }}>
              <label htmlFor="resolved-category" className="form-label">Audit Log Category</label>
              <select
                id="resolved-category"
                className="form-control"
                value={resolvedCategory}
                onChange={(e) => setResolvedCategory(e.target.value)}
                disabled={isResolving}
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div className="alert-box alert-danger" style={{ marginTop: '1.15rem', marginBottom: 0 }}>
              <AlertTriangle size={18} className="alert-icon" aria-hidden="true" />
              <div className="alert-content">
                <strong>Confirming this resolution will permanently:</strong>
                <ul className="purge-consequences-list">
                  <li>Delete LostReport <strong>{getDisplayReference(stagedLost, 'lost')}</strong> ({stagedLost._id}) and personal contact data.</li>
                  <li>Delete FoundQuery <strong>{getDisplayReference(stagedFound, 'found')}</strong> ({stagedFound._id}) and personal contact data.</li>
                  <li>Remove associated uploaded images from server storage.</li>
                  <li>Retain only an anonymized AuditLog entry (timestamp, staff ID, category, turnaround days, non-reversible digest).</li>
                </ul>
              </div>
            </div>

            <label className="confirm-checkbox-row">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                disabled={isResolving}
              />
              <span>I have verified ownership in person and confirm permanent deletion of both operational records and photos.</span>
            </label>

            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={() => setIsResolveModalOpen(false)}
                disabled={isResolving}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                icon={CheckCircle2}
                disabled={!confirmChecked || isResolving}
                loading={isResolving}
                loadingText="Resolving & Purging..."
                onClick={handleConfirmResolve}
              >
                Confirm Match &amp; Purge Data
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Purge Single Rejected Record */}
      {purgeTarget && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="purge-rej-title">
          <div className="modal-dialog modal-dialog-danger animate-fade-in-up" style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <div>
                <span className="kicker" style={{ color: 'var(--danger)' }}>PERMANENT DELETION</span>
                <h2 id="purge-rej-title" className="modal-title">Purge Rejected Record?</h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => !isPurging && setPurgeTarget(null)}
                disabled={isPurging}
                aria-label="Close dialog"
              >
                <X size={20} />
              </button>
            </div>
            <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
              This permanently removes <strong>{getDisplayReference(purgeTarget.record, purgeTarget.kind)}</strong> ({purgeTarget.record.itemName}), its contact details, and attached images from operational storage. A minimal anonymized audit entry will be recorded.
            </p>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setPurgeTarget(null)} disabled={isPurging}>
                Cancel
              </Button>
              <Button
                variant="danger"
                icon={Trash2}
                loading={isPurging}
                loadingText="Purging..."
                onClick={handleConfirmPurgeRejected}
              >
                Permanently Purge
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
