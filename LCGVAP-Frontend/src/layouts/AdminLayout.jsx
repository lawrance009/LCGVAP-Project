import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ChevronDown, ChevronRight, ExternalLink, KeyRound, LogOut, Menu, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AdminSidebar from '../components/AdminSidebar';
import ChangePasswordDialog from '../components/admin/ChangePasswordDialog';
import { findNavLocation, initialsOf, roleLabel } from '../components/admin/adminNav';
import { setAdminPref, useAdminPrefs, useResolvedTheme } from '../components/admin/adminPrefs';
import { cn } from '../components/ui';

// Preferences are applied on <html> so dialogs and alerts rendered in portals follow them too.
function useApplyAdminPrefs() {
  const { density, reduceMotion } = useAdminPrefs();
  const theme = useResolvedTheme();
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.adminTheme = theme;
    root.dataset.adminDensity = density;
    root.dataset.adminMotion = reduceMotion ? 'reduced' : 'full';
    return () => {
      delete root.dataset.adminTheme;
      delete root.dataset.adminDensity;
      delete root.dataset.adminMotion;
    };
  }, [theme, density, reduceMotion]);
  return reduceMotion;
}

function AccountMenu({ user, onChangePassword, onSignOut, onSettings }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const itemClass = 'flex h-10 w-full items-center gap-3 rounded-doc px-3 text-left text-caption font-semibold';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-11 items-center gap-3 rounded-doc pr-2 pl-1.5 hover:bg-tint"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-primary text-caption font-semibold text-on-primary">
          {initialsOf(user)}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block max-w-40 truncate text-caption leading-tight font-semibold text-ink">
            {user?.first_name} {user?.last_name}
          </span>
          <span className="block text-[13px] leading-tight text-muted">{roleLabel(user?.role)}</span>
        </span>
        <ChevronDown className={cn('size-4 text-muted transition-transform duration-150', open && 'rotate-180')} strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" className="absolute top-full right-0 z-40 mt-2 w-60 rounded-panel border border-line bg-paper p-1.5 shadow-overlay animate-swap">
          <div className="border-b border-line px-3 pt-2 pb-3">
            <p className="truncate text-caption font-semibold text-ink">{user?.first_name} {user?.last_name}</p>
            <p className="truncate text-[13px] text-muted">{user?.email}</p>
          </div>
          <div className="pt-1.5">
            <button type="button" role="menuitem" className={cn(itemClass, 'text-ink hover:bg-tint')} onClick={() => { setOpen(false); onSettings(); }}>
              <Settings className="size-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
              Settings
            </button>
            <button type="button" role="menuitem" className={cn(itemClass, 'text-ink hover:bg-tint')} onClick={() => { setOpen(false); onChangePassword(); }}>
              <KeyRound className="size-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
              Change password
            </button>
            <button type="button" role="menuitem" className={cn(itemClass, 'text-danger hover:bg-danger-soft')} onClick={onSignOut}>
              <LogOut className="size-4" strokeWidth={1.75} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { sidebarCollapsed: isCollapsed } = useAdminPrefs();
  const reduceMotion = useApplyAdminPrefs();
  const [passwordOpen, setPasswordOpen] = useState(false);

  const setIsCollapsed = useCallback((value) => setAdminPref('sidebarCollapsed', value), []);

  const closePassword = useCallback(() => setPasswordOpen(false), []);

  const handleSignOut = () => {
    logout();
    navigate('/patron-entry');
  };

  const location = findNavLocation(pathname);

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
    <div className="flex min-h-screen bg-wash text-ink">
      <a href="#admin-main" className="sr-only z-[200] rounded-doc bg-paper px-4 py-2 font-semibold text-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>

      <AdminSidebar
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-paper">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMobileOpen(true)}
                className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-doc text-ink hover:bg-tint lg:hidden"
                aria-label="Open navigation"
                aria-expanded={isMobileOpen}
              >
                <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </button>

              <nav aria-label="Breadcrumb" className="min-w-0">
                <ol className="flex min-w-0 items-center gap-1.5 text-caption">
                  <li className="hidden shrink-0 text-muted sm:block">Administration</li>
                  {location && (
                    <>
                      <li className="hidden shrink-0 text-muted sm:flex sm:items-center sm:gap-1.5" aria-hidden="true">
                        <ChevronRight className="size-3.5" strokeWidth={1.75} />
                      </li>
                      <li className="hidden shrink-0 text-muted md:block">{location.group.label}</li>
                      <li className="hidden shrink-0 text-muted md:flex" aria-hidden="true">
                        <ChevronRight className="size-3.5" strokeWidth={1.75} />
                      </li>
                      <li className="truncate font-semibold text-ink" aria-current="page">{location.item.name}</li>
                    </>
                  )}
                </ol>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <Link
                to="/"
                target="_blank"
                rel="noopener"
                className="hidden h-10 items-center gap-2 rounded-doc px-3 text-caption font-semibold text-primary hover:bg-tint md:inline-flex"
              >
                <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden="true" />
                View public site
              </Link>
              <div className="hidden h-6 w-px bg-line md:block" aria-hidden="true" />
              <AccountMenu user={user} onSettings={() => navigate('/patron/settings')} onChangePassword={() => setPasswordOpen(true)} onSignOut={handleSignOut} />
            </div>
          </div>
        </header>

        <main id="admin-main" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      <ChangePasswordDialog open={passwordOpen} onClose={closePassword} />
    </div>
    </MotionConfig>
  );
};

export default AdminLayout;
