import fs from 'node:fs';
import path from 'node:path';

/**
 * Audit a multi-locale static HTML build for hreflang hygiene bugs:
 * - <link rel="alternate" hreflang="..."> pointing to a noindex or missing (404) file
 * - Indexable pages missing an hreflang="x-default" fallback
 * - Broken hreflang reciprocity between indexable localized siblings
 *
 * Built from production hygiene audits across https://dopabrain.com/ & https://tokenledger-8x7.pages.dev/.
 */
export function auditHreflangDirectory(rootDir, options = {}) {
  const dir = path.resolve(rootDir);
  const baseOrigin = (options.origin || 'https://example.com').replace(/\/$/, '');
  const basePath = (options.basePath || '').replace(/\/$/, '');
  const checkReciprocity = options.checkReciprocity ?? true;
  const issues = [];

  const pages = new Map();
  const walk = (cur) => {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.html')) {
        const rel = '/' + path.relative(dir, full).replace(/\\/g, '/');
        const webPath = `${basePath}${rel}`;
        const html = fs.readFileSync(full, 'utf8');
        const noindex = /<meta[^>]*\bname\s*=\s*["']robots["'][^>]*noindex/i.test(html) ||
          /http-equiv\s*=\s*["']refresh["']/i.test(html);
        const alternates = [...html.matchAll(/<link\b[^>]*\brel\s*=\s*["']alternate["'][^>]*\bhreflang\s*=\s*["']([^"']+)["'][^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi)]
          .map((m) => ({
            hreflang: m[1].toLowerCase(),
            href: m[2],
            webPath: m[2].startsWith(baseOrigin) ? m[2].slice(baseOrigin.length).split(/[?#]/)[0] : null,
          }));
        pages.set(webPath, { rel, webPath, noindex, alternates });
      }
    }
  };
  walk(dir);

  for (const page of pages.values()) {
    if (page.noindex) continue;
    const hasXDefault = page.alternates.some((a) => a.hreflang === 'x-default');
    if (!hasXDefault && page.alternates.length > 0) {
      issues.push({ type: 'missing_x_default', file: page.rel, detail: 'Indexable localized page declares hreflang alternates without x-default.' });
    }

    for (const alt of page.alternates) {
      if (!alt.webPath) continue;
      const target = pages.get(alt.webPath);
      if (!target) {
        issues.push({ type: 'hreflang_404', file: page.rel, detail: `hreflang="${alt.hreflang}" points to missing target ${alt.webPath}.` });
      } else if (target.noindex) {
        issues.push({ type: 'hreflang_noindex', file: page.rel, detail: `hreflang="${alt.hreflang}" points to noindex target ${alt.webPath}.` });
      } else if (checkReciprocity && alt.hreflang !== 'x-default') {
        const returns = target.alternates.some((tAlt) => tAlt.hreflang !== 'x-default' && tAlt.webPath === page.webPath);
        if (!returns) {
          issues.push({ type: 'broken_reciprocity', file: page.rel, detail: `${page.webPath} links to ${target.webPath} (hreflang=${alt.hreflang}) without a reciprocal return link.` });
        }
      }
    }
  }

  return {
    ok: issues.length === 0,
    totalFiles: pages.size,
    issues,
  };
}
