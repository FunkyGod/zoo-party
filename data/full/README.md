# 全量世界对象数据（LT2.4 · 2026-12-22）

> 本目录由策划从 `docs/design/final/` 只读提取，**不得手改数值/规则**；如与 final 冲突，以 final 为准。
> 开发接入时可直接 `JSON.parse` / `fetch('./data/full/*.json')`，或打包为 `prototype/js/catalog.js`。

## 文件与计数

| 文件 | 内容 | 计数 |
|---|---|---:|
| `animals.json` | 146 种动物结构化参数（含 `id/nameZh/nameEn/assetSlug/introFee/dailyCost/attraction/habitat/group/mixWhitelist/welfareNeeds/breeding/diseases/incidents/sellPrice/transferCP/unlock/prosCons/raw` 等） | 146 |
| `animal-asset-map.json` | 146 个动物 ID → `assetSlug` / 建议 PNG 文件名 / 路径 / 当前是否存在 | 146 |
| `animals-report.md` | 146 动物逐项核对报告（与 final/03 权威映射表、生命周期表交叉校验） | — |
| `buildings.json` | 建筑（含 `/meta`/`buildings[]`） | 47 |
| `building-asset-map.json` | 建筑 ID → `assetSlug` / `suggestedFileName` | 47 |
| `staff.json` | 岗位（`staff[]`） + 员工专长（`specialties[]`） | 11 + 7 |
| `guests.json` | 六客群（`guests[]`，份额合计 100%） | 6 |
| `items.json` | `inventoryItems[]` 21（20 常规+1 珍稀成品）、`themeGoods[]` 11、`experiences[]` 11（10 常规+1 导览团）、`donations[]` 9、`commerceRules{}` | 21 / 11 / 11 / 9 |
| `incidents.json` | `incidents[]` 47（P0 9 / P1 38）、`equipment[]` 13、`rsvModules[]` 4、`cpCertifications[]` 3 | 47 / 13 / 4 / 3 |
| `research.json` | `researchLines[]` 5、`projects[]` 8、`weeklyGoals[]` 12、`sharedRules{}` | 5 / 8 / 12 |
| `world-report.md` | 提取范围、分类分布、口径说明与冲突记录 | — |
| `validate-world.py` / `validation-output.txt` | 世界对象独立校验（回读 final 对比 ID/计数/关键值） | 51 PASS / 0 FAIL |
| `validate-animals.py` | 动物独立校验（count=146、唯一 ID、必填字段、条件字段、asset-map 146/146） | PASS |
| `build-world-data.py` | 世界对象可复现生成脚本（只读 final，重跑覆盖 7 个 JSON） | — |

## 顶层结构约定

- 各 JSON 顶层含 `meta`：`source`、计数、`extractionNotes` / `ruleNotes`（说明口径与原文歧义）。
- 对象数组每个条目保留 `id`（建筑 `bld_*`、岗位 `staff_*`、客群 `guest_*`、事故 `inc_*` 等）、中英文名称、`rawRow`/`rawText`/`clauses` 原文，以及可结构化的关键字段（费用、维护、容量、份额、概率、冷却等）。
- 建筑 `assetSlug` 与 `suggestedFileName` 用于接图；同时参考 `assets/pixel/asset-map.json`（美术最终映射）。
- 事故分类/严重度/P0%/自动暂停/冷却等字段见 `incidents.json` 各条；设备/科研模块/CP 认证同表分组。

## 已知口径说明

- `weeklyGoals` 以 `10-mobile-game-strategy.md §6.2` 权威表为准（WG-01..12）；`07` 中有条目的来源标注差异已记入 `world-report.md`。
- 事故 `#24` 冷却/分支等口径以 final 原文为准，结构化字段未擅自改写；开发实现需读取 `clauses`/`rawText` 对照。
- 建筑分类原始值 `categoryRaw` 与归并 `category` 并存；UI 展示可用归并类别，规则判断以 final 表为准。
- 现有 `assets/pixel/` 快照中建筑同名图 28 个，缺 19 个（见 `building-asset-map.json` 与 `world-report.md`）；美术生成后请以 `assets/pixel/asset-map.json` 为准。
