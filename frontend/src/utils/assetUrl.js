/**
 * Owner: Member 2 (Design System) & Member 1 (Integration)
 * Purpose: Resolves public image paths so they work seamlessly in:
 *   1. Vite dev server (http://localhost:5173)
 *   2. Production builds (frontend/dist/index.html)
 *   3. Standalone root launcher (Open-HandyGrid-Website.html opened directly via file://)
 */

export function assetUrl(relativePath) {
  const clean = relativePath.replace(/^\/+/, '');
  if (typeof window !== 'undefined' && window.__HANDYGRID_PUBLIC_BASE__) {
    return `${window.__HANDYGRID_PUBLIC_BASE__}${clean}`;
  }
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${clean}`;
}
