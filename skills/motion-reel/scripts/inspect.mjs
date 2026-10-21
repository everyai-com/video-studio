// Read a product's SOURCE CODE (a project directory) for brand material, when there is no public URL yet or the
// working app matters more than the landing page. The URL counterpart is capture.mjs. Run from the film's project root.
//   node scripts/inspect.mjs <project-dir>
// Writes:
//   assets/project/info.json   name, description, framework, dev command + port, README summary and "how it works",
//                              copy (titles, meta, headings, buttons, links) by frequency, :root CSS variables, colours by
//                              frequency, font families (CSS, Google Fonts links, next/font), @font-face files, routes,
//                              key components, example/demo folders, privacy_flags
//   assets/fonts/<file>        every local @font-face file the project ships
//   assets/brand/project_<n>   logos, icons, favicons, og images found in public/ or assets/
// Never reads: build output, node_modules, .git, lock files, tests, .env*, keys and credentials, secrets/ or
// credentials/ folders, JSON holding a private_key, or anything .gitignore excludes.
// To film the REAL working UI: start the project's dev server (the command is printed) and point capture.mjs at it,
// or load the project's own built CSS and components in film/index.html. Never redraw UI that exists.
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.argv[2] && path.resolve(process.argv[2]);
if (!SRC || !fs.existsSync(SRC) || !fs.statSync(SRC).isDirectory()) { console.error('usage: node scripts/inspect.mjs <project-dir>'); process.exit(1); }
for (const d of ['assets/project', 'assets/fonts', 'assets/brand']) fs.mkdirSync(d, { recursive: true });

// ---------------------------------------------------------------- walk, skipping everything that must not be read
const SKIP_DIR = /^(node_modules|\.git|\.next|\.nuxt|\.svelte-kit|\.astro|\.turbo|\.vercel|\.output|\.cache|dist|build|out|coverage|target|vendor|__pycache__|\.venv|venv|secrets?|credentials?|__tests__|__mocks__|tests?|e2e|cypress|playwright-report)$/i;
const SKIP_FILE = /(^\.env(\..*)?$)|(\.(pem|key|p12|pfx|crt|cer|keystore|jks|sqlite|db)$)|(^id_(rsa|ed25519|ecdsa|dsa))|(-lock\.(json|yaml)$)|(^(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb|Cargo\.lock|poetry\.lock|Gemfile\.lock)$)|(\.(test|spec)\.[a-z]+$)|(^\.npmrc$|^\.netrc$|^\.pypirc$)/i;
const ignore = (() => {   // a practical subset of .gitignore: plain names, dir/ and *.ext globs, no negations
  const f = path.join(SRC, '.gitignore'); if (!fs.existsSync(f)) return () => false;
  const pats = fs.readFileSync(f, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('!'))
    .map((l) => new RegExp('(^|/)' + l.replace(/^\//, '').replace(/\/$/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '.*').replace(/\*/g, '[^/]*').replace(/\?/g, '.') + '(/|$)'));
  return (rel) => pats.some((re) => re.test(rel));
})();
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name), rel = path.relative(SRC, abs);
    if (e.isSymbolicLink() || ignore(rel)) continue;
    if (e.isDirectory()) { if (!SKIP_DIR.test(e.name) && files.length < 6000) walk(abs); continue; }
    if (SKIP_FILE.test(e.name)) continue;
    const size = fs.statSync(abs).size;
    files.push({ abs, rel, ext: path.extname(e.name).toLowerCase(), size });
  }
})(SRC);
const read = (f) => (f.size < 600e3 ? fs.readFileSync(f.abs, 'utf8') : '');
const byExt = (...x) => files.filter((f) => x.includes(f.ext));
const count = (m, k, n = 1) => { if (k) m[k] = (m[k] || 0) + n; };
const top = (m, n) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);

