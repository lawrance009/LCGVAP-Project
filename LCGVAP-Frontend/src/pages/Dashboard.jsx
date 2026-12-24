import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ChevronRight, Clock3, FileCheck2, FileText, RefreshCw, Settings2, Table2, Timer, BarChart3 } from 'lucide-react';
import api from '../services/api';
import getFileUrl from '../utils/getFileUrl';
import { useAuth } from '../context/AuthContext';
import { Avatar, Button, Skeleton, cn } from '../components/ui';
import {
  AdminSection,
  DataTable,
  StatTile,
  confirmAction,
  notifyError,
  notifySuccess,
  openProtectedFile,
  promptReason,
} from '../components/admin';
import ActivityChart from '../components/admin/charts/ActivityChart';
import BarList from '../components/admin/charts/BarList';
import SegmentedBar from '../components/admin/charts/SegmentedBar';
import { SERIES, formatNumber } from '../components/admin/charts/chartUtils';
import { useAdminPrefs } from '../components/admin/adminPrefs';

const fullNameOf = (user) => `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Graduate';
const capitalise = (v) => (v ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase() : '');
const shortDate = (value) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const exactTime = (value) => new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const relativeTime = (value, now = Date.now()) => {
  const seconds = Math.round((now - new Date(value).getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days < 7 ? `${days} d ago` : shortDate(value);
};

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

// Audit-log action codes in plain words.
const ACTIONS = {
  VERIFY: 'verified',
  REJECT: 'rejected',
  REJECT_AND_PURGE: 'rejected and removed',
  ARCHIVE_GRADUATE: 'archived',
  RESTORE_GRADUATE: 'restored',
  UPDATE_GRADUATE: 'updated',
  PURGE_ARCHIVED_GRADUATE: 'permanently deleted',
  VERIFY_DEGREE: 'verified a degree for',
  REJECT_DEGREE: 'rejected a degree for',
  PRIVATE_FILE_ACCESS: 'opened a document of',
  ADD_ADMIN: 'added administrator',
  REMOVE_ADMIN: 'removed an administrator',
};
const describe = (a) => ACTIONS[a.action] || a.action.toLowerCase().replace(/_/g, ' ');

function ChartPanel({ title, description, action, children, className }) {
  return (
    <section className={cn('rounded-panel border border-line bg-paper', className)}>
      <header className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
        <div className="min-w-0">
          <h2 className="text-body font-semibold text-ink">{title}</h2>
          {description && <p className="text-caption text-muted">{description}</p>}
        </div>
        {action}
      </header>
      <div className="px-5 pb-5">{children}</div>
    </section>
  );
}

function LiveStatus({ updatedAt, refreshing, live }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(id);
  }, []);
  return (
    <p className="flex items-center gap-2 text-caption text-muted" aria-live="polite">
      <span className="relative flex size-2" aria-hidden="true">
        {live && <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/40 motion-reduce:hidden" />}
        <span className={cn('relative inline-flex size-2 rounded-full', live ? 'bg-primary' : 'bg-faint')} />
      </span>
      {refreshing ? 'Updating' : updatedAt ? `${live ? 'Live, updated' : 'Updated'} ${relativeTime(updatedAt)}` : 'Connecting'}
    </p>
  );
}

const Dashboard = () => {
  const { user } = useAuth();
  const prefs = useAdminPrefs();
  const show = prefs.sections;
  const [analytics, setAnalytics] = useState(null);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [activityAsTable, setActivityAsTable] = useState(prefs.activityView === 'table');
  const inFlight = useRef(false);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (quiet) setRefreshing(true);
    try {
      const [analyticsRes, pendingRes] = await Promise.all([api.get('/users/stats/analytics'), api.get('/users/pending')]);
      setAnalytics(analyticsRes.data);
      setPendingUsers(Array.isArray(pendingRes.data) ? pendingRes.data : []);
      setUpdatedAt(new Date());
    } catch (error) {
      if (!quiet) notifyError(error, 'The dashboard could not be loaded.');
    } finally {
      inFlight.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Auto-refresh at the interval chosen in Settings, only while the tab is visible,
  // and once more on returning to the tab. Off means manual refresh only.
  const refreshMs = prefs.refreshSeconds * 1000;
  useEffect(() => {
    if (!refreshMs) return undefined;
    const id = setInterval(() => { if (document.visibilityState === 'visible') load({ quiet: true }); }, refreshMs);
    const onVisible = () => { if (document.visibilityState === 'visible') load({ quiet: true }); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [load, refreshMs]);

  const months = (analytics?.monthly || []).slice(-prefs.monthRange);
  const formatWhen = prefs.timeFormat === 'exact' ? exactTime : relativeTime;

  const decide = async (graduate, kind) => {
    const name = fullNameOf(graduate);
    let reason;
    if (kind === 'verify') {
      const ok = await confirmAction({ title: `Verify ${name}?`, text: 'Their record will be published on the public register.', confirmText: 'Verify graduate' });
      if (!ok) return;
    } else {
      reason = await promptReason({
        title: `Reject ${name}?`,
        text: 'The account is removed and its sessions are ended. They can register again after fixing the issue. The reason is sent to them.',
        label: 'Reason for rejection',
        confirmText: 'Reject submission',
      });
      if (!reason) return;
    }

    setBusyId(graduate.id);
    try {
      if (kind === 'verify') await api.put(`/users/${graduate.id}/verify`, {});
      else await api.put(`/users/${graduate.id}/reject`, { reason });
      notifySuccess(kind === 'verify' ? `${name} is now verified` : `${name}'s submission was rejected`);
      await load({ quiet: true });
    } catch (error) {
      notifyError(error, kind === 'verify' ? 'The graduate could not be verified.' : 'The submission could not be rejected.');
    } finally {
      setBusyId(null);
    }
  };

  const s = analytics?.summary;
  const q = analytics?.degree_queue;
  const thisMonth = s?.verified_this_month ?? 0;
  const lastMonth = s?.verified_last_month ?? 0;
  const monthDelta = thisMonth - lastMonth;

  const queueColumns = [
    {
      key: 'graduate',
      header: 'Graduate',
      render: (row) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={row.profile_photo ? getFileUrl(row.profile_photo) : null} name={fullNameOf(row)} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{fullNameOf(row)}</p>
            <p className="truncate text-muted">{row.university_name || row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'degree',
      header: 'Degree',
      hideBelow: 'md',
      render: (row) => <span className="whitespace-nowrap">{capitalise(row.degree_type) || 'Not recorded'}</span>,
    },
    {
      key: 'waiting',
      header: 'Waiting',
      hideBelow: 'lg',
      render: (row) => <span className="whitespace-nowrap text-muted">{relativeTime(row.created_at)}</span>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            disabled={!row.degree_file}
            onClick={() => openProtectedFile(row.degree_file, 'The certificate could not be opened.')}
            aria-label={`Open certificate for ${fullNameOf(row)}`}
            className="px-2"
          >
            <FileText className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
          <Button variant="danger-outline" size="sm" disabled={busyId === row.id} onClick={() => decide(row, 'reject')}>Reject</Button>
          <Button size="sm" loading={busyId === row.id} onClick={() => decide(row, 'verify')}>Verify</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-heading font-semibold text-ink">
            {greeting()}{user?.first_name ? `, ${user.first_name}` : ''}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="text-caption text-muted">
              {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
            <LiveStatus updatedAt={updatedAt} refreshing={refreshing} live={Boolean(refreshMs)} />
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="icon" to="/patron/settings" aria-label="Dashboard settings" title="Dashboard settings">
            <Settings2 className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </Button>
          <Button variant="secondary" leadingIcon={RefreshCw} onClick={() => load({ quiet: true })} disabled={refreshing || loading}>
            Refresh
          </Button>
          <Button to="/patron/degrees" leadingIcon={FileCheck2}>Review degrees</Button>
        </div>
      </header>

      {/* Headline figures */}
      {show.figures && (
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile
          label="Accounts awaiting review"
          value={pendingUsers.length}
          icon={Clock3}
          emphasis={pendingUsers.length > 0}
          note={pendingUsers.length ? 'Decide them below' : 'Nothing waiting'}
          loading={loading}
        />
        <StatTile
          label="Verified graduates"
          value={s?.verified}
          icon={BadgeCheck}
          to="/patron/graduates"
          note={loading ? null : `${formatNumber(thisMonth)} this month${monthDelta ? `, ${monthDelta > 0 ? '+' : ''}${monthDelta} vs last` : ''}`}
          loading={loading}
        />
        <StatTile
          label="Degrees awaiting review"
          value={q?.pending}
          icon={FileCheck2}
          to="/patron/degrees"
          emphasis={Boolean(q?.pending)}
          note={loading ? null : `${formatNumber(q?.verified)} verified, ${formatNumber(q?.rejected)} rejected`}
          loading={loading}
        />
        <StatTile
          label="Average time to verify"
          value={s?.avg_days_to_verify}
          icon={Timer}
          format={(v) => (v == null ? 'No data' : `${v < 1 ? '<1' : Math.round(v)} ${Math.round(v) === 1 ? 'day' : 'days'}`)}
          note="Registration to approval, last 6 months"
          loading={loading}
        />
      </div>
      )}

      {/* Trend + register status */}
      {(show.activity || show.status) && (
      <div className={cn('grid gap-4', show.activity && show.status && 'xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]')}>
        {show.activity && (
        <ChartPanel
          title="Registrations and verifications"
          description={`Graduates per month, last ${prefs.monthRange} months`}
          action={(
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={activityAsTable ? BarChart3 : Table2}
              onClick={() => setActivityAsTable((v) => !v)}
              aria-pressed={activityAsTable}
            >
              {activityAsTable ? 'Chart' : 'Table'}
            </Button>
          )}
        >
          {loading ? <Skeleton className="h-72 w-full" /> : <ActivityChart months={months} showTable={activityAsTable} />}
        </ChartPanel>
        )}

        {show.status && (
        <ChartPanel title="Register status" description="Every graduate account">
          {loading ? (
            <div className="space-y-3" aria-hidden="true"><Skeleton className="h-3 w-full" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-2/3" /></div>
          ) : (
            <>
              <p className="mb-4 text-headline leading-none font-semibold tracking-tight text-ink tabular-nums">
                {formatNumber((s?.verified || 0) + (s?.pending || 0) + (s?.archived || 0))}
                <span className="ml-2 text-caption font-normal tracking-normal text-muted">accounts</span>
              </p>
              <SegmentedBar
                label="Register status"
                parts={[
                  { key: 'verified', label: 'Verified', value: s?.verified || 0, color: SERIES.verified },
                  { key: 'pending', label: 'Awaiting review', value: s?.pending || 0, color: SERIES.registered },
                  { key: 'archived', label: 'Archived', value: s?.archived || 0, color: SERIES.neutral },
                ]}
              />
              <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-caption">
                <div>
                  <dt className="text-muted">Registered this month</dt>
                  <dd className="mt-0.5 text-title font-semibold text-ink tabular-nums">{formatNumber(s?.registered_this_month)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Verified this month</dt>
                  <dd className="mt-0.5 text-title font-semibold text-ink tabular-nums">{formatNumber(thisMonth)}</dd>
                </div>
              </dl>
            </>
          )}
        </ChartPanel>
        )}
      </div>
      )}

      {/* Work queue + activity */}
      {(show.queue || show.feed) && (
      <div className={cn('grid gap-4', show.queue && show.feed && 'xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]')}>
        {show.queue && (
        <AdminSection
          title="Accounts awaiting verification"
          description="Open the certificate, then verify or reject."
          flush
          className="[&_h2]:font-sans [&_h2]:text-body"
        >
          <DataTable
            caption="Graduate accounts awaiting verification"
            columns={queueColumns}
            rows={pendingUsers}
            loading={loading}
            skeletonRows={3}
            empty={{ icon: BadgeCheck, title: 'All caught up', description: 'New graduate registrations will appear here for review.' }}
          />
        </AdminSection>
        )}

        {show.feed && (
        <ChartPanel title="Recent activity" description="Latest administrator actions">
          {loading ? (
            <div className="space-y-4" aria-hidden="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
          ) : analytics?.recent_activity?.length ? (
            <ol className="relative space-y-4 before:absolute before:top-1.5 before:bottom-1.5 before:left-[3px] before:w-px before:bg-line">
              {analytics.recent_activity.map((a) => (
                <li key={a.id} className="relative pl-5 text-caption">
                  <span className="absolute top-1.5 left-0 size-[7px] rounded-full border border-paper bg-line-strong" aria-hidden="true" />
                  <p className="text-ink">
                    <span className="font-semibold">{a.admin_name || 'An administrator'}</span>{' '}
                    {describe(a)}{a.target_name ? <> <span className="font-semibold">{a.target_name}</span></> : null}
                  </p>
                  <p className="text-muted">
                    <time dateTime={a.created_at} title={new Date(a.created_at).toLocaleString()}>{formatWhen(a.created_at)}</time>
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-caption text-muted">Actions you take will be listed here.</p>
          )}
        </ChartPanel>
        )}
      </div>
      )}

      {/* Breakdowns */}
      {(show.universities || show.degrees) && (
      <div className={cn('grid gap-4', show.universities && show.degrees && 'lg:grid-cols-2')}>
        {show.universities && (
        <ChartPanel
          title="Verified graduates by university"
          action={<Link to="/patron/universities" className="flex items-center gap-1 text-caption font-semibold text-primary hover:underline underline-offset-4">Universities<ChevronRight className="size-3.5" aria-hidden="true" /></Link>}
        >
          {loading ? <Skeleton className="h-40 w-full" /> : analytics?.by_university?.length
            ? <BarList items={analytics.by_university.map((u) => ({ label: u.label, title: u.name, count: u.count }))} unit="graduates" />
            : <p className="text-caption text-muted">No verified graduates yet.</p>}
        </ChartPanel>
        )}

        {show.degrees && (
        <ChartPanel
          title="Verified degrees by level"
          action={<Link to="/patron/degrees" className="flex items-center gap-1 text-caption font-semibold text-primary hover:underline underline-offset-4">Degree review<ChevronRight className="size-3.5" aria-hidden="true" /></Link>}
        >
          {loading ? <Skeleton className="h-40 w-full" /> : analytics?.degree_mix?.length
            ? <BarList items={analytics.degree_mix.map((d) => ({ label: capitalise(d.type) === 'Phd' ? 'PhD' : capitalise(d.type), count: d.count }))} unit="degrees" />
            : <p className="text-caption text-muted">No verified degrees yet.</p>}
        </ChartPanel>
        )}
      </div>
      )}

      {!Object.values(show).some(Boolean) && (
        <div className="rounded-panel border border-dashed border-line-strong bg-paper px-6 py-12 text-center">
          <p className="text-body font-semibold text-ink">Every dashboard section is hidden</p>
          <p className="mt-1 text-caption text-muted">Choose what to show in Settings.</p>
          <Button variant="secondary" to="/patron/settings" className="mt-4">Open settings</Button>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
