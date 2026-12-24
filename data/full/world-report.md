# 全量非动物世界对象数据提取报告（LT2.4 · 2026-12-22）

- 任务：把动物以外的全部世界对象从 `docs/design/final/` 冻结文档提取为开发可直接使用的结构化数据。
- 输出目录：`data/full/`。
- 数据版本：`LT2.4 · 2026-12-22`（对应 `docs/design/final/04、05、06、07`）。
- 只读来源：`docs/design/final/04-facilities-staff-visitors.md`、`05-items-and-commerce.md`、`06-incident-parameters.md`、`07-research-and-conservation.md`、`08-combinations-and-scenarios.md`（场景/计数对照）；另只读 `10-mobile-game-strategy.md §6.2`（WG-01..12 权威表，07/05/02 均引用该表）、`00/01`（工资成长/派对参与率交叉核对）。未修改 `docs/design/final/`、`prototype/`、`assets/`、`opendesign-*` 或任何数值。
- 提取策略：以 final 原文为唯一事实源；表格逐行解析，段落保留 `rawText`/`rawRow`/`clauses`/`fields`；`structuredCapacity`、`guestRates`、`keyNumbers` 等结构化字段只做原文正则抽取，不新增规则或数值。原文有歧义或条件分支时，保留原文并另记备注（见第 4 节）。

## 1. 文件清单与计数

| 文件 | 内容 | 计数（校验值） |
|---|---|---:|
| `buildings.json` | 47 建筑（ID/中英文名/类别/assetSlug/造价/维护/升级/占地/容量效果/岗位/解锁/原文行/结构化容量） | **47** |
| `building-asset-map.json` | 47 建筑 ID → assetSlug/建议文件名（另记现有 `assets/pixel` 同名文件是否存在） | **47** |
| `staff.json` | 11 岗位 + 7 大专长 + 薪资/职责/允许专长/规则注记 | 岗位 **11**，专长 **7** |
| `guests.json` | 6 客群（份额/钱包/时间格/餐率/礼率/偏好/派对率/导览率） | **6**（份额合计 100%） |
| `items.json` | 经营库存 20 + 珍稀成品 1、主题商品 11、体验 10 常规 + 1 导览团、捐赠 9、票务/派对商业规则、派生展示规则 | 库存 **21**（20+1）；商品 **11**；体验 **11**（10+1）；捐赠 **9** |
| `incidents.json` | 47 事故（24 主 + 23 补；含字段/数值/玩家短文/原文）+ 13 园内永久设备 + 4 `rsv_*` 科研模块 + 3 项 CP 认证 | 事故 **47**（P0 **9** / P1 **38**；`disease_tag=1` **9**）；设备 **13**；rsv **4**；认证 **3** |
| `research.json` | 5 研究线、8 保护项目、12 本地周观察目标 WG-01..12、共享规则/防刷池/普通移交 | 研究线 **5**；项目 **8**；WG **12** |
| `world-report.md` | 本报告 | — |
| `validate-world.py` | 独立校验脚本（同时回读 final/04/05/06/07/10 对比 ID/计数/关键值） | **51 项 PASS / 0 FAIL** |
| `validation-output.txt` | 校验脚本实跑输出存档 | 51 PASS / 0 FAIL |
| `build-world-data.py` | 可复现生成脚本（只读 final，重跑覆盖上述 7 个 JSON） | — |

### 1.1 建筑分类分布（`buildings.json`）

| 类别 | 数量 |
|---|---:|
| 功能设施 | 16 |
| 水族馆 | 9 |
| 栖地 | 5 |
| 景观 | 4 |
| 飞行鸟舍 | 4 |
| 小型展示 | 4 |
| 道路 | 3 |
| 栖地（半水生） | 1 |
| 栖地（寒带/极地） | 1 |
| **合计** | **47** |

### 1.2 资产映射覆盖

- `building-asset-map.json` 的 `assetSlug` 与 47 个建筑 ID 一一对应（沿用工程 `assets/pixel/bld_*.png` 命名），`suggestedFileName = <id>.png`。
- 生成时 `assets/pixel/` 已有同名图的建筑 **28** 个；暂无同名图的建筑 **19** 个（仅资产缺口提示，不影响规则数据）：
  `bld_stone_path, bld_flag_path, bld_ticket, bld_firstaid, bld_security, bld_feedstore, bld_staffroom, bld_party_stage, bld_recycling, bld_fountain, bld_statue, bld_av_large, bld_av_nocturnal, bld_aq_tank_l, bld_aq_predator, bld_aq_spec, bld_aq_mammal, bld_aq_touch, bld_ex_paludarium`。
