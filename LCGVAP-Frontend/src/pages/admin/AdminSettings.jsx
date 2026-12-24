import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button, cn } from '../../components/ui';
import { AdminPageHeader, Toggle, confirmAction, notifySuccess } from '../../components/admin';
import ChangePasswordDialog from '../../components/admin/ChangePasswordDialog';
import { roleLabel } from '../../components/admin/adminNav';
import {
  DASHBOARD_SECTIONS,
  resetAdminPrefs,
  setAdminPref,
  setDashboardSection,
  useAdminPrefs,
} from '../../components/admin/adminPrefs';

/* ---- Building blocks ---------------------------------------------------- */

function SettingsGroup({ id, title, description, children }) {
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-4 border-t border-line pt-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
      <div>
        <h2 id={`${id}-title`} className="text-body font-semibold text-ink">{title}</h2>
        {description && <p className="mt-1 text-caption text-muted">{description}</p>}
      </div>
      <div className="divide-y divide-line rounded-panel border border-line bg-paper">{children}</div>
    </section>
  );
}

function SettingRow({ label, description, htmlFor, children, stack = false }) {
  const Label = htmlFor ? 'label' : 'p';
  return (
    <div className={cn('flex gap-4 px-5 py-4', stack ? 'flex-col' : 'flex-col sm:flex-row sm:items-center sm:justify-between')}>
      <div className="min-w-0">
        <Label htmlFor={htmlFor} className="block text-caption font-semibold text-ink">{label}</Label>
        {description && <p className="mt-0.5 text-caption text-muted">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** A row of mutually exclusive options (radio group styled as joined buttons). */
function Segmented({ label, value, options, onChange }) {
  const onKeyDown = (event) => {
    const index = options.findIndex((o) => o.value === value);
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    onChange(next.value);
    event.currentTarget.querySelector(`[data-value="${next.value}"]`)?.focus();
  };

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className="inline-flex rounded-doc border border-line-strong bg-wash p-0.5">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            data-value={o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-8 rounded-[3px] px-3 text-caption font-semibold whitespace-nowrap transition-colors duration-150',
              selected ? 'bg-paper text-ink shadow-[0_1px_2px_rgb(0_0_0/0.12)] ring-1 ring-line' : 'text-muted hover:text-ink'
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// Small drawn previews of each theme. Fixed colours on purpose: they show the
// theme, so they must not change with it.
const PREVIEWS = {
  light: { page: '#f3f6fb', panel: '#ffffff', line: '#d5dbe5', bar: '#002868', text: '#0e1a33', side: '#001f52' },
  dark: { page: '#0b1322', panel: '#121c2f', line: '#26324a', bar: '#8fa8de', text: '#e6ebf4', side: '#080f1d' },
};

function ThemePreview({ scheme }) {
  const c = PREVIEWS[scheme];
  return (
    <span className="flex h-16 w-full overflow-hidden rounded-[3px] border" style={{ background: c.page, borderColor: c.line }} aria-hidden="true">
      <span className="w-4 shrink-0" style={{ background: c.side }} />
      <span className="flex flex-1 flex-col gap-1.5 p-2">
        <span className="h-1.5 w-10 rounded-full" style={{ background: c.text, opacity: 0.8 }} />
        <span className="flex flex-1 items-end gap-1 rounded-[2px] border p-1.5" style={{ background: c.panel, borderColor: c.line }}>
          {[40, 70, 55, 90].map((h) => <span key={h} className="w-2 rounded-t-[1px]" style={{ height: `${h}%`, background: c.bar }} />)}
        </span>
      </span>
    </span>
  );
}

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Match device' },
];

function ThemePicker({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-3">
      {THEMES.map((t) => {
        const selected = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(t.value)}
            className={cn(
              'rounded-panel border p-2 text-left transition-colors duration-150',
              selected ? 'border-primary ring-1 ring-primary' : 'border-line hover:border-line-strong'
            )}
          >
            {t.value === 'system' ? (
              <span className="relative block h-16 overflow-hidden rounded-[3px]">
                <span className="absolute inset-0"><ThemePreview scheme="light" /></span>
                <span className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]"><ThemePreview scheme="dark" /></span>
              </span>
            ) : (
              <ThemePreview scheme={t.value} />
            )}
            <span className="mt-2 flex items-center justify-between gap-2 px-0.5 text-caption font-semibold text-ink">
              {t.label}
              {selected && <Check className="size-4 text-primary" strokeWidth={2} aria-hidden="true" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---- Page --------------------------------------------------------------- */

const AdminSettings = () => {
  const prefs = useAdminPrefs();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const closePassword = useCallback(() => setPasswordOpen(false), []);

  const shownCount = DASHBOARD_SECTIONS.filter((s) => prefs.sections[s.key]).length;

  const handleReset = async () => {
    const ok = await confirmAction({
      title: 'Reset all settings?',
      text: 'Theme, layout and dashboard choices go back to their defaults. Your account is not affected.',
      confirmText: 'Reset settings',
    });
    if (!ok) return;
    resetAdminPrefs();
    notifySuccess('Settings reset to defaults');
  };

  const handleSignOut = () => {
    logout();
    navigate('/patron-entry');
  };

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Settings"
        description="Changes apply straight away and are saved in this browser."
        actions={<Button variant="secondary" onClick={handleReset}>Reset to defaults</Button>}
      />

      <SettingsGroup id="appearance" title="Appearance" description="How the administration area looks on this device.">
        <SettingRow label="Theme" description="Match device follows your computer's light or dark setting." stack>
          <ThemePicker value={prefs.theme} onChange={(v) => setAdminPref('theme', v)} />
        </SettingRow>
        <SettingRow label="Table density" description="Compact fits more rows on screen.">
          <Segmented
            label="Table density"
            value={prefs.density}
            onChange={(v) => setAdminPref('density', v)}
            options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]}
          />
        </SettingRow>
        <SettingRow label="Reduce motion" description="Turn off animations and transitions.">
          <Toggle label="Reduce motion" checked={prefs.reduceMotion} onChange={(v) => setAdminPref('reduceMotion', v)} />
        </SettingRow>
        <SettingRow label="Collapse the sidebar" description="Show icons only, for more working space. Large screens only.">
          <Toggle label="Collapse the sidebar" checked={prefs.sidebarCollapsed} onChange={(v) => setAdminPref('sidebarCollapsed', v)} />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup id="dashboard" title="Dashboard" description="What the dashboard shows and how often it updates.">
        <SettingRow label="Auto-refresh" description="Updates only while the tab is open and visible.">
          <Segmented
            label="Auto-refresh"
            value={prefs.refreshSeconds}
            onChange={(v) => setAdminPref('refreshSeconds', v)}
            options={[{ value: 0, label: 'Off' }, { value: 30, label: '30 s' }, { value: 60, label: '1 min' }, { value: 300, label: '5 min' }]}
          />
        </SettingRow>
        <SettingRow label="Chart period" description="Months shown in the registrations and verifications chart.">
          <Segmented
            label="Chart period"
            value={prefs.monthRange}
            onChange={(v) => setAdminPref('monthRange', v)}
            options={[{ value: 6, label: '6 months' }, { value: 12, label: '12 months' }]}
          />
        </SettingRow>
        <SettingRow label="Open the chart as" description="You can still switch on the dashboard.">
          <Segmented
            label="Open the chart as"
            value={prefs.activityView}
            onChange={(v) => setAdminPref('activityView', v)}
            options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]}
          />
        </SettingRow>
        <SettingRow label="Activity times" description="Relative reads “2 h ago”; exact shows the date and time.">
          <Segmented
            label="Activity times"
            value={prefs.timeFormat}
            onChange={(v) => setAdminPref('timeFormat', v)}
            options={[{ value: 'relative', label: 'Relative' }, { value: 'exact', label: 'Exact' }]}
          />
        </SettingRow>
        <div className="px-5 py-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-caption font-semibold text-ink">Sections</p>
            <p className="text-caption text-muted tabular-nums">{shownCount} of {DASHBOARD_SECTIONS.length} shown</p>
          </div>
          <ul className="mt-3 divide-y divide-line rounded-doc border border-line">
            {DASHBOARD_SECTIONS.map((s) => (
              <li key={s.key} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-caption text-ink">{s.label}</p>
                  <p className="text-[13px] leading-5 text-muted">{s.description}</p>
                </div>
                <Toggle label={`Show ${s.label}`} checked={prefs.sections[s.key]} onChange={(v) => setDashboardSection(s.key, v)} />
              </li>
            ))}
          </ul>
        </div>
      </SettingsGroup>

      <SettingsGroup id="account" title="Account" description="Your administrator sign-in.">
        <dl className="grid gap-4 px-5 py-4 text-caption sm:grid-cols-3">
          <div className="min-w-0">
            <dt className="text-muted">Name</dt>
            <dd className="mt-0.5 truncate font-semibold text-ink">{user?.first_name} {user?.last_name}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted">Email</dt>
            <dd className="mt-0.5 truncate font-semibold text-ink">{user?.email}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted">Role</dt>
            <dd className="mt-0.5 font-semibold text-ink">{roleLabel(user?.role)}</dd>
          </div>
        </dl>
        <SettingRow label="Password" description="Use at least 12 characters you don't use anywhere else.">
          <Button variant="secondary" onClick={() => setPasswordOpen(true)}>Change password</Button>
        </SettingRow>
        <SettingRow label="Sign out" description="Ends your session in this browser.">
          <Button variant="danger-outline" onClick={handleSignOut}>Sign out</Button>
        </SettingRow>
      </SettingsGroup>

      <ChangePasswordDialog open={passwordOpen} onClose={closePassword} />
    </div>
  );
};

export default AdminSettings;
