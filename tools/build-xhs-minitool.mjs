// 构建小红书小工具上传包：dist/xhs-minitool/zoo-party-xhs.zip
// 规格：zip 根目录直接是 index.html + css/js/assets；离线资源全相对路径；
// 浏览器 Web 存储替换为容器 Storage API（window.xhs.miniTool）的同步内存缓存桥；
// 移除 a[download]/Blob 导出路径（容器不支持文件下载）。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outRoot = path.join(root, 'dist', 'xhs-minitool');
const site = path.join(outRoot, 'site');
const zipPath = path.join(outRoot, 'zoo-party-xhs.zip');

fs.rmSync(outRoot, { recursive: true, force: true });
fs.mkdirSync(path.join(site, 'css'), { recursive: true });
fs.mkdirSync(path.join(site, 'js'), { recursive: true });

const BRIDGE = `/* 小红书小工具存储桥：容器 Storage API（客户端 9.46+），不读写浏览器 Web 存储 */
(function () {
  'use strict';
  var mem = {};
  var timers = {};
  var hasStorage = false;
  var mt = window.xhs && window.xhs.miniTool;
  var readyResolve;
  var ready = new Promise(function (res) { readyResolve = res; });
  window.__ZooStorageReady = ready;

  function getItem(k) { k = String(k); return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; }
  function setItem(k, v) { k = String(k); v = String(v); mem[k] = v; scheduleSave(k, v); }
  function removeItem(k) { k = String(k); delete mem[k]; scheduleRemove(k); }
  window.__ZooStorage = { getItem: getItem, setItem: setItem, removeItem: removeItem };

  function parseVersion(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    var s = String(value);
    if (!/^[1-9]\\d{6,}$/.test(s)) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function readSyncVersion() {
    try {
      var x = window.xhs;
      if (!x) return null;
      var env = x.miniToolEnv || (x.miniTool && x.miniTool.miniToolEnv);
      if (env && env.buildVersion != null) return parseVersion(env.buildVersion);
      if (x.buildVersion != null) return parseVersion(x.buildVersion);
    } catch (e) {}
    return null;
  }
  function scheduleSave(k, v) {
    if (!hasStorage) return;
    clearTimeout(timers[k]);
    timers[k] = setTimeout(function () {
      try {
        var p = mt.setStorage({ key: k, data: v });
        if (p && typeof p.then === 'function') {
          p.then(function (r) { if (!(r && r.errMsg === 'setStorage:ok')) console.warn('storage write unconfirmed'); })
           .catch(function () { console.warn('storage write failed'); });
        }
      } catch (e) { console.warn('storage write failed'); }
    }, 80);
  }
  function scheduleRemove(k) {
    if (!hasStorage) return;
    clearTimeout(timers[k]);
    timers[k] = setTimeout(function () {
      try {
        var p = mt.removeStorage({ key: k });
        if (p && typeof p.then === 'function') p.catch(function () { console.warn('storage remove failed'); });
      } catch (e) { console.warn('storage remove failed'); }
    }, 80);
  }
  async function init() {
    try {
      var version = readSyncVersion();
      if (version == null && mt && typeof mt.getLaunchOptions === 'function') {
        try {
          var lo = await mt.getLaunchOptions();
          version = parseVersion(lo && lo.miniToolEnv && lo.miniToolEnv.buildVersion);
        } catch (e) {}
      }
      if (!(version >= 9460) || !mt || typeof mt.setStorage !== 'function' || typeof mt.getStorage !== 'function') { readyResolve(); return; }
      hasStorage = true;
      try {
        var info = await mt.getStorageInfo();
        var keys = (info && (info.keys || info.data)) || [];
        if (Array.isArray(keys)) {
          for (var i = 0; i < keys.length; i++) {
            var k = typeof keys[i] === 'string' ? keys[i] : (keys[i] && keys[i].key);
            if (!k || k.indexOf('zoo_') !== 0) continue;
            try {
              var r = await mt.getStorage({ key: k });
              if (r && typeof r.data === 'string') mem[k] = r.data;
            } catch (e) {}
          }
        }
      } catch (e) {}
      readyResolve();
    } catch (e) { readyResolve(); }
  }
  init();
})();
`;

const EXPORT_REPLACEMENT = `  function doExport() {
    const g = App.game;
    if (!g) return;
    showToast('📤 小工具内暂不支持导出文件：可使用本机自动槽 / 手动槽存档，重新打开后会从容器存储恢复', 'warn');
  }`;

const BOOT_OLD = `  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();`;
const BOOT_NEW = `  function __zooStart() { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }
  if (window.__ZooStorageReady && typeof window.__ZooStorageReady.then === 'function') {
    window.__ZooStorageReady.then(__zooStart, __zooStart);
  } else __zooStart();
})();`;

