// 极简 CDP 驱动（仅用 Node 22 内置 WebSocket/fetch，无第三方依赖）
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const CHROME_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  process.env.CHROME_PATH
].filter(Boolean);

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function waitFor(fn, timeoutMs = 20000, label = 'wait') {
  const t0 = Date.now();
  let lastErr;
  while (Date.now() - t0 < timeoutMs) {
    try { const v = await fn(); if (v) return v; } catch (e) { lastErr = e; }
    await sleep(150);
  }
  throw new Error(`timeout ${label}${lastErr ? ': ' + lastErr.message : ''}`);
}
function killTree(child) {
  if (!child || child.killed) return;
  try {
    if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else child.kill('SIGKILL');
  } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
}

export class Page {
  constructor(ws) {
    this.ws = ws; this.nextId = 1; this.pending = new Map();
    this.errors = []; this.consoleErrors = []; this.logErrors = [];
    ws.addEventListener('message', ev => {
      let msg; try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id); this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error))); else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails || {};
        this.errors.push((d.exception && (d.exception.description || d.exception.value)) || d.text || 'exception');
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        if (msg.params.type === 'error') this.consoleErrors.push((msg.params.args || []).map(a => a.value != null ? a.value : (a.description || a.type)).join(' '));
      } else if (msg.method === 'Log.entryAdded') {
        const en = msg.params.entry || {};
        if (en.level === 'error' && !/favicon/i.test(en.url || en.text || '')) this.logErrors.push(en.text || en.url || 'log error');
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      try { this.ws.send(JSON.stringify({ id, method, params })); } catch (e) { this.pending.delete(id); reject(e); }
    });
  }
  async evaluate(expression, { awaitPromise = true, returnByValue = true } = {}) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise, returnByValue, userGesture: true });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error('evaluate error: ' + ((d.exception && (d.exception.description || d.exception.value)) || d.text) + ' :: ' + expression.slice(0, 120));
    }
    return r.result ? r.result.value : undefined;
  }
  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await sleep(120);
  }
  async navigate(url, waitMs = 900) {
    await this.send('Page.navigate', { url });
    // 不仅等 readyState：确保页面已从 about:blank 导航到目标地址，避免并发/旧标签页误判已加载
    await waitFor(async () => {
      try {
        return await this.evaluate(`document.readyState === 'complete' && location.href !== 'about:blank' && location.href.startsWith(${JSON.stringify(url)})`);
      } catch (e) { return false; }
    }, 15000, 'load ' + url);
    await sleep(waitMs);
  }
  async reload(waitMs = 900) {
    await this.send('Page.reload', { ignoreCache: true });
    await waitFor(async () => { try { return await this.evaluate('document.readyState === "complete" && !!document.getElementById("view")'); } catch (e) { return false; } }, 15000, 'reload');
    await sleep(waitMs);
  }
  async wait(ms) { await sleep(ms); }
  async click(selector) {
    const ok = await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; if (el.disabled) return false; el.click(); return true; })()`);
    await sleep(180);
    return ok;
  }
  async clickText(text, selector = 'button') {
    const ok = await this.evaluate(`(() => { const els = [...document.querySelectorAll(${JSON.stringify(selector)})]; const el = els.find(x => (x.innerText || x.textContent || '').replace(/\\s+/g,' ').includes(${JSON.stringify(text)})); if (!el) return false; if (el.disabled) return false; el.click(); return true; })()`);
    await sleep(180);
    return ok;
  }
  async setInput(selector, value) {
    const ok = await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.focus(); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(320);
    return ok;
  }
  async visible(selector) {
    return await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity || 1) > 0; })()`);
  }
  async overflow() {
    return await this.evaluate(`(() => { const de = document.documentElement, b = document.body, ph = document.getElementById('phone'); return { innerWidth: window.innerWidth, docScroll: de.scrollWidth, bodyScroll: b.scrollWidth, phoneW: ph ? Math.round(ph.getBoundingClientRect().width) : 0, phoneScroll: ph ? ph.scrollWidth : 0, overflow: Math.max(de.scrollWidth, b.scrollWidth, ph ? ph.scrollWidth : 0) > window.innerWidth + 1 }; })()`);
  }
  async close() { try { this.ws.close(); } catch (e) {} }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address() && srv.address().port;
      srv.close(() => resolve(p));
    });
  });
}

async function startStaticServer(root) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const port = await getFreePort();
    const server = spawn('python', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', root], { stdio: 'ignore', windowsHide: true });
    try {
      // 校验端口确实由本次预览服务占用（防端口撞车/旧服务残留）
      await waitFor(async () => {
        const r = await fetch(`http://127.0.0.1:${port}/prototype/`);
        if (!r.ok) return false;
        const text = await r.text();
        return /动物园派对/.test(text);
      }, 12000, 'http server');
      return { port, server };
    } catch (e) {
      lastErr = e;
      killTree(server);
      await sleep(150);
    }
  }
  throw lastErr || new Error('http server failed');
}

export async function launch({ root, width = 390, height = 844 } = {}) {
  const chromePath = CHROME_CANDIDATES.find(p => fs.existsSync(p));
  if (!chromePath) throw new Error('Chrome/Edge not found');
  const { port, server: httpServer } = await startStaticServer(root);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'zoo-ui-smoke-'));
  const chrome = spawn(chromePath, [
    '--headless=new', '--remote-debugging-port=0', '--remote-allow-origins=*',
    `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-gpu',
    '--hide-scrollbars', '--disable-extensions', '--mute-audio', '--window-size=430,900', 'about:blank'
  ], { stdio: 'ignore', windowsHide: true });
  let debugPort = 0;
  let ws = null;
  try {
    // 使用独立 profile 的 DevToolsActivePort，避免固定/随机端口撞到其他 worker 的浏览器
    const portFile = path.join(profile, 'DevToolsActivePort');
    debugPort = await waitFor(async () => {
      try {
        if (!fs.existsSync(portFile)) return null;
        const lines = fs.readFileSync(portFile, 'utf8').split(/\r?\n/);
        const p = parseInt(lines[0], 10);
        return p > 0 ? p : null;
      } catch (e) { return null; }
    }, 20000, 'chrome devtools port');
    const wsUrl = await waitFor(async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
        const list = await r.json();
        const pg = list.find(x => x.type === 'page' && x.webSocketDebuggerUrl);
        return pg ? pg.webSocketDebuggerUrl : null;
      } catch (e) { return null; }
    }, 15000, 'chrome page');
    ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('ws open timeout')), 10000);
      ws.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
      ws.addEventListener('error', () => { clearTimeout(timer); reject(new Error('ws error')); }, { once: true });
    });
    const page = new Page(ws);
    await page.send('Runtime.enable');
    await page.send('Page.enable');
    await page.send('Log.enable');
    await page.setViewport(width, height);
    const baseUrl = `http://127.0.0.1:${port}`;
    let cleaned = false;
    return {
      page, baseUrl, port, debugPort,
      async cleanup() {
        if (cleaned) return;
        cleaned = true;
        try { await page.close(); } catch (e) {}
        try { if (ws) ws.close(); } catch (e) {}
        killTree(chrome); killTree(httpServer);
        await sleep(300);
        try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); } catch (e) {}
      }
    };
  } catch (e) {
    try { if (ws) ws.close(); } catch (e2) {}
    killTree(chrome); killTree(httpServer);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 2, retryDelay: 150 }); } catch (e2) {}
    throw e;
  }
}
