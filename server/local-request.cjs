const path = require('node:path');

// The desktop server is for the app's own loopback origin, never arbitrary websites.
function allowedLocalRequest(request, origin) {
  if (!origin || request.headers.host !== new URL(origin).host) return false;
  if (request.headers.origin && request.headers.origin !== origin) return false;
  return request.headers['sec-fetch-site'] !== 'cross-site';
}
function rendererFile(root, rawUrl) {
  try {
    if (!rawUrl.startsWith('/') || rawUrl.startsWith('//')) return null;
    const url = new URL(rawUrl, 'http://127.0.0.1');
    const requested = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    if (requested.includes('\0')) return null;
    const resolved = path.resolve(root, requested);
    const relative = path.relative(root, resolved);
    if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return null;
    return resolved;
  } catch { return null; }
}
module.exports = { allowedLocalRequest, rendererFile };
