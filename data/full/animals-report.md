# 146 种动物结构化数据提取报告

> 来源：`docs/design/final/03-animal-parameters.md`（LT2.4 · 2026-12-22，只读；未修改 `docs/design/final/`、`prototype/`、`assets/`、`opendesign*`）
> 产出目录：`data/full/`
> 生成日期：2026-12-23

## 1. 交付文件

| 文件 | 说明 | 大小 |
|---|---|---:|
| `data/full/animals.json` | 146 条动物数组（唯一 ID，按文档顺序 1–146） | 1,171,608 字节 |
| `data/full/animal-asset-map.json` | 146 个 `ani_*` → assetSlug / 建议 PNG 文件名 / 路径 / 当前是否存在 | 24,459 字节 |
| `data/full/animals-report.md` | 本报告 | — |
| `data/full/validate-animals.py` | 可重复执行校验脚本（count=146 + 必填/类型/素材映射/权威 ID） | — |

`animals.json` SHA-256：`b44b7cb439e8a0d54f7e34d7b69829639de30d763fd5eaf469740a182ce8711d`
`animal-asset-map.json` SHA-256：`a2b7afc4ce32b7081d5aca1c7c8ff1d854963006e2c655444cec04cd130d6672`

## 2. 数量与核对结论

| 项目 | 结果 |
|---|---|
| 总条目 | **146**（`animals.json` 数组长度 146） |
| 唯一 ID | **146/146 唯一**；全部以 `ani_` 开头 |
| 与 final/03 权威映射表交叉核对 | **PASS**（146 个 ID 集合与 `### 2. 146/146 唯一逐 ID 权威映射表` 完全一致） |
| 文档顺序 | `docOrder` = `authorityOrder` = 1..146，无缺号/重号 |
| 分区 | 陆生/半水生 65；飞鸟舍 16；淡水鱼群缸与大型淡水鱼 14；海水礁缸、专用缸与大型掠食/海兽缸 23；爬行与两栖类 15；昆虫、蛛形、软体与蝴蝶 13（65+81=146） |
| 必填字段缺失 | **0**（见 §4 与校验脚本输出；`notes`/`null` 仅用于原文未给或明确禁用项） |
| 生命周期表交叉核对 | 146/146 均在 `## 生命周期逐ID摘要` 中有模板/方式/难度修正；`breeding.template/mode/difficultyModifier` 以该表为准 |
| 经营数值 | 146/146 均有数值型 `introFee`、`dailyCost`、`attraction` |
| 事故 ID | 146/146 至少 1 个关联事故；总引用 528 次，去重 34 个 `inc_*` / `inc2_*` ID |

### 2.1 分区条目数

- `陆生/半水生65种`：65
- `1. 飞鸟舍16种（#1–16）`：16
- `2. 淡水鱼群缸与大型淡水鱼14种（#17–30）`：14
- `3. 海水礁缸、专用缸与大型掠食/海兽缸23种（#31–53）`：23
- `4. 爬行与两栖类15种（#54–68）`：15
- `5. 昆虫、蛛形、软体与蝴蝶13种（#69–81）`：13

### 2.2 字段分布与口径

