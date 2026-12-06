/**
 * Owner: Member 2 (Design System) & Member 1 (Integration)
 * Purpose: Post-build script that creates a zero-setup, double-clickable HTML file
 * (`../Open-HandyGrid-Website.html` and `dist/index.html`) so teammates can view the
 * entire multi-page HandyGrid website right after pulling from GitHub Desktop —
 * without installing Node.js or running any terminal commands.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const repoRootDir = path.resolve(frontendDir, '..');
const distDir = path.join(frontendDir, 'dist');
const assetsDir = path.join(distDir, 'assets');

const htmlPath = path.join(distDir, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

const assetFiles = fs.readdirSync(assetsDir);
const cssFile = assetFiles.find((file) => file.endsWith('.css'));
const jsFile = assetFiles.find((file) => file.endsWith('.js'));

if (!cssFile || !jsFile) {
  throw new Error('Expected built CSS and JS files in dist/assets');
}

let cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
const jsContent = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

// Inline font files (.woff2 / .woff, including query strings like ?e34853...) inside CSS
// as base64 data URIs so Bootstrap Icons and Plus Jakarta Sans render over file:// with zero CORS errors.
cssContent = cssContent.replace(
  /url\((['"]?)(?:\.\/|\/)?(?:assets\/)?([^)'"?]+\.(?:woff2|woff))(?:\?[^)'"]*)?\1\)/g,
  (match, _quote, fileName) => {
    const fontPath = path.join(assetsDir, fileName);
    if (!fs.existsSync(fontPath)) return match;
    const ext = path.extname(fileName).slice(1);
    const mime = ext === 'woff2' ? 'font/woff2' : 'font/woff';
    const base64 = fs.readFileSync(fontPath).toString('base64');
    return `url("data:${mime};base64,${base64}")`;
  }
);

function buildStandaloneHtml(publicBase, faviconHref) {
  let out = html
    // Remove external module script & stylesheet tags
    .replace(/<script\b[^>]*\bsrc="[^"]*"[^>]*><\/script>/g, '')
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, '')
    .replace(/href="(?:\.\/|\/)?favicon\.svg"/g, () => `href="${faviconHref}"`);

  // IMPORTANT: Use replacer functions `() => ...` so `$&`, `$'`, etc. inside minified
  // CSS/JS bundles are NEVER interpreted as special replacement patterns!
  out = out.replace(
    '</head>',
    () =>
      `  <script>window.__HANDYGRID_PUBLIC_BASE__ = ${JSON.stringify(publicBase)};</script>\n    <style>${cssContent}</style>\n  </head>`
  );

  const safeJs = jsContent.replace(/<\/script>/gi, '<\\/script>');
  // Verify the JS parses cleanly before writing
  new vm.Script(safeJs);

  out = out.replace('</body>', () => `    <script>${safeJs}</script>\n  </body>`);
  return out;
}

// 1. Update dist/index.html (uses ./images/...)
fs.writeFileSync(htmlPath, buildStandaloneHtml('./', './favicon.svg'), 'utf8');

// 2. Write root-level Open-HandyGrid-Website.html (uses ./frontend/public/images/...)
const rootLauncherPath = path.join(repoRootDir, 'Open-HandyGrid-Website.html');
fs.writeFileSync(
  rootLauncherPath,
  buildStandaloneHtml('./frontend/public/', './frontend/public/favicon.svg'),
  'utf8'
);

console.log('✓ Created and verified zero-setup launcher: Open-HandyGrid-Website.html');
