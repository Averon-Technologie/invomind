import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  RefreshCw,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { apiRequest, ApiClientError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type {
  AdminPlatformOverviewResponse,
  AnalyticsOverviewResponse,
  DetailedHealthResponse,
  InvoiceBreakdownResponse,
  ProcessingPerformanceResponse,
} from '../types/api';
import { Badge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import {
  formatCurrencyWhole,
  formatDurationSeconds,
  formatNumber,
  humanize,
} from '../utils/format';

const ICON = { size: 16, strokeWidth: 1.5 } as const;

function CountRows({ rows, empty }: { rows: { code: string; count: number }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-xs text-ink-3">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {rows.map((r) => (
        <li key={r.code} className="flex items-center justify-between gap-3 py-2 text-xs">
          <span className="font-mono text-ink-2">{r.code}</span>
          <span className="tabular-nums text-ink">{formatNumber(r.count)}</span>
        </li>
      ))}
    </ul>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-ink-2">{label}</div>
      <div className="mt-1 font-display text-3xl tabular-nums text-ink">{value}</div>
    </div>
  );
}

/** Round a pixel height to the 4px grid. */
const snap = (px: number) => Math.round(px / 4) * 4;

export function DashboardPage() {
  const { user, activeOrganizationId } = useAuth();
  const [platformOverview, setPlatformOverview] =
    useState<AdminPlatformOverviewResponse | null>(null);
  const [overview, setOverview] = useState<AnalyticsOverviewResponse | null>(null);
  const [breakdown, setBreakdown] = useState<InvoiceBreakdownResponse | null>(null);
  const [perf, setPerf] = useState<ProcessingPerformanceResponse | null>(null);
  const [health, setHealth] = useState<DetailedHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isSuperAdmin = user?.role_name === 'super_admin';

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const orgParam = activeOrganizationId ? { organization_id: activeOrganizationId } : undefined;
      const canFetchOrgAnalytics = Boolean(activeOrganizationId);

      const [hl, plat, ov, br, pf] = await Promise.all([
        apiRequest<DetailedHealthResponse>('/api/v1/health', { auth: false }),
        isSuperAdmin
          ? apiRequest<AdminPlatformOverviewResponse>('/api/v1/admin/overview')
          : Promise.resolve(null),
        canFetchOrgAnalytics
          ? apiRequest<AnalyticsOverviewResponse>('/api/v1/analytics/overview', { params: orgParam })
          : Promise.resolve(null),
        canFetchOrgAnalytics
          ? apiRequest<InvoiceBreakdownResponse>('/api/v1/analytics/invoices', { params: orgParam })
          : Promise.resolve(null),
        canFetchOrgAnalytics
          ? apiRequest<ProcessingPerformanceResponse>('/api/v1/analytics/processing-performance', {
              params: orgParam,
            })
          : Promise.resolve(null),
      ]);
      setHealth(hl);
      setPlatformOverview(plat);
      setOverview(ov);
      setBreakdown(br);
      setPerf(pf);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load the overview.');
    } finally {
      setLoading(false);
    }
  }, [activeOrganizationId, isSuperAdmin]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) return <Spinner label="Loading overview" />;
  if (error) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 text-sm text-signal-bad">{error}</div>
    );
  }

  const stages = overview ? Object.entries(overview.status_breakdown) : [];
  const maxStage = Math.max(...stages.map(([, count]) => count), 1);
  const vendors = breakdown?.top_vendors ?? [];
  const maxSpend = Math.max(...vendors.map((v) => Number(v.total_spend) || 0), 1);

  return (
    <div className="stagger space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl text-ink">Overview</h1>
          <p className="mt-1 text-sm text-ink-2">
            Invoice volume, review status, spend and processing times.
          </p>
        </div>
        <div className="flex w-full items-center gap-3 sm:w-auto">
          <Button
            variant="secondary"
            icon={RefreshCw}
            onClick={() => void loadDashboard()}
            className="flex-1 sm:flex-none"
          >
            Refresh
          </Button>
          <ButtonLink to="/invoices" variant="primary" icon={Upload} className="flex-1 sm:flex-none">
            Upload invoice
          </ButtonLink>
        </div>
      </div>

      {platformOverview && (
        <Card title="Platform summary" subtitle="Totals across all organizations">
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Organizations" value={formatNumber(platformOverview.total_organizations)} />
            <Stat label="Active organizations" value={formatNumber(platformOverview.active_organizations)} />
            <Stat label="Users" value={formatNumber(platformOverview.total_users)} />
            <Stat label="Active users" value={formatNumber(platformOverview.active_users)} />
            <Stat label="Invoices" value={formatNumber(platformOverview.total_invoices)} />
            <Stat label="Synced to ERP" value={formatNumber(platformOverview.total_erp_synced_invoices)} />
          </div>
          {!activeOrganizationId && (
            <p className="mt-4 text-xs text-ink-2">
              No organization selected. Create or select one in{' '}
              <Link to="/organization" className="text-accent underline hover:text-accent-hover">
                Organization settings
              </Link>{' '}
              to see its analytics.
            </p>
          )}
        </Card>
      )}

      {overview && (
        <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-surface p-5">
            <div className="flex items-center justify-between text-xs text-ink-2">
              <span>Total invoices</span>
              <FileText {...ICON} className="text-ink-3" />
            </div>
            <div className="mt-2 font-display text-5xl tabular-nums text-ink">
              {formatNumber(overview.total_invoices)}
            </div>
            <div className="mt-1 text-xs tabular-nums text-ink-3">
              Gross value {formatCurrencyWhole(overview.total_amount)}
            </div>
          </div>

          <div className="bg-surface p-5">
            <div className="flex items-center justify-between text-xs text-ink-2">
              <span>Pending review</span>
              <Clock {...ICON} className="text-ink-3" />
            </div>
            <div className="mt-2 font-display text-5xl tabular-nums text-accent">
              {formatNumber(overview.pending_review_count)}
            </div>
            <div className="mt-1 text-xs tabular-nums text-ink-3">
              {formatNumber(overview.duplicate_flagged_count)} flagged as duplicates
            </div>
          </div>

          <div className="bg-surface p-5">
            <div className="flex items-center justify-between text-xs text-ink-2">
              <span>Approved or synced to ERP</span>
              <CheckCircle2 {...ICON} className="text-ink-3" />
            </div>
            <div className="mt-2 font-display text-5xl tabular-nums text-ink">
              {formatNumber(overview.approved_count + overview.erp_synced_count)}
            </div>
            <div className="mt-1 text-xs tabular-nums text-ink-3">
              Cleared spend {formatCurrencyWhole(overview.approved_amount)}
            </div>
          </div>

          <div className="bg-surface p-5">
            <div className="flex items-center justify-between text-xs text-ink-2">
              <span>Average confidence</span>
              <TrendingUp {...ICON} className="text-ink-3" />
            </div>
            <div className="mt-2 font-display text-5xl tabular-nums text-ink">
              {overview.average_extraction_confidence !== null
                ? `${Math.round(overview.average_extraction_confidence * 100)}%`
                : '—'}
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs tabular-nums text-ink-3">
              <AlertTriangle {...ICON} className="shrink-0" />
              <span>
                {formatNumber(overview.high_risk_anomaly_count)} high-risk{' '}
                {overview.high_risk_anomaly_count === 1 ? 'invoice' : 'invoices'}
              </span>
            </div>
          </div>
        </div>
      )}

      {overview && breakdown && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Invoices by stage" subtitle="Count per current stage" className="lg:col-span-2">
            {stages.length === 0 ? (
              <p className="text-sm text-ink-3">No invoices uploaded yet.</p>
            ) : (
              <ul className="flex gap-3 overflow-x-auto" aria-label="Invoices by stage">
                {stages.map(([statusKey, count], idx) => {
                  const pct = overview.total_invoices
                    ? Math.round((count / overview.total_invoices) * 100)
                    : 0;
                  const barHeight = count === 0 ? 0 : Math.max(4, snap((count / maxStage) * 176));
                  const highlight = statusKey === 'pending_review';
                  return (
                    <li
                      key={statusKey}
                      className="min-w-16 flex-1"
                      title={`${humanize(statusKey)}: ${count} (${pct}%)`}
                    >
                      <div className="flex h-52 flex-col items-center justify-end gap-1 border-b border-line-strong">
                        <span className="text-sm font-medium tabular-nums text-ink">
                          {formatNumber(count)}
                        </span>
                        <div
                          className={`bar-grow w-full max-w-12 rounded-t-sm ${highlight ? 'bg-accent' : 'bg-bar'}`}
                          style={{ height: barHeight, animationDelay: `${320 + idx * 70}ms` }}
                        />
                      </div>
                      <div className="mt-2 h-8 text-center text-xs leading-4 text-ink-2">
                        {humanize(statusKey)}
                      </div>
                      <div className="mt-1 text-center text-xs tabular-nums text-ink-3">{pct}%</div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card title="Top vendors by spend" subtitle="All invoices in this organization">
            {vendors.length === 0 ? (
              <p className="text-sm text-ink-3">No vendor spend recorded yet.</p>
            ) : (
              <ol className="space-y-4">
                {vendors.map((v, idx) => {
                  const spend = Number(v.total_spend) || 0;
                  return (
                    <li key={`${v.vendor_id ?? 'none'}-${idx}`}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate text-ink">{v.vendor_name}</span>
                        <span className="shrink-0 tabular-nums text-ink">
                          {formatCurrencyWhole(v.total_spend)}
                        </span>
                      </div>
                      <div className="mt-1 text-xs tabular-nums text-ink-3">
                        {formatNumber(v.invoice_count)} {v.invoice_count === 1 ? 'invoice' : 'invoices'}
                      </div>
                      <div className="mt-2 h-1 rounded-sm bg-sunken">
                        <div
                          className="h-full rounded-sm bg-bar"
                          style={{ width: `${Math.round((spend / maxSpend) * 100)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {perf && (
          <Card
            title="Pipeline performance"
            subtitle={`${formatNumber(perf.total_validation_runs)} validation runs: ${formatNumber(
              perf.validation_passed_count
            )} passed, ${formatNumber(perf.validation_failed_count)} failed`}
            className="lg:col-span-3"
          >
            {perf.agent_performance.length === 0 ? (
              <p className="text-sm text-ink-3">Run the pipeline on an invoice to see agent metrics.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-ink-3">
                      <th className="pb-3 font-medium">Agent</th>
                      <th className="pb-3 text-right font-medium">Runs</th>
                      <th className="pb-3 text-right font-medium">Fallbacks</th>
                      <th className="pb-3 text-right font-medium">Average time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {perf.agent_performance.map((ag) => (
                      <tr key={ag.agent_name}>
                        <td className="py-3 text-ink">
                          <span className="inline-flex items-center gap-2">
                            <Cpu {...ICON} className="text-ink-3" />
                            {ag.agent_name}
                          </span>
                        </td>
                        <td className="py-3 text-right tabular-nums text-ink">{formatNumber(ag.runs)}</td>
                        <td className="py-3 text-right tabular-nums text-ink">
                          {formatNumber(ag.fallback_runs)}
                        </td>
                        <td className="py-3 text-right tabular-nums text-ink">
                          {ag.avg_duration_ms !== null ? `${formatNumber(ag.avg_duration_ms)} ms` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

        {health && (
          <Card
            title="System health"
            subtitle={`Environment: ${health.environment}`}
            className={perf ? 'lg:col-span-2' : 'lg:col-span-5'}
          >
            <ul className="divide-y divide-line">
              {Object.entries(health.checks).map(([key, check]) => (
                <li key={key} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <div className="text-sm text-ink">{humanize(key)}</div>
                    <div className="mt-1 text-xs text-ink-3">{check.detail}</div>
                  </div>
                  <Badge>{check.status}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {perf && (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card
            title="Turnaround and exceptions"
            subtitle="Measured from invoice arrival, processing, approval and ERP timestamps"
            className="lg:col-span-2"
          >
            <div className="space-y-6 text-xs">
              <div className="grid grid-cols-3 gap-4">
                <Stat label="Arrival to processed" value={formatDurationSeconds(perf.avg_seconds_to_processed)} />
                <Stat label="Arrival to approved" value={formatDurationSeconds(perf.avg_seconds_to_approved)} />
                <Stat label="Approved to ERP sync" value={formatDurationSeconds(perf.avg_seconds_to_erp_sync)} />
              </div>

              <div>
                <div className="mb-2 font-medium text-ink-2">Active exceptions</div>
                {Object.keys(perf.exception_breakdown || {}).length === 0 ? (
                  <p className="text-ink-3">No active exceptions.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {Object.entries(perf.exception_breakdown).map(([key, count]) => (
                      <li key={key} className="flex items-center justify-between gap-3 py-2">
                        <span className="text-ink-2">{humanize(key)}</span>
                        <span className="tabular-nums text-ink">{formatNumber(count)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {perf.bottlenecks.length > 0 && (
                <div className="border-t border-line pt-4">
                  <div className="mb-2 font-medium text-ink-2">Bottleneck alerts</div>
                  <ul className="divide-y divide-line">
                    {perf.bottlenecks.map((alert, idx) => (
                      <li key={idx} className="py-2 text-ink-2">
                        {alert}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Card>

          <Card
            title="Recurring failures and missing fields"
            subtitle="Patterns from stored validation and extraction records"
            className="lg:col-span-3"
            actions={
              <ButtonLink to="/action-center" variant="link" chevron>
                Open action center
              </ButtonLink>
            }
          >
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-xs font-medium text-ink-2">Top validation failures</div>
                <CountRows
                  rows={perf.top_validation_errors}
                  empty="No recurring validation failures recorded."
                />
              </div>
              <div>
                <div className="mb-2 text-xs font-medium text-ink-2">Top missing fields</div>
                <CountRows rows={perf.top_missing_fields} empty="No missing fields recorded yet." />
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
