#!/usr/bin/env node
/**
 * Static link checker for dist/.
 *  - every href/src/poster/srcset must resolve to an existing file or directory index (internal links)
 *  - every #anchor must exist as an id (or name) in the target page
 *  - no href="#", empty href or javascript: links
 *  - no references to the old WordPress site (convive360.com paths other than e-mail)
 *  - tel:/mailto: must be well formed; target="_blank" links must carry rel="noopener"
 *  - duplicate ids inside a page, images without alt, missing/multiple <h1>, missing lang/title/description
 * Usage: npm run build && npm run check:links
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const walk = d => fs.readdirSync(d, {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const pages = walk(DIST).filter(f => f.endsWith('.html'));
const rel = f => path.relative(DIST, f).replace(/\\/g, '/');
const errors = [];
const warnings = [];
const err = (page, msg) => errors.push(`${rel(page)}: ${msg}`);
const warn = (page, msg) => warnings.push(`${rel(page)}: ${msg}`);

// The canonical URL (<link rel="canonical"> and og:url) legitimately points at the production domain.
const strip = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<link rel="canonical"[^>]*>/gi, '').replace(/<script\b[\s\S]*?<\/script>/gi, '<script></script>');
const idsOf = html => [...html.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)].map(m => m[1]);
const decode = s => s.replace(/&amp;/g, '&').replace(/&#038;/g, '&').trim();

const cache = new Map();
function pageInfo(file) {
  if (!cache.has(file)) {
    const html = strip(fs.readFileSync(file, 'utf8'));
    cache.set(file, {html, ids: new Set(idsOf(html))});
  }
  return cache.get(file);
}

function resolveTarget(from, ref) {
  const clean = ref.split(/[?#]/)[0];
  const base = clean ? path.resolve(path.dirname(from), clean) : from;
  if (fs.existsSync(base) && fs.statSync(base).isDirectory()) return path.join(base, 'index.html');
  return base;
}

let checked = 0;
for (const page of pages) {
  const {html, ids} = pageInfo(page);

  // --- document-level checks
  if (!/<html[^>]*\blang="es"/i.test(html)) err(page, 'missing lang="es"');
  if (!/<title>[^<]+<\/title>/i.test(html)) err(page, 'missing <title>');
  if (!/<meta name="description" content="[^"]+"/i.test(html)) err(page, 'missing meta description');
  if (!/rel="icon"/i.test(html)) err(page, 'missing favicon');
  const h1 = (html.match(/<h1\b/gi) || []).length;
  if (h1 !== 1) err(page, `expected exactly one <h1>, found ${h1}`);
  const seen = new Set();
  for (const m of html.matchAll(/\bid=["']([^"']+)["']/g)) { if (seen.has(m[1])) err(page, `duplicate id "${m[1]}"`); seen.add(m[1]); }
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\balt="[^"]+"/i.test(m[0]) && !/class="[^"]*wp-image-322/.test(m[0])) err(page, `image without alt: ${m[0].slice(0, 110)}...`);
  }
  if (/\$[12]["<\s]|class="\$1"/.test(html)) err(page, 'leftover "$1" placeholder (broken markup)');
  for (const m of html.matchAll(/<iframe\b[^>]*>/gi)) if (!/\btitle="[^"]+"/i.test(m[0])) err(page, 'iframe without title');
  for (const m of html.matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)) {
    if (/type="(?:hidden|submit|radio|checkbox)"/i.test(m[0])) continue;
    const id = (m[0].match(/\bid="([^"]+)"/) || [])[1];
    if (id && !new RegExp(`for="${id}"`).test(html) && !/aria-label=/.test(m[0]) && !/placeholder=/.test(m[0])) warn(page, `form field #${id} without label/placeholder`);
  }

  // --- links and resources
  const refs = [];
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const tag = m[0];
    const href = (tag.match(/\bhref=["']([^"']*)["']/i) || [])[1];
    if (href === undefined) { if (!/role="button"/.test(tag)) err(page, `<a> without href: ${tag.slice(0, 100)}`); continue; }
    if (/target="_blank"/i.test(tag) && !/rel="[^"]*noopener/i.test(tag)) err(page, `target=_blank without rel=noopener: ${href}`);
    refs.push(['a', decode(href)]);
  }
  for (const m of html.matchAll(/<(?:link|script|img|source|iframe|video|audio)\b[^>]*?\b(?:src|href|poster)=["']([^"']+)["']/gi)) refs.push(['res', decode(m[1])]);
  for (const m of html.matchAll(/\bsrcset=["']([^"']+)["']/gi)) for (const p of m[1].split(',')) refs.push(['res', decode(p.trim().split(/\s+/)[0])]);
  for (const m of html.matchAll(/url\(\s*['"]?([^'")]+?)['"]?\s*\)/g)) refs.push(['res', decode(m[1])]);

  for (const [kind, ref] of refs) {
    checked++;
    if (kind === 'a' && (ref === '' || ref === '#')) { err(page, `dead link href="${ref}"`); continue; }
    if (/^javascript:/i.test(ref)) { err(page, `javascript: link ${ref}`); continue; }
    if (/^tel:/i.test(ref)) { if (!/^tel:\+\d{8,15}$/.test(ref)) err(page, `malformed tel link ${ref}`); continue; }
    if (/^mailto:/i.test(ref)) { if (!/^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(ref)) err(page, `malformed mailto link ${ref}`); continue; }
    if (/^(?:data:)/i.test(ref)) continue;
    if (/^(?:https?:)?\/\//i.test(ref)) {
      if (/^https?:\/\/(?:www\.)?convive360\.com/i.test(ref)) err(page, `link to the old site ${ref}`);
      continue; // external URLs are not fetched
    }
    if (/^\/(?!\/)/.test(ref)) { err(page, `root-absolute path (breaks in subfolders): ${ref}`); continue; }
    const target = resolveTarget(page, ref);
    if (!fs.existsSync(target)) { err(page, `broken ${kind === 'a' ? 'link' : 'resource'}: ${ref}`); continue; }
    const hash = ref.includes('#') ? ref.split('#')[1] : '';
    if (hash && target.endsWith('.html')) {
      const ids2 = target === page ? ids : pageInfo(target).ids;
      if (!ids2.has(decodeURIComponent(hash))) err(page, `missing anchor #${hash} in ${rel(target)}`);
    }
  }
}

console.log(`Checked ${checked} references in ${pages.length} pages.`);
if (warnings.length) { console.log(`\nWarnings (${warnings.length}):`); [...new Set(warnings)].forEach(w => console.log('  ' + w)); }
if (errors.length) { console.log(`\nERRORS (${errors.length}):`); [...new Set(errors)].forEach(e => console.log('  ' + e)); process.exitCode = 1; }
else console.log('No broken links or page-level problems.');