- **引进/日费/吸引**：`introFee`、`dailyCost`、`attraction` 为数字。65 表按只计价；81 特化按原文单位（只/群/群落），群计价保留 `pricing.introGroupSize`（如孔雀鱼 8 尾/群、海马 6 只/群、切叶蚁群落不按工蚁数）。
- **栖息地**：65 表 `unit="格"`，`min/comfortable` 来自 `最小·舒适` 格数，`gridCount` 为舒适格数，`capacityByType` 按 S/M/L 等类型拆容量；81 特化 `min/comfortable/unit` 按原文（立方格/吨/位/群位），有明确 `N格` 时记入 `gridCount`；原始文本完整保留在 `habitat.raw` / `spaceRequirementRaw`。
- **容量**：80 条有明确 `容量Raw` + 解析 `capacityMin/Max`；**66 条特化原文未单列栖地容量上限**，对应 `capacityRaw=null` 且写入 `capacityNote`（不从群体上限发明容量）。
- **群体**：146/146 有 `min/max`；`suggested` 仅在原文明确写“建议…”时填写（5 条：ani_cheetah, ani_av_eagleowl, ani_aq_arowana, ani_aq_gar, ani_aq_chinese_sturgeon）；未写建议的为 `null`，不推断。
- **混养白名单**：`mixWhitelist` 为 `ani_*` ID 数组，共 72 条边、38 个物种有白名单；兼容/不兼容中文约束与原文保留在 `mixWhitelistRaw` / `mixRestrictionsRaw`。
- **福利需求**：`welfareNeeds.raw` 为原文；`summary` 为去除生命周期套话后的原文摘要；同时提取 `thresholds`（WQ/SAL/AIR/W；81 条特化有阈值，共 116 个）、`securityNeed`、`dangerLevel`、`susceptibilityMultiplier`、`welfarePenalties`、`flags`、`itemIds`、`equipmentIds`、`buildingIds`。
- **繁育**：`breeding.template`（S/M/L/群落更新）、`mode`（胎生/卵生/不个体配对）、`difficultyModifier`（数字，0/-0.1/-0.15）、`plan`、`lifecyclePoints`、`raw`、`tableRaw`。
- **出售/移交**：`sellType` 分布为 fixed 65 / rate 76 / none 5。65 表为固定 `sellPrice`；81 特化原文按出售系数（%）→ `sellRate` 数字、`sellPrice=null`（`sellPriceNote` 说明，不伪造固定价）；5 条不可出售 `sellPrice=sellRate=null`、`sellAllowed=false`。移交 9 条禁用（`transferAllowed=false`，其中 8 条 `transferCP=null`，非洲大蜗牛按原文保留 `transferCP=0`）；其余 137 条有数字 CP 值。
- **解锁**：`unlock` 保留 `raw`，解析 `initial/tier/rank/reputation/cp/day/buildings/items/habitatRequirementRaw`；65 表的 T1–T4 与 81 的 R3/R4/R5 均已保留在 `raw` 与对应结构字段。
- **科普/研究线**：`education` 取自 final/03 末尾 146/146 权威映射表：`RS-GRASS` 76 / `RS-WET` 49 / `RS-ALPINE` 21；`engineShy=1` 39；研究线 `care` 87 / `enrich` 32 / `education` 19 / `disease` 8；解锁路径 138 条 `reserve_transfer` + 8 条保护项目（`proj_panda_bamboo`, `proj_steppe_horse`, `proj_alligator_wetland`, `proj_ibis_wetland`, `proj_sea_turtle`, `proj_horseshoe_bay`, `proj_sturgeon_river`, `proj_monarch_meadow`）。与文档校验数字一致。
- **原文保留**：每条包含 `raw.source/sourceLine`；65 表保留 `raw.tableRow` 14 列与整行 Markdown；81 特化保留 `raw.heading` 与 `raw.bullets`（原始键值列表，含重复键如 ibis 的两段环境/生命周期）。

## 3. 字段清单（开发读取顺序）

顶层主要字段：`id, nameZh, nameEn, latinName, aliasZh, taxon, section, category, docOrder, authorityOrder, assetSlug, assetFile, introFee, dailyCost, attraction, pricing, habitat, group, mixWhitelist, mixWhitelistRaw, mixRestrictionsRaw, welfareNeeds, breeding, sellPrice, sellRate, sellAllowed, sellType, sellPriceNote, sellRaw, transferCP, transferUnit, transferAllowed, transferRuleRaw, transferNote, incidentIds, diseaseRaw, unlock, positioning, prosCons, education, raw, notes`。

- `habitat`：`raw, primaryType, types, secondaryTags, spaceRaw, min, comfortable, unit, gridRaw, gridCount, capacityRaw, capacityMin, capacityMax, capacityByType, features, spaceRequirementRaw, capacityNote`
- `group`：`raw, min, max, unit, suggested, suggestedMin, suggestedMax, suggestedRaw, animalsPerGroupMin, animalsPerGroupMax, notes, rawGroup, mixRaw`
- `welfareNeeds`：`raw, summary, clauses, thresholds, securityNeed, dangerLevel, susceptibilityMultiplier, welfarePenalties, flags, itemIds, equipmentIds, buildingIds`
- `breeding`：`template, mode, difficultyModifier, plan, raw, tableRaw, lifecyclePoints, notes`
- `unlock`：`raw, initial, tier, rank, reputation, cp, day, buildings, items, habitatRequirementRaw, summary`
- `education`：`rsvZone, engineShy, unlockPath, researchLine`

## 4. 素材覆盖数