- 若后续补齐美术，直接按映射文件名生成即可；`existingInAssetsPixel` 为生成时快照，不是强制命名。

## 2. 各 JSON 顶层结构与关键字段

- `buildings.json`：`{ meta, buildings[] }`。每条含 `id, nameZh, nameEn, category, assetSlug, suggestedFileName, sizeRaw, footprint{width,height,rotatable,visualRotationOnly}, constructionMinutes, costG, maintenanceRaw, maintenanceByLevel, upgradeCostRaw, upgradeCostByLevel, capacityOrEffectRaw, structuredCapacity, staffResponsibilityRaw, unlockRaw, rawRow, source`。`meta.ruleNotes` 保留 04 景观/4邻、育幼、LT2.4 产品决策回填注原文。
- `building-asset-map.json`：`{ meta, assets: { <buildingId>: { assetSlug, suggestedFileName, nameZh, nameEn, category, existingInAssetsPixel, existingPathIfAny } } }`。
- `staff.json`：`{ meta, staff[], specialties[] }`。岗位含 `baseWagePerDayG, coverageCapRaw, wuTasksAndDutiesRaw, absenceEffectRaw, allowedSpecialties, rawRow`；专长含 `applicableRoleIds, compliantBatchMinus1WuScopeRaw`。
- `guests.json`：`{ meta, guests[] }`。含 `sharePct, walletInclTicketG, timeSlots, foodRate, ordinaryGiftRate, preferencesRaw, partyParticipationRate, guidedTourParticipationRate, rawRow`。
- `items.json`：`{ meta, inventoryItems[21], themeGoods[11], experiences[11], donations[9], commerceRules }`。库存物品含 `pricePerUnitG, priceMeaning, unit, clauses, rawText, isRareFinishedProduct`；体验含 `prerequisitesRaw, ticketPriceG, costPerPersonG, dailyCapacity, guestRates, notesFailureRaw`（导览团另有 `maxGuestsPerTour, wuPerTour, durationMinutes, minStops/maxStops, maxToursPerParkPerDay, sections, rawText`）；`commerceRules` 收纳 `ticket_price=20`、`entry_cap=0/自动`、滚动 7 经营日派对 M_ad 减半规则（`6/7/9`、无主持 `3/3/4`、封顶 30）。
- `incidents.json`：`{ meta, incidents[47], equipment[13], rsvModules[4], cpCertifications[3] }`。事故含 `code, id, aliases, nameZh, categoryRaw, severity, kind, p0Percent, autoPauseTier, cooldownDays, cooldownRaw, cooldownNote, diseaseTag, keyNumbers{cashLossRaw,orderLossK,reputationLossR,welfareW,allMatches,timelineMinutes}, fields, playerVisibleShortText, rawText`。`meta.globalRuleParagraphs` 保留 06 顶部全部总则/自动暂停分级/卫生口径原文。
- `research.json`：`{ meta, researchLines[5], projects[8], weeklyGoals[12], sharedRules }`。研究线含 L1–L3 立项费/工作点/每点运行费/收益原文；项目含目标组/遗传阈值/研究/中心/Rep 门槛/准备费/移交费/WU/监测期/成果 CP/Rep/研究线工作点/教育解锁/冷却/30 日上限 + 原文行 + §2.1 细节原文；WG 含条件、绑定研究线、奖励原文。

## 3. 逐表计数核对（以 final 为准）