// ---------------------------------------------------------------- package + README
const pkgF = files.find((f) => f.rel === 'package.json');
const pkg = pkgF ? JSON.parse(read(pkgF)) : {};
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const framework = ['next', 'nuxt', '@sveltejs/kit', 'astro', 'remix', '@remix-run/react', 'gatsby', 'vite', 'react-scripts', 'vue', 'svelte', 'react'].find((d) => d in deps) || (files.some((f) => f.rel === 'index.html') ? 'static html' : 'unknown');
const PORT = { 'static html': 3000, next: 3000, nuxt: 3000, '@sveltejs/kit': 5173, astro: 4321, vite: 5173, 'react-scripts': 3000, remix: 3000, '@remix-run/react': 3000, gatsby: 8000 }[framework];
const devCmd = pkg.scripts?.dev ? 'npm run dev' : pkg.scripts?.start ? 'npm start' : framework === 'static html' ? 'python3 -m http.server 3000' : null;
const readmeF = files.find((f) => /^readme\.md$/i.test(f.rel));
const readme = readmeF ? read(readmeF) : '';
const rmTitle = (readme.match(/^#\s+(.+)$/m) || [])[1] || null;
const rmFirst = (readme.replace(/^#.*$/m, '').split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !/^(!\[|\[!\[|<|#|```)/.test(p)) || '').slice(0, 600);
const rmSections = {};
for (const m of readme.matchAll(/^#{2,3}\s+(.+)\n([\s\S]*?)(?=^#{1,3}\s|(?![\s\S]))/gm))
  if (/how it works|usage|features|getting started|quick ?start|what it does|demo|example/i.test(m[1])) rmSections[m[1].trim()] = m[2].trim().slice(0, 1200);

// ---------------------------------------------------------------- copy from markup (html, jsx/tsx, vue, svelte, astro)
const MARKUP = byExt('.html', '.htm', '.jsx', '.tsx', '.vue', '.svelte', '.astro', '.mdx');
const copy = {}, metas = {};
const strip = (s) => s.replace(/\{[^}]*\}/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
for (const f of MARKUP) {
  const s = read(f);
  for (const m of s.matchAll(/<(title|h1|h2|h3|button|a|label|p|li)\b[^>]*>([\s\S]{1,400}?)<\/\1>/gi)) {
    const t = strip(m[2]); if (t.length >= 2 && t.length <= 160 && /[a-z]/i.test(t)) count(copy, `${m[1].toLowerCase()}: ${t}`);
  }
  for (const m of s.matchAll(/<meta\s+[^>]*(?:name|property)=["'](description|og:title|og:description|og:image|twitter:title|twitter:description)["'][^>]*content=["']([^"']+)["']/gi)) metas[m[1]] = m[2];
  for (const m of s.matchAll(/\b(title|description)\s*:\s*["'`]([^"'`]{4,200})["'`]/g)) if (/metadata|head|seo/i.test(s.slice(Math.max(0, m.index - 400), m.index))) metas[`meta.${m[1]}`] ??= m[2];
}

// ---------------------------------------------------------------- styles: variables, colours, fonts, @font-face files
const STYLE = byExt('.css', '.scss', '.sass', '.less', '.pcss');
const vars = {}, colors = {}, fams = {}, faces = [];
const COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\((?:[^()]|\([^()]*\))*\)/gi;
for (const f of [...STYLE, ...MARKUP]) {
  const s = read(f);
  for (const blk of s.matchAll(/(?::root|html|\.dark|\[data-theme[^\]]*\])\s*\{([^}]*)\}/g)) for (const v of blk[1].matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) vars[v[1]] ??= v[2].trim();
  for (const c of s.match(COLOR) || []) count(colors, c.toLowerCase());
  for (const m of s.matchAll(/font-family\s*:\s*([^;}]+)/g)) count(fams, m[1].trim());
  for (const m of s.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const fam = (m[1].match(/font-family\s*:\s*["']?([^;"']+)/) || [])[1], w = (m[1].match(/font-weight\s*:\s*([^;]+)/) || [, '400'])[1].trim();
    const urls = [...m[1].matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((u) => u[1]).filter((u) => !/^(data:|https?:)/.test(u));
    faces.push({ family: fam, weight: w, urls, from: f.rel });
  }
}
const gfonts = [], nextFonts = [];
for (const f of [...MARKUP, ...byExt('.js', '.ts', '.mjs')]) {
  const s = read(f);
  for (const m of s.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'\s>]+)/g)) for (const fm of m[1].matchAll(/family=([^&:]+)/g)) gfonts.push(decodeURIComponent(fm[1]).replace(/\+/g, ' '));
  for (const m of s.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']next\/font\/(google|local)["']/g)) nextFonts.push(...m[1].split(',').map((x) => x.trim().replace(/_/g, ' ')).filter(Boolean));
}
for (const f of byExt('.js', '.ts', '.cjs', '.mjs').filter((f) => /tailwind\.config/.test(f.rel))) {
  const s = read(f);
  for (const c of s.match(COLOR) || []) count(colors, c.toLowerCase(), 3);   // the designed palette weighs more
  for (const m of s.matchAll(/fontFamily\s*:\s*\{([\s\S]*?)\n\s*\}/g)) for (const fm of m[1].matchAll(/["']([A-Z][\w ]+)["']/g)) count(fams, fm[1], 5);
}
// resolve var(--x) font stacks through the :root variables; drop keywords
const GENERIC = /^(inherit|initial|unset|var\(|system-ui|ui-\w+|sans-serif|serif|monospace|cursive|-apple-system|BlinkMacSystemFont)$/i;
const firstFamily = (stack, depth = 0) => {
  for (let part of stack.split(/,(?![^(]*\))/)) {
    part = part.trim().replace(/["']/g, '');
    const v = part.match(/^var\((--[\w-]+)(?:\s*,\s*(.+))?\)$/);
    const got = v ? (vars[v[1]] && depth < 4 ? firstFamily(vars[v[1]], depth + 1) : v[2] ? firstFamily(v[2], depth + 1) : null) : (GENERIC.test(part) ? null : part);
    if (got) return got;
  }
  return null;
};
for (const [k, n] of Object.entries(fams)) { delete fams[k]; const name = firstFamily(k); if (name) count(fams, name, n); }
// copy every local font file the project ships
const slug = (s) => String(s || 'font').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
let nf = 0;
for (const face of faces) {
  const from = files.find((x) => x.rel === face.from);
  for (const u of face.urls) {
    const cands = [path.resolve(path.dirname(from.abs), u.split(/[?#]/)[0]), path.join(SRC, 'public', u.split(/[?#]/)[0]), path.join(SRC, u.split(/[?#]/)[0])];
    const hit = cands.find((p) => p.startsWith(SRC) && fs.existsSync(p));
    if (hit) { fs.copyFileSync(hit, `assets/fonts/${slug(face.family)}-${slug(face.weight)}${path.extname(hit)}`); nf++; break; }
  }
}
for (const f of files.filter((f) => ['.woff2', '.woff', '.ttf', '.otf'].includes(f.ext) && !faces.length)) { fs.copyFileSync(f.abs, `assets/fonts/${path.basename(f.rel)}`); nf++; }

// ---------------------------------------------------------------- routes, key components, demo material, logos
const routes = new Set();
for (const f of files) {
  let m;
  if ((m = f.rel.match(/^(?:src\/)?app\/(.*?)\/?page\.(t|j)sx?$/))) routes.add('/' + m[1].replace(/\([^)]*\)\/?/g, '').replace(/\/$/, ''));
  else if ((m = f.rel.match(/^(?:src\/)?pages\/(.+)\.(t|j)sx?$/)) && !/^(_app|_document|api\/)/.test(m[1])) routes.add('/' + m[1].replace(/(^|\/)index$/, ''));
  else if ((m = f.rel.match(/^src\/routes\/(.*?)\/?\+page\.svelte$/))) routes.add('/' + m[1]);
  else if ((m = f.rel.match(/^src\/pages\/(.+)\.(astro|md|mdx)$/))) routes.add('/' + m[1].replace(/(^|\/)index$/, ''));
}
for (const f of byExt('.jsx', '.tsx', '.js', '.ts')) for (const m of read(f).matchAll(/\bpath\s*[:=]\s*["'`](\/[\w\-/:]*)["'`]/g)) routes.add(m[1]);
const components = files.filter((f) => /(^|\/)(components?|features?|views?|screens?|widgets?)\//i.test(f.rel) && ['.jsx', '.tsx', '.vue', '.svelte', '.astro'].includes(f.ext))
  .sort((a, b) => b.size - a.size).slice(0, 40).map((f) => f.rel);
const demo = [...new Set(files.filter((f) => /(^|\/)(examples?|demos?|samples?|fixtures|showcase|screenshots?)\//i.test(f.rel)).map((f) => f.rel.split('/').slice(0, f.rel.split('/').findIndex((p) => /^(examples?|demos?|samples?|fixtures|showcase|screenshots?)$/i.test(p)) + 1).join('/')))];
const logos = files.filter((f) => /(^|\/)(public|static|assets?|images?|img)\//i.test(f.rel) && /(logo|brand|wordmark|icon|favicon|og|social|mark)[^/]*\.(svg|png|webp|jpe?g|ico)$/i.test(f.rel)).slice(0, 12);
logos.forEach((f, i) => fs.copyFileSync(f.abs, `assets/brand/project_${i}_${path.basename(f.rel)}`));

// ---------------------------------------------------------------- privacy: what must never reach the screen
const copyText = [...Object.keys(copy), ...Object.values(metas), rmFirst].join('\n');
const PAT = { email: /[\w.+-]+@[\w-]+\.[\w.-]+/g, phone: /\+?\d[\d ().-]{8,}\d/g,
  key_or_token: /\b(sk|pk|rk|ghp|gho|xox[abp]|AKIA|AIza|eyJ)[A-Za-z0-9_\-]{12,}/g,
  internal_host: /\b[\w-]+\.(internal|local|corp|lan)\b|\blocalhost:\d+|\b(10|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+(\.\d+)?\b/g };
const privacy_flags = Object.entries(PAT).flatMap(([k, re]) => [...new Set(copyText.match(re) || [])].map((v) => ({ kind: k, value: v })));
const seedish = files.filter((f) => /(seed|fixture|mock|sample).*\.(json|ts|js|sql|csv)$/i.test(f.rel)).map((f) => f.rel).slice(0, 10);

const info = {
  source: SRC, name: pkg.name || rmTitle || path.basename(SRC), description: pkg.description || metas.description || metas['meta.description'] || null,
  homepage: pkg.homepage || null, framework, dev: devCmd ? { command: devCmd, port: PORT || null } : null,
  readme: { title: rmTitle, summary: rmFirst, sections: rmSections }, metas,
  copy_by_frequency: top(copy, 150), css_vars: vars, colors_by_frequency: top(colors, 30), font_families_by_use: top(fams, 12),
  google_fonts: [...new Set(gfonts)], next_fonts: [...new Set(nextFonts)], font_faces: faces,
  routes: [...routes].sort(), key_components: components, demo_material: demo, brand_files: logos.map((f) => f.rel),
  privacy_flags, data_files_with_possible_real_people: seedish, files_read: files.length,
};
fs.writeFileSync('assets/project/info.json', JSON.stringify(info, null, 2));
console.log(`assets/project/info.json  "${info.name}"  (${framework}, ${files.length} files read)`);
console.log(`copy lines: ${Object.keys(copy).length}   routes: ${routes.size}   components: ${components.length}   demo folders: ${demo.length}`);
console.log(`fonts: ${[...new Set([...top(fams, 4).map(([f]) => f), ...gfonts, ...nextFonts])].slice(0, 6).join(', ') || 'none found'}   files copied: ${nf} → assets/fonts/`);
console.log(`colours: ${top(colors, 6).map(([c]) => c).join(' ') || 'none'}   :root vars: ${Object.keys(vars).length}   brand files: ${logos.length} → assets/brand/`);
if (devCmd) console.log(`real UI: cd ${SRC} && ${devCmd}, then  node scripts/capture.mjs http://localhost:${PORT || '<port>'} --sections "..."`);
if (privacy_flags.length) console.log(`PRIVACY: ${privacy_flags.length} item(s) must not reach the screen: ${privacy_flags.slice(0, 6).map((f) => `${f.kind} ${f.value}`).join(', ')}`);
if (seedish.length) console.log(`PRIVACY: seed/fixture data may hold real people (${seedish.slice(0, 3).join(', ')}): use fictional stand-ins on screen`);