- **任务开始时基线**：首次读取 `assets/pixel/` 时共 71 个 PNG，其中动物 PNG **19** 个：`alpaca, budgerigar, capybara, chameleon, chinese_sturgeon, flamingo, giraffe, guppy_group, ibis, jellyfish, lion, monarch, otter, penguin, red_panda, reefshark, seaturtle, stick_insect_group, zebra`。
- **撰写报告时现状**：`assets/pixel/` 已有 **146 个动物 PNG**（另有建筑/图标 PNG）；其中 127 个动物 PNG 的修改时间为 2026-12-23 10:07，系并行资源任务写入，本 worker 未写入 `assets/`。`animal-asset-map.json` 的 146 个 `assetSlug`/文件名与当前 146 个动物 PNG **146/146 完全对应**；脚本按当前磁盘状态计算 `exists=true` 146 条。
- **说明**：若验收口径是“本任务开始时已有素材”，覆盖为 19/146；若按当前 `assets/pixel/` 实际文件，覆盖为 146/146。地图同时给出每个物种的建议文件名，未匹配时可据此生成缺失资源。

## 5. 无法确认 / 冲突项（均保留原文，不发明数值）

1. **中文名别名**：`ani_aq_guppy` 在权威映射与标题为“孔雀鱼”，规格/美术常用“孔雀鱼群”；`nameZh` 保持“孔雀鱼”，`aliasZh` 补“孔雀鱼群”，`assetSlug=guppy_group`。其余别名：`ani_aq_cichlid`=非洲慈鲷代表；`ani_aq_corydoras`=杂色鼠鱼；`ani_aq_reefshark`=乌翅真鲨；`ani_aq_nurseshark`=护士鲨；`ani_ex_morpho`=门氏闪蝶。
2. **非洲大蜗牛移交冲突**：`ani_giant_african_snail` 原文“普通移交 CP 值 0（外来入侵种，不参与放归/项目移交，仅出售/展示）”；本数据记 `transferCP=0` 且 `transferAllowed=false`，`transferNote`/`notes` 已注明，避免把 0 CP 误读为可刷普通移交。
3. **特化出售为比例价**：76 条特化只给出售系数（%），无固定售价，故 `sellPrice=null`、`sellRate` 为百分比、`sellPriceNote` 说明；65 条陆生/半水生表为固定 `sellPrice`。不可出售 5 条：`ani_aq_seaturtle`, `ani_manatee`, `ani_dugong`, `ani_giant_salamander`, `ani_ex_antcolony`。
4. **普通移交禁用 9 条**：`ani_giant_panda`, `ani_przewalski_horse`, `ani_chinese_alligator`, `ani_av_ibis`, `ani_aq_seaturtle`, `ani_horseshoe_crab`, `ani_aq_chinese_sturgeon`, `ani_giant_african_snail`, `ani_ex_monarch`。其中 3 条 65 表（大熊猫/普氏野马/扬子鳄）明确“仅可走项目 + 禁止普通移交/双领”，但保留原文 `出售价`；`transferAllowed=false`。
5. **66 条特化未单列栖地容量**：原文只有群体/水体/空间/建筑约束（如 `1–5 群（8–40 尾）`、`最小/舒适 1/2 吨/群`），无独立“容≤N”上限；`capacityRaw/capacityMin/capacityMax=null` 并写 `capacityNote`，不把群体上限臆造为栖地容量。清单：`ani_macaw`, `ani_av_budgerigar`, `ani_av_cockatiel`, `ani_av_gouldian`, `ani_av_lorikeet`, `ani_av_hornbill`, `ani_av_toucan`, `ani_av_peafowl`, `ani_av_eagleowl`, `ani_av_vulture`, `ani_av_kingfisher`, `ani_av_heron`, `ani_av_stork`, `ani_av_crane`, `ani_av_falcon`, `ani_aq_koi`, `ani_aq_goldfish`, `ani_aq_guppy`, `ani_aq_neon`, `ani_aq_angelfish`, `ani_aq_discus`, `ani_aq_cichlid`, `ani_aq_corydoras`, `ani_aq_arowana`, `ani_aq_piranha`, `ani_aq_sturgeon`, `ani_aq_gar`, `ani_aq_paddlefish`, `ani_aq_silverdollar`, `ani_aq_clownfish`, `ani_aq_regalblue`, `ani_aq_yellowtang`, `ani_aq_emperor`, `ani_aq_lionfish`, `ani_aq_seahorse`, `ani_aq_seadragon`, `ani_aq_jellyfish`, `ani_aq_octopus`, `ani_aq_cuttlefish`, `ani_aq_moray`, `ani_aq_reefshark`, `ani_aq_lemonshark`, `ani_aq_nurseshark`, `ani_aq_manta`, `ani_aq_cownose`, `ani_aq_bluespotted`, `ani_aq_seaturtle`, `ani_aq_humphead`, `ani_manatee`, `ani_dugong`, `ani_horseshoe_crab`, `ani_ex_ballpython`, `ani_ex_poisondart`, `ani_ex_redtreefrog`, `ani_ex_firebellied`, `ani_ex_stick`, `ani_ex_leaf`, `ani_ex_mantis`, `ani_ex_hissing`, `ani_ex_tarantula`, `ani_ex_scorpion`, `ani_goliath_birdeater`, `ani_giant_african_snail`, `ani_ex_monarch`, `ani_ex_morpho`, `ani_ex_owlbutterfly`。
6. **容量多级/范围解析**：`ani_av_ibis` 原文 `Lv1 容≤6…Lv2 容8`，`capacityRaw="容≤6；容8"`、`capacityMin=6`、`capacityMax=8`；`ani_ex_bearded`/`ani_ex_waterdragon`/`ani_ex_axolotl` 等“可容 1–3 只”解析为 min/max，多级容量的原始子句完整保留在 `habitat.raw`。
7. **65 表无拉丁学名**：`陆生/半水生65种`表只给中/英文名，故 65 条 `latinName=null`；81 条特化的拉丁名从标题括号内 `*...*` 提取。`nameEn` 全部非空、无重复。
8. **65 表栖地类型**：`habitat.primaryType=null`，类型保留在 `types`（如 `["S","M","L"]`）；`unit="格"`、`gridCount=comfortable` 格数；特化的 `primaryType` 为 `av-* / aq-* / ex-*` 标签。
9. **建议群体数**：仅原文明确写“建议”的 5 条有值（`ani_cheetah`=2, `ani_av_eagleowl`=成对, `ani_aq_arowana`=单养, `ani_aq_gar`=单养, `ani_aq_chinese_sturgeon`=1–2），其余 `suggested=null`，未根据上下限推断。
10. **不适用事故排除**：`ani_aq_discus`（`inc_aq_salinity` 不适用）、`ani_aq_reefshark`（`inc_aq_sting` 不适用此缸）、`ani_aq_chinese_sturgeon`（`inc_aq_salinity` 不适用淡水）原文标注不适用的事故 ID 未列入 `incidentIds`；`notes` 说明，原文仍在 `raw.bullets`。
11. **牛羚/白鹮重复项目**：`ani_av_ibis` 有两个“环境与生命周期”项目（第一段为环境阈值，第二段为生命周期），二者均保留在 `raw.bullets`，结构字段按内容合并提取。
12. **事故原文合并键**：81 特化中若干鱼/爬行类的“疾病事故/出售与普通移交/解锁”在同一项目；`diseaseRaw`/`sellRaw`/`unlock.raw` 分别保留原文相关文本与顶层分号段落，`raw.bullets` 保留完整原句。