| 对象组 | 文档来源 | 文档计数/核对 | JSON 计数 | 结果 |
|---|---|---|---:|---|
| 建筑 | 04 `建筑47种` 表（10 数据列：ID/名称/尺寸/工期/造价/维护/升级/容量/岗位/解锁） | 47 行、47 唯一 ID | 47 | 一致 |
| 建筑资产映射 | buildings.json | 47 ID | 47 | 全覆盖、slug 唯一 |
| 岗位 | 04 `岗位11种` 表 | 11 行 | 11 | 一致 |
| 员工专长 | 04 `七大员工专长清单` 表 | 7 行 | 7 | 一致 |
| 客群 | 04 `六客群` 表 | 6 行、份额合计 30+18+22+12+10+8=100% | 6 | 一致 |
| 园内永久设备 | 05 `永久设备13` | 13 个 `### equip_*` | 13 | 一致 |
| 保护区科研模块 | 05 `保护区科研模块4` | 4 个 `### rsv_*` | 4 | 一致 |
| CP 认证 | 05 `保护区/中后期 CP 认证3项` 表 | 3 行（10/12/15 CP） | 3 | 一致 |
| 经营库存 + 珍稀成品 | 05 `经营库存20与珍稀成品1` | 21 个 `### item_*`（20 核心 + 1 `item_rare_souvenir`） | 21 | 一致 |
| 主题商品 | 05 `主题商品11` 表 | 11 行 `gds_*`；售价−采购成本=毛利逐项验证 | 11 | 一致 |
| 体验 | 05 `体验11` 表 + `### exp_guided_tour` | 10 行表 + 1 导览团 = 11 | 11 | 一致 |
| 捐赠去向 | 05 `捐赠去向9` | 9 个 `### don_*` | 9 | 一致 |
| 事故 | 06 全篇 24 主（`### n.`）+ 23 补（`#### A/W/E/R`） | 47 起；`→0日` 0、`D+` 0 | 47 | 一致 |
| 事故自动暂停分级 | 06 LT2.4 P1-4 | III 级 9 起 P0；I–II 级 38 起 P1 | P0 9 / P1 38 | 一致 |
| 防疫 `disease_tag=1` | 06 `LT2.3 防疫研究乘区` | 9 起 | 9 | 一致 |
| 研究线 | 07 §1 表 | 5 行（care/enrich/disease/education/efficiency），各 3 级 | 5 | 一致 |
| 保护项目 | 07 §2 总表 | 8 行 `proj_*` | 8 | 一致 |
| 本地周观察目标 | 10 §6.2 表（07/05/02 引用） | 12 行 `WG-01..WG-12` | 12 | 一致 |
| 场景/组合（辅助核对） | 08、09 | 09 记录 47/11/6/47/13/4+3/21/11/11/9/8/5/12 与提取一致 | — | 一致 |

### 3.1 关键冻结数值抽检（校验脚本已断言）

- `bld_ticket`：`ticket_price` 默认 20（0–80 步进 5）；`entry_cap` 默认 0/自动；入口自助 30 人/日；新档默认不建售票处；08 手设值 25/36/44/44/49 已注明。
- `bld_party_stage`：滚动 7 经营日第 1–3 场满额 12/15/18；超出场次 `6/7/9`；无主持再半 `3/3/4`；主持 +6 / 彩旗 +3 / 雕像 +3 / `mkt_local` +6 另计；M_ad 封顶 30；D100 首场 `M_ad=24`/+1555/+1405 不变。
- `bld_restroom`：卫生容量 80/120/160；P10/P13 展示“卫生满足率/洗手间可达容量/清洁负荷/建议”，不改 Hi 数值。
- `exp_guided_tour`：15G/人、成本 2G/人、≤15 人/团、2WU/团、90 模拟分钟、全园 ≤1 团/日、2–4 展点。
- 保护项目：8 项 CP 奖励 8/6/8/8/6/4/8/4；全部无现金奖；审计点按研究线余下的一半上限回流。
- 3 项 CP 认证：10 / 12 / 15 CP，均不兑现金。

## 4. 冲突 / 缺失项与提取口径说明

未发现“final 文档声明的对象数量”与提取计数不一致；以下为需要开发/主笔知悉的口径事项（均不改数值，以 final 原文为准）：

