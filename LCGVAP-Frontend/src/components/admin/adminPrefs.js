import { useSyncExternalStore } from 'react';

/**
 * Admin preferences: appearance and dashboard layout.
 * Saved in this browser (localStorage), shared across open tabs.
 * Nothing here is sensitive, so it never goes to the server.
 */
const STORAGE_KEY = 'lcgvap_admin_prefs';
const LEGACY_COLLAPSE_KEY = 'lcgvap_admin_nav_collapsed';

export const DASHBOARD_SECTIONS = [
  { key: 'figures', label: 'Headline figures', description: 'Four tiles: accounts and degrees waiting, verified total, time to verify.' },
  { key: 'activity', label: 'Registrations and verifications chart', description: 'Monthly trend.' },
  { key: 'status', label: 'Register status', description: 'Verified, awaiting review and archived accounts.' },
  { key: 'queue', label: 'Accounts awaiting verification', description: 'The review queue with verify and reject.' },
  { key: 'feed', label: 'Recent activity', description: 'Latest administrator actions from the audit log.' },
  { key: 'universities', label: 'Graduates by university', description: 'Ranked breakdown.' },
  { key: 'degrees', label: 'Degrees by level', description: 'Ranked breakdown.' },
];

export const DEFAULT_PREFS = {
  theme: 'light', // 'light' | 'dark' | 'system'
  density: 'comfortable', // 'comfortable' | 'compact'
  reduceMotion: false,
  sidebarCollapsed: false,
  refreshSeconds: 60, // 0 turns auto-refresh off
  monthRange: 12, // 6 | 12
  activityView: 'chart', // 'chart' | 'table'
  timeFormat: 'relative', // 'relative' | 'exact'
  sections: Object.fromEntries(DASHBOARD_SECTIONS.map((s) => [s.key, true])),
};

const ALLOWED = {
  theme: ['light', 'dark', 'system'],
  density: ['comfortable', 'compact'],
  refreshSeconds: [0, 30, 60, 300],
  monthRange: [6, 12],
  activityView: ['chart', 'table'],
  timeFormat: ['relative', 'exact'],
};

// Anything malformed in storage falls back to the default, value by value.
const sanitise = (raw) => {
  const next = { ...DEFAULT_PREFS, sections: { ...DEFAULT_PREFS.sections } };
  if (!raw || typeof raw !== 'object') return next;
  for (const [key, options] of Object.entries(ALLOWED)) {
    if (options.includes(raw[key])) next[key] = raw[key];
  }
  if (typeof raw.reduceMotion === 'boolean') next.reduceMotion = raw.reduceMotion;
  if (typeof raw.sidebarCollapsed === 'boolean') next.sidebarCollapsed = raw.sidebarCollapsed;
  if (raw.sections && typeof raw.sections === 'object') {
    for (const key of Object.keys(next.sections)) {
      if (typeof raw.sections[key] === 'boolean') next.sections[key] = raw.sections[key];
    }
  }
  return next;
};

const read = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return sanitise(JSON.parse(stored));
    // First run: carry over the sidebar setting saved before preferences existed.
    return sanitise({ sidebarCollapsed: localStorage.getItem(LEGACY_COLLAPSE_KEY) === '1' });
  } catch {
    return sanitise(null);
  }
};

let snapshot = read();
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());

const write = (next) => {
  snapshot = next;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* storage full or blocked: keep in memory */ }
  emit();
};

const subscribe = (fn) => {
  listeners.add(fn);
  const onStorage = (event) => {
    if (event.key === STORAGE_KEY) { snapshot = read(); emit(); }
  };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(fn); window.removeEventListener('storage', onStorage); };
};

export const useAdminPrefs = () => useSyncExternalStore(subscribe, () => snapshot);

export const setAdminPref = (key, value) => write(sanitise({ ...snapshot, [key]: value }));

export const setDashboardSection = (key, visible) =>
  write(sanitise({ ...snapshot, sections: { ...snapshot.sections, [key]: visible } }));

export const resetAdminPrefs = () => write(sanitise(null));

// ---- System colour scheme, for theme: 'system' ---------------------------
const darkQuery = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const subscribeScheme = (fn) => {
  darkQuery?.addEventListener('change', fn);
  return () => darkQuery?.removeEventListener('change', fn);
};

/** 'light' or 'dark' after resolving 'system'. */
export const useResolvedTheme = () => {
  const { theme } = useAdminPrefs();
  const systemDark = useSyncExternalStore(subscribeScheme, () => Boolean(darkQuery?.matches));
  if (theme === 'system') return systemDark ? 'dark' : 'light';
  return theme;
};