## 6. 校验方法

```bash
python data/full/validate-animals.py
```

校验脚本检查：数组 count=146；ID 唯一且与 `final/03` 末尾权威表 ID 集合一致；`docOrder/authorityOrder=1..146`；全部必填字段存在；数值/布尔/数组类型；`habitat` 与 `group` 范围合法性；出售/移交条件一致性；`capacityRaw=null` 必须有 `capacityNote`；混养 ID 合法且非自身；事故 ID 前缀；`unlock` 结构；`education` 字段；`animal-asset-map.json` 146 条、slug/file/path/exists 与当前 `assets/pixel` 一致。

当前校验输出：

```text
=== validate-animals.py ===
animals.json entries: 146 (unique IDs: 146)
docOrder: 1..146; exact ID set vs final/03 authority: PASS
sections: 65 terrestrial + 81 specialized -> {'陆生/半水生65种': 65, '1. 飞鸟舍16种（#1–16）': 16, '2. 淡水鱼群缸与大型淡水鱼14种（#17–30）': 14, '3. 海水礁缸、专用缸与大型掠食/海兽缸23种（#31–53）': 23, '4. 爬行与两栖类15种（#54–68）': 15, '5. 昆虫、蛛形、软体与蝴蝶13种（#69–81）': 13}
taxa: {'陆生/半水生': 65, '特化': 81}
sellType: {'fixed': 65, 'rate': 76, 'none': 5}; sellAllowed=false: 5; transferAllowed=false: 9
habitat capacityRaw null (with capacityNote): 66
mixWhitelist edges: 72; incident references: 528
asset map entries: 146; slug set unique: 146; current assets/pixel coverage: 146/146
animals-report.md exists: True
PASS: count=146, unique IDs, required fields, types, conditional sell/transfer, capacity notes, asset map, education mapping all valid.
```