1. **WG-01..12 不在 07 正文中**：`07` 仅引用本地周观察目标；12 项权威表实际位于 `10-mobile-game-strategy.md §6.2`（05/02 也声明以 10 表为准）。`research.json.weeklyGoals` 已按 final/10 只读提取 12 项并在 `meta.notes` 标注来源；如需把 WG 表迁入 07 由主笔处理。
2. **`inc_protest`（#24，别名 `sys_protest`）无单一 `cooldownDays`**：轨道 1 无 10 营业日随机冷却（仅同目标触发后 240 模拟分钟防连发），轨道 2 保留 10 营业日随机冷却。为不把分支误写成通用值，JSON 中 `cooldownDays=null`，同时保留 `cooldownRaw`、`cooldownNote` 与 `aliases:["sys_protest"]`；其余 46 起 `cooldownDays` 均为确定整数。
3. **导览团为第 11 项体验但不在常规体验表行内**：`05` 用 `### exp_guided_tour` 单节描述；JSON 以 `experiences` 10 表行 + 1 导览团（`isGuidedTour:true`）合并为 11，并保留 `sections`/`rawText`。校验已断言 `maxGuestsPerTour=15, wuPerTour=2, durationMinutes=90, maxToursPerParkPerDay=1`。
4. **`item_rare_souvenir` 是“库存 20+珍稀成品 1”中的第 21 项**：原文首值 `45` 是**售价 G/件**，采购成本 `20 G/件` 见于后续条文（`item_rare_souvenir_stock`）。JSON 保留 `pricePerUnitG=45`（与原文首值同序）、新增 `salePriceG=45`、`purchaseCostG=20`、`priceMeaning` 说明，`isRareFinishedProduct=true`。其余 20 项 `pricePerUnitG` 为原文单位采购价/成本。
5. **`bld_science` 表行**：已核对 final/04 当前行含完整 10 数据列（含岗位/责任列），与 47 建筑表头一致；`buildings.json` 已正常解析（研究工位 1/2/3、`edu_topic_1..5`、导览团前置 Lv≥1 等）。
6. **`bld_cold_house` 类别含斜杠括号**：`寒带/极地馆/栖地（寒带/极地）` 按“最后一个括号外斜杠”拆分为 `nameZh=寒带/极地馆`、`category=栖地（寒带/极地）`，避免误拆成“极地）”。
7. **英文名/资产名属标识建议**：final 仅提供中文名与建筑 ID；`nameEn` 为与 ID 对应的英文标识建议，`assetSlug` 直接沿用 `bld_*`（与 `assets/pixel` 现名一致），不属于规则/数值。实际美术资产覆盖率见 §1.2（28/47 已有同名图，19 个待补图）。
8. **`rsv_outpost_station` Lv2/Lv3 认证消耗 4/8 CP** 是前哨站升级认证费，与 05 的 3 项非通胀 CP 认证（10/12/15 CP）是不同对象；`incidents.json` 分别保留在 `rsvModules` 与 `cpCertifications`，不混计。
9. **08 保护项目 CP 合计 52 / 30 日**与 `项目 CP ≤40/30D` 的池上限是“奖励面值 vs 防刷池”关系，不是计数冲突；`research.json.sharedRules.cpPools` 同时保留两者。
10. **`06` 事故 `w/L/k/r` 存在条件分支**（例如 `inc_escape` L 可选 40/60/80、`inc_heatstroke_visitor` 有医务室减免后 20/16/12、`inc_noise` 有目标栖地时 w=5）：`keyNumbers` 取原文首个基准值，`keyNumbers.allMatches` 保留全部命中值，`rawText` 保留完整分支；不做二次取舍。
11. **06 顶部原文与 LT2.4 注**：`incidents.json.meta.globalRuleParagraphs` 保留原文段落，其中包含 LT2.4 自动暂停分级（P0 9 起 III 级 / P1 38 起 I–II 级，仅提示层，不改后果/选项/恢复/冷却）与卫生展示/预警口径；已断言 `final/06` 无 `→0日`、无 `D+`。
12. **标准合规保育移交 `act_reserve_transfer`** 不是独立库存对象，已集中在 `research.json.sharedRules.standardReserveTransfer`（138 非 8 项目物种、20G/只、120 分、1WU、无检疫、无现金奖、并入 CP 池）；3 项 CP 认证对象在 `incidents.json.cpCertifications`，`research.json.sharedRules.cpCertificationsRef` 仅引用 ID 避免重复计数。
13. **并行文件**：`data/full/` 下不是本任务生成的临时文件（如 `_diag.txt`、`_draft.json`、`_extract_tmp.py`）未被本任务读取/修改/删除；本任务产出以第 1 节清单为准。

## 5. 校验脚本与实跑输出

校验命令（仓库根目录）：

```bash
python data/full/validate-world.py
```

