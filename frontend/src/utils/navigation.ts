export const ERP_NAV_STATE_KEY = 'sams_erp_nav_state_v1';
export const SUPER_ADMIN_TAB_KEY = 'sams_super_admin_tab_v1';
export const ROUTE_CHANGE_EVENT = 'sams-route-change';

export function getCurrentPathname(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname || '/';
}

export function isSuperAdminRoute(pathname = getCurrentPathname()): boolean {
  return pathname === '/super-admin' || pathname.startsWith('/super-admin/');
}

export function navigateToPath(path: string): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== path) {
    window.history.pushState({}, '', path);
  }
  window.dispatchEvent(new CustomEvent(ROUTE_CHANGE_EVENT, { detail: { path } }));
}
