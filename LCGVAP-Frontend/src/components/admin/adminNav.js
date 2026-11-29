import {
  BookOpen,
  Building2,
  Crown,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Image,
  LayoutDashboard,
  Newspaper,
  Settings,
  Star,
  UsersRound,
} from 'lucide-react';

/**
 * Single source for the admin navigation and page titles.
 * The sidebar renders it; the top bar reads it for the breadcrumb.
 */
export const adminNavGroups = [
  {
    label: 'Overview',
    items: [{ name: 'Dashboard', path: '/patron/dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Verification',
    items: [
      { name: 'Degree review', path: '/patron/degrees', icon: FileCheck2 },
      { name: 'Graduates', path: '/patron/graduates', icon: GraduationCap, matchPaths: ['/patron/users'] },
      { name: 'Featured alumni', path: '/patron/featured-graduates', icon: Star },
    ],
  },
  {
    label: 'Institutions',
    items: [
      { name: 'Universities', path: '/patron/universities', icon: Building2 },
      { name: 'Departments', path: '/patron/departments', icon: BookOpen },
    ],
  },
  {
    label: 'Public site',
    items: [
      { name: 'Hero slides', path: '/patron/slides', icon: Image },
      { name: 'News', path: '/patron/news', icon: Newspaper },
      { name: 'Leadership', path: '/patron/leadership', icon: Crown },
      { name: 'FAQ', path: '/patron/faq', icon: HelpCircle },
    ],
  },
  {
    label: 'Access',
    masterOnly: true,
    items: [{ name: 'Administrators', path: '/patron/manage-admins', icon: UsersRound }],
  },
  {
    label: 'Preferences',
    items: [{ name: 'Settings', path: '/patron/settings', icon: Settings }],
  },
];

export const navGroupsForRole = (role) =>
  adminNavGroups.filter((group) => !group.masterOnly || role === 'master_admin');

export const isNavItemActive = (item, pathname) =>
  pathname === item.path || Boolean(item.matchPaths?.includes(pathname));

export const findNavLocation = (pathname) => {
  for (const group of adminNavGroups) {
    const item = group.items.find((entry) => isNavItemActive(entry, pathname));
    if (item) return { group, item };
  }
  return null;
};

export const roleLabel = (role) => (role === 'master_admin' ? 'Master administrator' : 'Administrator');

export const initialsOf = (user) =>
  `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`.toUpperCase() || 'AD';