let index = fs.readFileSync(path.join(root, 'prototype', 'index.html'), 'utf8')
  .replace('name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no"', 'name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no"')
  .replace('<script src="js/data.js"></script>', '<script src="js/xhs-storage.js"></script>\n  <script src="js/data.js"></script>');
fs.writeFileSync(path.join(site, 'index.html'), index);

const css = fs.readFileSync(path.join(root, 'prototype', 'css', 'styles.css'), 'utf8')
  .replaceAll('../../assets/pixel/', '../assets/pixel/');
fs.writeFileSync(path.join(site, 'css', 'styles.css'), css);

fs.writeFileSync(path.join(site, 'js', 'xhs-storage.js'), BRIDGE);
for (const name of ['app.js', 'audio.js', 'catalog.js', 'data.js', 'engine.js', 'full.js', 'icons.js']) {
  let js = fs.readFileSync(path.join(root, 'prototype', 'js', name), 'utf8').replace(/\r\n/g, '\n');
  if (name !== 'icons.js') {
    js = js
      .replaceAll('src="../assets/pixel/', 'src="assets/pixel/')
      .replaceAll('"../assets/pixel/', '"assets/pixel/')
      .replaceAll('../assets/pixel/', 'assets/pixel/')
      .replaceAll("const ASSET_BASE = '../assets/pixel/';", "const ASSET_BASE = 'assets/pixel/';")
      .replaceAll('src="../${esc(assetMap.', 'src="${esc(assetMap.');
  }
  js = js.replace(/localStorage/g, 'window.__ZooStorage');
  if (name === 'app.js') {
    const exportRe = /  function doExport\(\) \{[\s\S]*?\n  \}\n\n  function handleAction/;
    if (!exportRe.test(js)) throw new Error('doExport block not found');
    js = js.replace(exportRe, EXPORT_REPLACEMENT + '\n\n  function handleAction');
    if (!js.includes(BOOT_OLD)) throw new Error('boot block not found');
    js = js.replace(BOOT_OLD, BOOT_NEW);
  }
  fs.writeFileSync(path.join(site, 'js', name), js);
}
fs.cpSync(path.join(root, 'assets', 'pixel'), path.join(site, 'assets', 'pixel'), { recursive: true });

// 自检：根 index、无 web 存储/下载/外链/越界引用
const bad = [];
(function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (/\.(html|js|css|json)$/i.test(ent.name)) {
      const s = fs.readFileSync(p, 'utf8');
      const rel = path.relative(site, p);
      if (/localStorage|sessionStorage|indexedDB/.test(s)) bad.push('web-storage:' + rel);
      if (/\.download\s*=|URL\.createObjectURL|new Blob\(/.test(s)) bad.push('download:' + rel);
      if (/fetch\(|XMLHttpRequest|new WebSocket|eval\(|new Function|window\.open|window\.prompt/.test(s)) bad.push('banned-api:' + rel);
      if (/\.css$/i.test(ent.name)) { if (/\.\.\/\.\.\/assets\/pixel/.test(s)) bad.push('path:' + rel); }
      else if (/\.\.\/assets\/pixel|\.\.\/\$\{esc\(assetMap/.test(s)) bad.push('path:' + rel);
      if (/https?:\/\//.test(s.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '').replace(/www\.w3\.org\/2000\/svg/g, ''))) bad.push('external-url:' + rel);
    }
  }
})(site);
if (bad.length) throw new Error('xhs minitool check failed: ' + bad.join(', '));
if (!fs.existsSync(path.join(site, 'index.html'))) throw new Error('index.html missing at zip root');

// 打包：根目录直接是文件
const py = spawnSync('python', ['-c', `
import os, zipfile, sys
base, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for dirpath, dirnames, filenames in os.walk(base):
        dirnames.sort(); filenames.sort()
        for fn in filenames:
            full = os.path.join(dirpath, fn)
            arc = os.path.relpath(full, base).replace(os.sep, '/')
            z.write(full, arc)
print('zipped')
`, site, zipPath], { encoding: 'utf8' });
if (py.status !== 0) throw new Error('zip failed: ' + (py.stderr || py.stdout));
const size = fs.statSync(zipPath).size;
const top = spawnSync('python', ['-c', `import zipfile,json,sys,os; z=zipfile.ZipFile(sys.argv[1]); names=z.namelist(); print(json.dumps({'top':sorted(set(n.split('/')[0] for n in names)),'files':len(names),'has_index':'index.html' in names,'bytes':os.path.getsize(sys.argv[1])}))`, zipPath], { encoding: 'utf8' });
console.log(top.stdout.trim());
