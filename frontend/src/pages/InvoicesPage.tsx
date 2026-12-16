import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Cpu,
  ExternalLink,
  History,
  Mail,
  Play,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest, ApiClientError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type {
  BulkEnqueueResponse,
  BulkUploadResponse,
  InvoiceListItem,
  InvoiceUploadResponse,
  JobStatusResponse,
  Paginated,
  UploadHistoryItem,
} from '../types/api';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { formatBytes, formatCurrency, formatDateTime, formatShortDate } from '../utils/format';
import { Button, ButtonLink, tabClass } from '../components/ui/Button';

export function InvoicesPage() {
  const { activeOrganizationId, hasPermission } = useAuth();
  const { notifyError, notifySuccess } = useToast();

  const [tab, setTab] = useState<'list' | 'single' | 'bulk' | 'history'>('list');
  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Single upload form state
  const [singleFile, setSingleFile] = useState<File | null>(null);
  const [invNumber, setInvNumber] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [uploading, setUploading] = useState(false);

  // Bulk upload state
  const [bulkFiles, setBulkFiles] = useState<FileList | null>(null);
  const [bulkResult, setBulkResult] = useState<BulkUploadResponse | null>(null);

  // History state
  const [historyItems, setHistoryItems] = useState<UploadHistoryItem[]>([]);

  // Active job tracker & multi-select bulk enqueue
  const [activeJob, setActiveJob] = useState<JobStatusResponse | null>(null);
  const [busyInvoiceId, setBusyInvoiceId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkQueueBusy, setBulkQueueBusy] = useState(false);
  const [emailSyncReport, setEmailSyncReport] = useState<{
    messages_scanned: number;
    invoices_ingested: number;
    attachments_failed: number;
    failures: { filename: string; error_code: string; reason: string }[];
    details: Record<string, unknown>;
  } | null>(null);

  const orgParam = activeOrganizationId ? { organization_id: activeOrganizationId } : {};

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<Paginated<InvoiceListItem>>('/api/v1/invoices', {
        params: {
          page,
          page_size: 15,
          status: statusFilter || undefined,
          search: search.trim() || undefined,
          ...orgParam,
        },
      });
      setInvoices(res.items);
      setTotal(res.total);
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Failed to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search, activeOrganizationId, notifyError]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await apiRequest<Paginated<UploadHistoryItem>>(
        '/api/v1/invoices/uploads/history',
        { params: { page: 1, page_size: 30, include_failed: true, ...orgParam } }
      );
      setHistoryItems(res.items);
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Failed to load upload history.');
    }
  }, [activeOrganizationId, notifyError]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  useEffect(() => {
    if (tab === 'history') void loadHistory();
  }, [tab, loadHistory]);

  // Poll active background job until terminal status
  useEffect(() => {
    if (!activeJob || ['completed', 'failed', 'skipped_idempotent'].includes(activeJob.status)) {
      return;
    }
    const timer = window.setInterval(async () => {
      try {
        const updated = await apiRequest<JobStatusResponse>(`/api/v1/jobs/${activeJob.task_id}`, {
          params: orgParam,
        });
        setActiveJob(updated);
        if (['completed', 'failed'].includes(updated.status)) {
          void loadInvoices();
          if (updated.status === 'completed') {
            notifySuccess(`Background job completed for Invoice #${updated.invoice_id}.`);
          } else {
            notifyError(updated.error || 'Background job failed.');
          }
        }
      } catch {
        // ignore transient poll error
      }
    }, 1200);
    return () => window.clearInterval(timer);
  }, [activeJob, loadInvoices, notifyError, notifySuccess]);

  const handleSingleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!singleFile) {
      notifyError('Please choose an invoice file (PDF, JPG, PNG, TIFF).');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', singleFile);
      if (invNumber.trim()) fd.append('invoice_number', invNumber.trim());
      if (poNumber.trim()) fd.append('purchase_order_number', poNumber.trim());
      if (vendorName.trim()) fd.append('vendor_name', vendorName.trim());
      if (activeOrganizationId) fd.append('organization_id', String(activeOrganizationId));

      const res = await apiRequest<InvoiceUploadResponse>('/api/v1/invoices/upload', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      notifySuccess(`Uploaded Invoice #${res.invoice.id} securely.`);
      setSingleFile(null);
      setInvNumber('');
      setPoNumber('');
      setVendorName('');
      setTab('list');
      void loadInvoices();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleBulkUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!bulkFiles || bulkFiles.length === 0) {
      notifyError('Select at least one invoice file.');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      Array.from(bulkFiles).forEach((file) => fd.append('files', file));
      if (activeOrganizationId) fd.append('organization_id', String(activeOrganizationId));

      const res = await apiRequest<BulkUploadResponse>('/api/v1/invoices/bulk-upload', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setBulkResult(res);
      notifySuccess(`Bulk upload finished: ${res.uploaded_count} stored, ${res.failed_count} failed.`);
      void loadInvoices();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Bulk upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleEmailSync = async () => {
    try {
      const res = await apiRequest<{
        invoices_ingested: number;
        messages_scanned: number;
        attachments_failed: number;
        failures: { filename: string; error_code: string; reason: string }[];
        details: Record<string, unknown>;
      }>('/api/v1/invoices/intake/email-sync', { method: 'POST', params: orgParam });
      setEmailSyncReport(res);
      notifySuccess(
        `Scanned ${res.messages_scanned} emails, ingested ${res.invoices_ingested} invoice(s).`
      );
      void loadInvoices();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Email sync failed.');
    }
  };

  const handleRunPipeline = async (invoiceId: number) => {
    setBusyInvoiceId(invoiceId);
    try {
      const res = await apiRequest<{ final_invoice_status: string }>(
        `/api/v1/invoices/${invoiceId}/run-pipeline`,
        { method: 'POST', params: orgParam }
      );
      notifySuccess(`AI pipeline completed: status is "${res.final_invoice_status}".`);
      void loadInvoices();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Pipeline failed.');
    } finally {
      setBusyInvoiceId(null);
    }
  };

  const handleEnqueue = async (invoiceId: number) => {
    setBusyInvoiceId(invoiceId);
    try {
      const enq = await apiRequest<{ task_id: string; status: string; backend_mode: string }>(
        `/api/v1/invoices/${invoiceId}/enqueue`,
        { method: 'POST', params: orgParam }
      );
      setActiveJob({
        task_id: enq.task_id,
        invoice_id: invoiceId,
        task_name: 'invmind.process_invoice',
        backend_mode: enq.backend_mode,
        status: enq.status,
        result: null,
        error: null,
      });
      notifySuccess(`Queued Invoice #${invoiceId} in background (${enq.backend_mode}).`);
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Failed to enqueue job.');
    } finally {
      setBusyInvoiceId(null);
    }
  };

  const handleDelete = async (invoiceId: number) => {
    if (!window.confirm(`Delete Invoice #${invoiceId}? This removes the stored file as well.`)) {
      return;
    }
    try {
      await apiRequest(`/api/v1/invoices/${invoiceId}`, {
        method: 'DELETE',
        params: orgParam,
      });
      notifySuccess(`Invoice #${invoiceId} deleted.`);
      void loadInvoices();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Delete failed.');
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectableInvoices = invoices.filter(
    (inv) => !['approved', 'erp_synced'].includes(inv.status)
  );

  const handleBulkEnqueue = async () => {
    if (selectedIds.length === 0) return;
    setBulkQueueBusy(true);
    try {
      const res = await apiRequest<BulkEnqueueResponse>('/api/v1/invoices/bulk-enqueue', {
        method: 'POST',
        params: orgParam,
        body: { invoice_ids: selectedIds },
      });
      notifySuccess(`Queued ${res.queued_count} of ${res.total_requested} invoice(s) asynchronously.`);
      setSelectedIds([]);
      if (res.jobs[0]) {
        const first = res.jobs[0];
        setActiveJob({
          task_id: first.task_id,
          invoice_id: first.invoice_id,
          task_name: 'invmind.process_invoice',
          backend_mode: first.backend_mode,
          status: first.status,
          result: null,
          error: null,
        });
      }
      void loadInvoices();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Bulk enqueue failed.');
    } finally {
      setBulkQueueBusy(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 15));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Invoices &amp; Intake</h1>
          <p className="text-sm text-slate-500">
            Upload single or bulk invoices, sync via email, inspect extraction, and track background jobs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPermission('invoices:upload') && (
            <Button variant="secondary" size="sm" icon={Mail} type="button" onClick={handleEmailSync}>Email intake sync</Button>
          )}
          <div className="inline-flex gap-1 rounded-lg bg-sunken p-1">
            <button
              type="button"
              onClick={() => setTab('list')}
              className={tabClass(tab === 'list')}
            >
              Invoice Queue ({total})
            </button>
            {hasPermission('invoices:upload') && (
              <>
                <button
                  type="button"
                  onClick={() => setTab('single')}
                  className={tabClass(tab === 'single')}
                >
                  Single Upload
                </button>
                <button
                  type="button"
                  onClick={() => setTab('bulk')}
                  className={tabClass(tab === 'bulk')}
                >
                  Bulk Upload
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setTab('history')}
              className={tabClass(tab === 'history')}
            >
              <History size={16} strokeWidth={1.5} />
              Upload History
            </button>
          </div>
        </div>
      </div>

      {/* Email Intake Sync Report Banner */}
      {emailSyncReport && (
        <div className="rounded-xl border border-line bg-surface p-4 text-xs">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-slate-900">
              Email Intake Result: {emailSyncReport.messages_scanned} email(s) scanned ·{' '}
              {emailSyncReport.invoices_ingested} ingested · {emailSyncReport.attachments_failed}{' '}
              rejected attachment(s)
            </div>
            <Button variant="ghost" size="sm" type="button" onClick={() => setEmailSyncReport(null)}>Dismiss</Button>
          </div>
          {typeof emailSyncReport.details?.reason === 'string' && (
            <p className="mt-1 text-amber-200">{emailSyncReport.details.reason}</p>
          )}
          {emailSyncReport.failures.length > 0 && (
            <div className="mt-2 space-y-1 text-red-300">
              {emailSyncReport.failures.map((f, i) => (
                <div key={`${f.filename}-${i}`}>
                  <strong>{f.filename}</strong>: {f.reason}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Background Job Status Banner */}
      {activeJob && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan/30 bg-cyan/10 px-4 py-3 text-xs text-ink">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-accent" />
            <span>
              Background Job <code className="font-mono font-semibold">{activeJob.task_id}</code> (Invoice #
              {activeJob.invoice_id}, mode: {activeJob.backend_mode})
            </span>
            <Badge>{activeJob.status}</Badge>
          </div>
          <Button variant="link" size="sm" type="button" onClick={() => setActiveJob(null)}>Dismiss</Button>
        </div>
      )}

      {tab === 'single' && (
        <Card
          title="Single Invoice Upload"
          subtitle="Supports PDF, JPG, JPEG, PNG, and TIFF up to configured size limit (magic-byte verified)"
        >
          <form onSubmit={handleSingleUpload} className="space-y-4">
            <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center">
              <Upload className="mx-auto h-7 w-7 text-slate-400" />
              <div className="mt-2 text-sm font-medium text-slate-700">
                {singleFile ? singleFile.name : 'Choose a PDF or scanned invoice image'}
              </div>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff"
                onChange={(e) => setSingleFile(e.target.files?.[0] ?? null)}
                className="mt-3 text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-night hover:file:bg-cyan-hover"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Invoice Number (Optional)
                </label>
                <input
                  type="text"
                  value={invNumber}
                  onChange={(e) => setInvNumber(e.target.value)}
                  placeholder="Auto-extracted if blank"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  PO Number (Optional)
                </label>
                <input
                  type="text"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder="PO-2026-101"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Vendor Name (Optional)
                </label>
                <input
                  type="text"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  placeholder="Auto-extracted if blank"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <Button variant="primary" size="md" type="submit" disabled={uploading}>{uploading ? 'Validating and uploading...' : 'Upload invoice'}</Button>
          </form>
        </Card>
      )}

      {tab === 'bulk' && (
        <Card
          title="Bulk Invoice Upload"
          subtitle="Upload up to 50 files at once. Invalid files are tracked individually without failing valid ones."
        >
          <form onSubmit={handleBulkUpload} className="space-y-4">
            <input
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff"
              onChange={(e) => setBulkFiles(e.target.files)}
              className="block w-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs text-slate-600"
            />
            <Button variant="primary" size="md" type="submit" disabled={uploading}>{uploading ? 'Uploading batch...' : 'Upload selected files'}</Button>
          </form>

          {bulkResult && (
            <div className="mt-5 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="font-semibold text-slate-800">
                Batch Summary: {bulkResult.uploaded_count} uploaded, {bulkResult.failed_count} failed
                (of {bulkResult.total_files})
              </div>
              {bulkResult.failed.length > 0 && (
                <div className="space-y-1 text-red-300">
                  {bulkResult.failed.map((f, idx) => (
                    <div key={`${f.filename}-${idx}`}>
                      <strong>{f.filename}</strong>: {f.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {tab === 'history' && (
        <Card
          title="Upload History & Failed Attempts"
          subtitle="Includes both stored invoice documents and rejected upload attempts"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-semibold">Event</th>
                  <th className="pb-2 font-semibold">Filename</th>
                  <th className="pb-2 font-semibold">Size</th>
                  <th className="pb-2 font-semibold">Source</th>
                  <th className="pb-2 font-semibold">Details</th>
                  <th className="pb-2 font-semibold">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {historyItems.map((h, i) => (
                  <tr key={`${h.filename}-${i}`}>
                    <td className="py-2.5">
                      <Badge tone={h.event_type === 'stored' ? 'success' : 'danger'}>
                        {h.event_type}
                      </Badge>
                    </td>
                    <td className="py-2.5 font-medium text-slate-800">{h.filename}</td>
                    <td className="py-2.5 font-mono tabular-nums">
                      {formatBytes(h.file_size_bytes)}
                    </td>
                    <td className="py-2.5 text-slate-600">{h.source_channel || '—'}</td>
                    <td className="py-2.5 text-slate-600">
                      {h.failure_reason ? (
                        <span className="text-red-300">{h.failure_reason}</span>
                      ) : h.invoice_id ? (
                        <Link
                          to={`/invoices/${h.invoice_id}`}
                          className="font-medium text-accent hover:underline"
                        >
                          Invoice #{h.invoice_id}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 text-slate-500">{formatDateTime(h.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'list' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search invoice # or PO #..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length > 0 && hasPermission('invoices:process') && (
                <Button variant="primary" size="sm" icon={Play} type="button" disabled={bulkQueueBusy} onClick={() => void handleBulkEnqueue()}>{bulkQueueBusy
                    ? 'Queueing...'
                    : `Queue ${selectedIds.length} Selected (Async)`}</Button>
              )}
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-night-field px-3 py-2 text-xs font-medium text-slate-700"
              >
              <option value="">All Statuses</option>
              <option value="uploaded">Uploaded</option>
              <option value="queued">Queued</option>
              <option value="extracted">Extracted</option>
              <option value="validated">Validated</option>
              <option value="validation_failed">Validation Failed</option>
              <option value="duplicate_flagged">Duplicate Flagged</option>
              <option value="pending_review">Pending Review</option>
              <option value="changes_requested">Changes Requested</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="erp_synced">ERP Synced</option>
            </select>
            </div>
          </div>

          {loading ? (
            <Spinner label="Loading invoices..." />
          ) : invoices.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No invoices match your filter. Click <strong>Single Upload</strong> to add one.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    {hasPermission('invoices:process') && (
                      <th className="pb-2.5 pr-2">
                        <input
                          type="checkbox"
                          aria-label="Select all unlocked invoices"
                          checked={
                            selectableInvoices.length > 0 &&
                            selectableInvoices.every((inv) => selectedIds.includes(inv.id))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds(selectableInvoices.map((inv) => inv.id));
                            } else {
                              setSelectedIds([]);
                            }
                          }}
                        />
                      </th>
                    )}
                    <th className="pb-2.5 font-semibold">Invoice</th>
                    <th className="pb-2.5 font-semibold">Date / Due</th>
                    <th className="pb-2.5 text-right font-semibold">Total</th>
                    <th className="pb-2.5 font-semibold">Confidence</th>
                    <th className="pb-2.5 font-semibold">Status</th>
                    <th className="pb-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-sunken">
                      {hasPermission('invoices:process') && (
                        <td className="py-3 pr-2">
                          {!['approved', 'erp_synced'].includes(inv.status) && (
                            <input
                              type="checkbox"
                              aria-label={`Select invoice ${inv.id}`}
                              checked={selectedIds.includes(inv.id)}
                              onChange={() => toggleSelect(inv.id)}
                            />
                          )}
                        </td>
                      )}
                      <td className="py-3">
                        <Link
                          to={`/invoices/${inv.id}`}
                          className="font-medium text-accent hover:underline"
                        >
                          {inv.invoice_number || `Invoice #${inv.id}`}
                        </Link>
                        <div className="text-[11px] text-slate-500">
                          ID #{inv.id} · {inv.source_channel}
                          {inv.purchase_order_number ? ` · PO: ${inv.purchase_order_number}` : ''}
                        </div>
                      </td>
                      <td className="py-3 font-mono text-[11px] text-slate-600 tabular-nums">
                        <div>Inv: {formatShortDate(inv.invoice_date)}</div>
                        <div>Due: {formatShortDate(inv.due_date)}</div>
                      </td>
                      <td className="py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(inv.total_amount, inv.currency)}
                      </td>
                      <td className="py-3 font-mono tabular-nums">
                        {inv.overall_confidence !== null
                          ? `${Math.round(inv.overall_confidence * 100)}%`
                          : '—'}
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge>{inv.status}</Badge>
                          {inv.requires_manual_review && (
                            <Badge tone="warning">manual review</Badge>
                          )}
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {hasPermission('invoices:process') &&
                            !['approved', 'erp_synced'].includes(inv.status) && (
                              <>
                                <Button variant="secondary" size="xs" icon={Cpu} type="button" disabled={busyInvoiceId === inv.id} onClick={() => void handleRunPipeline(inv.id)} title="Run Full AI Pipeline">AI run</Button>
                                <Button variant="secondary" size="xs" icon={Play} type="button" disabled={busyInvoiceId === inv.id} onClick={() => void handleEnqueue(inv.id)} title="Queue Background Job">Async</Button>
                              </>
                            )}
                          <ButtonLink to={`/invoices/${inv.id}`} variant="secondary" size="xs" icon={ExternalLink}>Open</ButtonLink>
                          {hasPermission('invoices:delete') &&
                            !['approved', 'erp_synced'].includes(inv.status) && (
                              <Button variant="danger" size="xs" iconOnly icon={Trash2} aria-label="Delete Invoice" type="button" onClick={() => void handleDelete(inv.id)} title="Delete Invoice" />
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
              <span className="text-slate-500">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="secondary" size="sm" type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
