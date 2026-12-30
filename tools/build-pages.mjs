// 构建 Cloudflare Pages 静态站点：dist/pages/
// 产出根目录即游戏首页（index.html + css/js/assets），路径全部改为包内相对路径。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist', 'pages');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'css'), { recursive: true });
fs.mkdirSync(path.join(out, 'js'), { recursive: true });

const indexSrc = fs.readFileSync(path.join(root, 'prototype', 'index.html'), 'utf8')
  .replace('name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no"', 'name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no"');
fs.writeFileSync(path.join(out, 'index.html'), indexSrc);

let css = fs.readFileSync(path.join(root, 'prototype', 'css', 'styles.css'), 'utf8');
css = css.replaceAll('../../assets/pixel/', '../assets/pixel/');
fs.writeFileSync(path.join(out, 'css', 'styles.css'), css);

for (const name of ['app.js', 'audio.js', 'catalog.js', 'data.js', 'engine.js', 'full.js', 'icons.js']) {
  let js = fs.readFileSync(path.join(root, 'prototype', 'js', name), 'utf8');
  if (name !== 'icons.js') {
    js = js
      .replaceAll('src="../assets/pixel/', 'src="assets/pixel/')
      .replaceAll('"../assets/pixel/', '"assets/pixel/')
      .replaceAll('../assets/pixel/', 'assets/pixel/')
      .replaceAll("const ASSET_BASE = '../assets/pixel/';", "const ASSET_BASE = 'assets/pixel/';")
      .replaceAll('src="../${esc(assetMap.', 'src="${esc(assetMap.');
  }
  fs.writeFileSync(path.join(out, 'js', name), js);
}
fs.cpSync(path.join(root, 'assets', 'pixel'), path.join(out, 'assets', 'pixel'), { recursive: true });

// 自检：根目录 index.html、相对资源、无外链、无越界路径
const leftovers = [];
(function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (/\.(html|js|css)$/i.test(ent.name)) {
      const s = fs.readFileSync(p, 'utf8');
      if (/\.css$/i.test(ent.name)) { if (/\.\.\/\.\.\/assets\/pixel/.test(s)) leftovers.push(path.relative(out, p)); }
      else if (/\.\.\/assets\/pixel|\.\.\/\$\{esc\(assetMap/.test(s)) leftovers.push(path.relative(out, p));
      if (/https?:\/\//.test(s.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '').replace(/www\.w3\.org\/2000\/svg/g, ''))) leftovers.push('external-url:' + path.relative(out, p));
    }
  }
})(out);
if (leftovers.length) throw new Error('pages build check failed: ' + leftovers.join(', '));

const files = [];
(function walk(dir) { for (const ent of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, ent.name); if (ent.isDirectory()) walk(p); else files.push(path.relative(out, p)); } })(out);
console.log(JSON.stringify({ out: 'dist/pages', files: files.length, bytes: files.reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0), hasIndex: files.includes('index.html') }));

// [adsense-google] Website-only Google AdSense + sitemap assets
{
  const __adsOut = path.resolve(process.cwd(), "dist/pages");
  fs.mkdirSync(__adsOut, { recursive: true });
  fs.writeFileSync(path.join(__adsOut, 'ads.txt'), "google.com, pub-2318476626046237, DIRECT, f08c47fec0942fa0\n");
  fs.writeFileSync(path.join(__adsOut, 'sitemap.xml'), "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url><loc>https://zoo.funkygod.vip/</loc></url>\n</urlset>\n");
  const __adsIdx = path.join(__adsOut, 'index.html');
  if (fs.existsSync(__adsIdx)) {
    let __adsHtml = fs.readFileSync(__adsIdx, 'utf8');
    if (!__adsHtml.includes('pub-2318476626046237')) {
      __adsHtml = __adsHtml.replace(/<head([^>]*)>/i, '<head$1>\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2318476626046237" crossorigin="anonymous"></script>');
      fs.writeFileSync(__adsIdx, __adsHtml);
    }
  }
}
