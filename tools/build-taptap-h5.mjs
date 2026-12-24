// 构建 TapTap H5 上传包：dist/taptap/zoo-party-h5.zip
// 结构要求（TapTap H5）：zip 根目录仅一个游戏文件夹 game/，game/index.html 位于第一层。
// 源项目位于 prototype/，CSS/JS 引用了 ../assets/pixel 与 ../../assets/pixel；
// 打包时复制为 game/{index.html,css,js,assets/pixel} 并改写为包内相对路径，不改源文件。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outRoot = path.join(root, 'dist', 'taptap');
const gameDir = path.join(outRoot, 'game');
const zipPath = path.join(outRoot, 'zoo-party-h5.zip');

function rm(p) { try { fs.rmSync(p, { recursive: true, force: true }); } catch (e) {} }
function copyFileRel(rel, transform) {
  const src = path.join(root, rel);
  const dst = path.join(gameDir, rel.replace(/^prototype\//, ''));
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (transform) {
    const text = fs.readFileSync(src, 'utf8');
    fs.writeFileSync(dst, transform(text));
  } else {
    fs.copyFileSync(src, dst);
  }
}

rm(outRoot);
fs.mkdirSync(gameDir, { recursive: true });

// index.html / css / js（不包含测试与 README）
copyFileRel('prototype/index.html');
copyFileRel('prototype/css/styles.css', (s) => s.replaceAll('../../assets/pixel/', '../assets/pixel/'));
for (const name of ['app.js', 'audio.js', 'catalog.js', 'data.js', 'engine.js', 'full.js', 'icons.js']) {
  copyFileRel('prototype/js/' + name, (s) => s
    .replaceAll('src="../assets/pixel/', 'src="assets/pixel/')
    .replaceAll('"../assets/pixel/', '"assets/pixel/')
    .replaceAll('../assets/pixel/', 'assets/pixel/')
    .replaceAll("const ASSET_BASE = '../assets/pixel/';", "const ASSET_BASE = 'assets/pixel/';")
    .replaceAll('src="../${esc(assetMap.', 'src="${esc(assetMap.'));
}
// 全量像素资产
fs.cpSync(path.join(root, 'assets', 'pixel'), path.join(gameDir, 'assets', 'pixel'), { recursive: true });

// 校验：index.html 在第一层、无残留越界引用
const idx = path.join(gameDir, 'index.html');
if (!fs.existsSync(idx)) throw new Error('missing game/index.html');
const leftovers = [];
(function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (/\.(html|js)$/i.test(ent.name)) {
      const s = fs.readFileSync(p, 'utf8');
      if (/\.\.\/assets\/pixel|\.\.\/\$\{esc\(assetMap/.test(s)) leftovers.push(path.relative(gameDir, p));
    } else if (/\.css$/i.test(ent.name)) {
      const s = fs.readFileSync(p, 'utf8');
      if (/\.\.\/\.\.\/assets\/pixel/.test(s)) leftovers.push(path.relative(gameDir, p));
    }
  }
})(gameDir);
if (leftovers.length) throw new Error('leftover asset paths: ' + leftovers.join(', '));

// 打包：python zipfile 保持 game/ 为唯一顶层目录
rm(zipPath);
const py = spawnSync('python', ['-c', `
import os, zipfile, sys
base = sys.argv[1]
out = sys.argv[2]
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for dirpath, dirnames, filenames in os.walk(os.path.join(base, 'game')):
        dirnames.sort(); filenames.sort()
        for fn in filenames:
            full = os.path.join(dirpath, fn)
            arc = os.path.relpath(full, base).replace(os.sep, '/')
            z.write(full, arc)
print('zipped')
`, outRoot, zipPath], { encoding: 'utf8' });
if (py.status !== 0) throw new Error('zip failed: ' + (py.stderr || py.stdout));
const size = fs.statSync(zipPath).size;
const top = spawnSync('python', ['-c', `import zipfile,json,sys; z=zipfile.ZipFile(sys.argv[1]); names=z.namelist(); tops=sorted(set(n.split('/')[0] for n in names)); print(json.dumps({'top':tops,'files':len(names),'first':names[:3],'has_index':'game/index.html' in names,'bytes':__import__('os').path.getsize(sys.argv[1])}))`, zipPath], { encoding: 'utf8' });
console.log(top.stdout.trim());
