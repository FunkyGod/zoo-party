# 动物园派对 · 全量完整版

像素治愈系动物园经营游戏：在 320–430px 竖屏里，从 295G 推荐蓝图起步，铺设步道与配套、建展馆、引进 146 种动物中的住客、招聘 11 类岗位员工、处理 47 类事故与 5 条研究线、推进 8 个保护项目、举办派对并经营门票/餐饮/零售/体验/捐赠，把荒草地经营成有口碑的动物园。

纯 HTML / CSS / JavaScript，**无构建、无第三方库、无外链、纯离线运行**，可直接部署到任意静态托管或打包为小工具。

![日间园区](docs/screenshots/zoo-day-390.png)
![夜间园区](docs/screenshots/zoo-night-320.png)

## 在线试玩

- 网站：**https://zoo.funkygod.vip**（Cloudflare Pages，`main` 分支推送后自动构建部署）
- 开源仓库：**https://github.com/FunkyGod/zoo-party**

## 特色

- **默认场景化首页**：像素动物园场景 + 头像气泡对话 + 三步阶段条/唯一主任务 CTA + 底部操作 dock；保留 8×8 网格与槽位卡视图切换。
- **完整内容量**：146 动物 / 47 建筑 / 11 岗位 / 6 客群 / 47 事故 / 13 设备 / 21 库存 / 11 商品 / 11 体验 / 9 捐赠 / 5 研究线 / 8 保护项目 / 12 观察目标 / 3 认证。
- **可听的声音**：默认静音、首次手势解锁；C 大调五声 BGM 与四时段（dawn/day/dusk/night）及派对/拥挤变体、6 种操作音效、轻量环境层；无 WebAudio 安全降级。
- **可读与可点**：320/390/430 三宽适配、44px 触控热区、`prefers-reduced-motion` 全关动画、纯文字 `[图位]` 降级、零横向溢出。
- **本地存档**：自动槽双缓冲 + 手动槽 1–3 + JSON 导出/导入；退出/切后台冻结模拟，不补算离线时间。
- **离线与无障碍**：无外链/无 CDN/无外部音频图片；焦点管理、弹层 Esc 关闭与焦点归还、不可逆操作确认。

## 快速开始

```bash
# 在本仓库根目录启动静态服务器
python -m http.server 8000
# 打开 http://127.0.0.1:8000/prototype/
```

也可以直接运行 `node tools/build-pages.mjs`，生成根目录即首页的静态站点 `dist/pages/`；或运行 `node tools/build-xhs-minitool.mjs` 生成小红书小工具上传包 `dist/xhs-minitool/zoo-party-xhs.zip`（根目录 `index.html`，容器 Storage 适配）。

## 测试与审计

```bash
node tests/full/run-all.mjs       # engine 242 + full-data 29 + ui-smoke 50 = 321 断言
node tools/audit-full-game.mjs    # 数据完整性/资产覆盖/离线/自动测试审计
```

- 测试入口：`prototype/test-engine.js`、`tests/full/full-data-tests.mjs`、`tests/full/ui-smoke.mjs`（headless Chrome CDP）。
- 设计契约与数值规范见 `docs/design/final/`；开发与验收记录见 `prototype/README.md`。
- 资源映射：`assets/pixel/manifest.json`、`assets/pixel/asset-map.json`（223 根素材 / 390 PNG / 6 装饰）。

## 目录结构

```
prototype/          可玩页面（index.html / css / js / test-engine.js）
assets/pixel/       像素素材与 manifest / asset-map
data/full/          全量数据 JSON 与校验脚本
docs/design/final/  冻结设计契约与数值规范
docs/screenshots/   README 截图
tests/full/         自动化测试（engine / full-data / ui-smoke）
tools/              构建（Pages / 小红书小工具）与审计脚本
```

## 部署

- **网站**：`node tools/build-pages.mjs` 产出 `dist/pages/`；Cloudflare Pages 构建命令 `node tools/build-pages.mjs`，输出目录 `dist/pages`。
- **小红书小工具**：`node tools/build-xhs-minitool.mjs` 产出根目录为 `index.html` 的 zip；存储走容器 `window.xhs.miniTool` Storage API（客户端 9.46+），无浏览器 Web 存储/文件下载/外链请求。上传后需在创服平台模拟器、Android 与 iOS 真机扫码验证。

## 许可

MIT License，见 [LICENSE](LICENSE)。