脚本行为：解析 7 个 JSON；回读 `final/04、05、06、07、10` 抽取 ID 集合并与 JSON 逐表比对；断言计数/唯一 ID/资产映射 47 全覆盖/客群份额 100%；断言体验与商品价格字段、导览团冻结数值、票务与派对默认、事故 24+23 与 P0/P1 9+38、`disease_tag` 9、设备 13、rsv 4、认证 3、研究 5/项目 8/WG 12；断言 final 版本头与 06 无禁用旧标记。当前结果：**51 项 PASS / 0 FAIL，退出码 0**（完整输出见 `validation-output.txt`）。

```text
=== validate-world.py ===
PASS: final/04 head version LT2.4 · 2026-12-22
PASS: final/05 head version LT2.4 · 2026-12-22
PASS: final/06 head version LT2.4 · 2026-12-22
PASS: final/07 head version LT2.4 · 2026-12-22
PASS: buildings: 47 unique ids
PASS: buildings.json: 47 rows match final/04 order & ids
PASS: buildings.json: required fields present; 47 categories=['功能设施', '小型展示', '景观', '栖地', '栖地（半水生）', '栖地（寒带/极地）', '水族馆', '道路', '飞行鸟舍']
PASS: buildings.json: LT2.4 ticket/party/hygiene/science tokens present
PASS: building-asset-map.json: 47/47 coverage
PASS: building-asset-map assetSlug: 47 unique ids
PASS: building-asset-map.json: slug==building id, filename *.png
PASS: staff: 11 unique ids
PASS: specialties: 7 unique ids
PASS: staff.json: 11 staff match final/04 ids
PASS: staff.json: 7 specialties present
PASS: staff.json: wage/coverage/WU/absence/specialties fields present
PASS: guests: 6 unique ids
PASS: guests.json: 6 guests match final/04 ids
PASS: guests.json: sharePct sums to 100
PASS: guests.json: food/gift/party/tour rates in 0..1
PASS: inventoryItems: 21 unique ids
PASS: themeGoods: 11 unique ids
PASS: experiences: 11 unique ids
PASS: donations: 9 unique ids
PASS: items.json/inventoryItems: 21 ids match final/05
PASS: items.json/themeGoods: 11 ids match final/05
PASS: items.json/experiences: 11 ids match final/05
PASS: items.json/donations: 9 ids match final/05
PASS: items.json: inventory split 20 core + 1 rare finished product
PASS: items.json: experiences split 10 regular + 1 guided tour
PASS: items.json: guided tour frozen numbers verified (15G/2G/15人/2WU/90分/1团日)
PASS: items.json: 11 goods margin = sale - purchase
PASS: items.json: ticket_price default 20, entry_cap default 0(auto)
PASS: items.json: party M_ad excess half 6/7/9 & no-host 3/3/4
PASS: incidents: 47 unique ids
PASS: incidents.json: 47 incidents (24 main + 23 supplement) match final/06 ids
PASS: incidents.json: kind split 24+23
PASS: final/06: no →0日 / no D+
PASS: incidents.json: auto-pause split P0=9 major(III) / P1=38 prompt
PASS: incidents.json/equipment: 13 equipment ids match final/05
PASS: incidents.json/rsvModules: 4 rsv_* ids match final/05
PASS: incidents.json/cpCertifications: 3 cert ids match final/05
PASS: incidents.json: CP cert costs 10/12/15
PASS: researchLines: 5 unique ids
PASS: projects: 8 unique ids
PASS: weeklyGoals: 12 unique ids
PASS: research.json/researchLines: 5 lines match final/07
PASS: research.json/projects: 8 projects match final/07
PASS: research.json/projects: key numeric fields + detailsFrom21 present
PASS: research.json/weeklyGoals: 12 WG match final/10 §6.2
SUMMARY: checks=51 failures=0
RESULT: PASS
```

## 6. 复现方式

```bash
python data/full/build-world-data.py    # 从 docs/design/final 重新生成 7 个 JSON
python data/full/validate-world.py      # 51 项断言
```

生成脚本与校验脚本均为 Python 3 标准库、无第三方依赖、无联网；输入只读，输出只写 `data/full/`（与本任务相关的 7 个 JSON）。若 final 文档后续版本更新，请重新运行生成并重跑校验；`validation-output.txt` 可重定向刷新。
