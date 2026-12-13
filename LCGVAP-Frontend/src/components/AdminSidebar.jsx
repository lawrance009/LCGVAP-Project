import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/logo.jpeg';
import { BRAND } from '../constants/branding';
import { cn } from './ui';
import { isNavItemActive, navGroupsForRole } from './admin/adminNav';

const MotionDiv = motion.div;
const MotionAside = motion.aside;
const EASE = [0.22, 1, 0.36, 1];

function NavContent({ collapsed, onNavigate, onClose, mobile }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const groups = navGroupsForRole(user?.role);

  return (
    <div className="flex h-full flex-col bg-deep text-white">
      <div className={cn('flex h-16 shrink-0 items-center gap-3 border-b border-white/10', collapsed ? 'justify-center px-2' : 'px-5')}>
        <Link
          to="/patron/dashboard"
          onClick={onNavigate}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-doc"
          aria-label={collapsed ? `${BRAND.shortName} administration, dashboard` : undefined}
        >
          <img src={logo} alt="" width="36" height="36" className="size-9 shrink-0 rounded-full object-cover ring-1 ring-white/20" />
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate font-display text-title leading-tight font-semibold">{BRAND.shortName}</span>
              <span className="block truncate text-caption text-canton-300">Administration</span>
            </span>
          )}
        </Link>
        {mobile && (
          <button
            type="button"
            onClick={onClose}
            className="flex size-10 shrink-0 items-center justify-center rounded-doc text-canton-100 hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Administration" className="min-h-0 flex-1 overflow-y-auto py-4" data-lenis-prevent>
        {groups.map((group, index) => (
          <div key={group.label} className={cn(index > 0 && 'mt-5')}>
            {collapsed ? (
              index > 0 && <div className="mx-4 mb-3 h-px bg-white/10" aria-hidden="true" />
            ) : (
              <p className="px-5 pb-2 text-caption font-semibold text-canton-300">{group.label}</p>
            )}
            <ul className={cn('space-y-0.5', collapsed ? 'px-2' : 'px-3')}>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item, pathname);
                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      title={collapsed ? item.name : undefined}
                      className={cn(
                        'relative flex h-10 items-center gap-3 rounded-doc text-caption font-semibold transition-colors duration-150',
                        collapsed ? 'justify-center' : 'px-3',
                        active ? 'bg-white/12 text-white' : 'text-canton-100 hover:bg-white/8 hover:text-white'
                      )}
                    >
                      {active && <span className="absolute inset-y-2 left-0 w-0.75 rounded-full bg-accent" aria-hidden="true" />}
                      <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {collapsed ? <span className="sr-only">{item.name}</span> : <span className="truncate">{item.name}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

/**
 * Admin navigation. A fixed column at 1024px and up (collapsible to icons);
 * a slide-in drawer below that.
 */
export default function AdminSidebar({ isMobileOpen, setIsMobileOpen, isCollapsed, setIsCollapsed }) {
  const reduceMotion = useReducedMotion();
  const { pathname } = useLocation();
  const drawerRef = useRef(null);
  const close = () => setIsMobileOpen(false);

  // Close the drawer on navigation and on Esc; move focus into it on open.
  useEffect(() => { setIsMobileOpen(false); }, [pathname, setIsMobileOpen]);
  useEffect(() => {
    if (!isMobileOpen) return undefined;
    drawerRef.current?.querySelector('a, button')?.focus();
    const onKey = (event) => { if (event.key === 'Escape') setIsMobileOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isMobileOpen, setIsMobileOpen]);

  return (
    <>
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-r border-white/5 transition-[width] duration-200 ease-out lg:block',
          isCollapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        <div className="relative flex h-full flex-col">
          <NavContent collapsed={isCollapsed} />
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className={cn(
              'flex h-11 shrink-0 items-center gap-2 border-t border-white/10 bg-deep text-caption font-semibold text-canton-100 hover:bg-white/8 hover:text-white',
              isCollapsed ? 'justify-center' : 'px-5'
            )}
            aria-label={isCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed
              ? <ChevronsRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              : <><ChevronsLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />Collapse</>}
          </button>
        </div>
      </aside>

      <AnimatePresence>
        {isMobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <MotionDiv
              className="absolute inset-0 bg-ink/50"
              onClick={close}
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
            <MotionAside
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Administration navigation"
              className="absolute inset-y-0 left-0 w-72 max-w-[calc(100vw-3rem)] shadow-overlay"
              initial={reduceMotion ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={reduceMotion ? undefined : { x: '-100%' }}
              transition={{ duration: 0.3, ease: EASE }}
            >
              <NavContent mobile onNavigate={close} onClose={close} />
            </MotionAside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
