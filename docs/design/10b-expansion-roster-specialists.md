# 10b · V2 扩充物种总名单（第二策划负责 81 种）与现行落地对照

> 本文件是第二策划（特化展示类）在 V2 中**唯一拥有的总名单/接口文件**。范围：**16 飞行鸟类 + 37 纯水生 + 28 小型展示 = 81 个唯一物种**；与主笔负责的 65 个陆生/半水生（含企鹅、火烈鸟等地面/半水生鸟）合计为**本项目设计规模 146 种（≥140 基线）**。
>
> **来源声明**：146 种（主笔 65 + 本块 81）是本项目 V2 的设计基线（≥140 目标），**不是**《动物园之星 2》（Planet Zoo 2）官方收录数量，也不代表任何官方名单。本文 81 种均为**项目自选**的常见展示物种/收藏向物种，**不代表官方 Zoopedia 收录**；参考过公开第三方攻略的“四展示类别/鱼类双标签需去重”思路（如 afktimes、gamefieldguide 的第三方汇总，未作为官方事实采信），但**物种清单、数值、文本均为本项目原创策划初值**，不照搬任何原作素材/文本/数值，不是动物科学饲养指南。
>
> 旧 V1 的 12 种中：`ani_macaw`（金刚鹦鹉）归第二策划飞行类并**保留旧 ID**（本文件映射为“蓝黄金刚鹦鹉”）；其余 11 种（羊驼、环尾狐猴、小熊猫、水豚、火烈鸟、亚洲象、长颈鹿、企鹅、孟加拉虎、象龟、考拉）归主笔 65 种，本文件不重复收录。**本文件 81 种不与旧 11 种重复**；海龟 ≠ 陆龟（旧 `ani_tortoise` 象龟），印度星龟为独立展示种。

---

## 1. 81 种唯一物种总名单（一物种一主展示类；多栖地标签只作适配，不重复计数）

**两列分开**：`来源证据` 全部为 **C 本项目自选**（参考展示形态方向，不声称 PZ2 官方收录，未核实官方名单）；`经营层级` `P1`=常见基础/易回本、`P2`=常见但需专门条件/专门缸体、`P3`=特色/收藏/保育向（较高门槛）。经营层级不是保护等级、不是来源证据。**现实保护等级**不在本名单填写；由主笔在 `12-rare-conservation.md` 按物种学名、IUCN 最新评估与核对日期填写（未核对不得引用等级）。
**ID 规则**：飞行类除旧 `ani_macaw` 外为 `ani_av_*`（朱鹮=`ani_av_ibis`，替代红隼后不另设红隼）；纯水生主要为 `ani_aq_*`（中华鲟=`ani_aq_chinese_sturgeon`，与 `ani_aq_sturgeon` 西伯利亚鲟不同物种），承接的 `ani_manatee`、`ani_dugong`、`ani_horseshoe_crab` 沿用原 ID；小型展示主要为 `ani_ex_*`（承接 `ani_giant_salamander`、`ani_goliath_beetle`、`ani_goliath_birdeater`、`ani_giant_african_snail` 沿用原 ID）。全部 81 个 ID 唯一，不与他类冲突。

### 1.1 飞行鸟类（16 种；真鸟，无蝴蝶跨类）

| # | 稳定ID | 中文物种名 | 英文名 | 学名 | 动物分类 | 主展示类 | 多栖地标签 | 来源证据 | 经营层级 | 旧ID/主笔60映射 |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `ani_macaw` | 蓝黄金刚鹦鹉（原“金刚鹦鹉”） | Blue-and-yellow Macaw | Ara ararauna | 鸟纲·鹦形目 | 飞行鸟舍·大型 | av-l / av-w | C 本项目自选 | P1 | V1 `ani_macaw` 保留 |
| 2 | `ani_av_budgerigar` | 虎皮鹦鹉 | Budgerigar | Melopsittacus undulatus | 鸟纲·鹦形目 | 步入式鸟园 | av-w / av-l | C 本项目自选 | P1 | 新增 |
| 3 | `ani_av_cockatiel` | 玄凤鹦鹉 | Cockatiel | Nymphicus hollandicus | 鸟纲·鹦形目 | 步入式鸟园 | av-w | C 本项目自选 | P1 | 新增 |
| 4 | `ani_av_gouldian` | 七彩文鸟（胡锦鸟） | Gouldian Finch | Chloebia gouldiae | 鸟纲·雀形目 | 步入式鸟园 | av-w / av-l（小群） | C 本项目自选 | P2 | 新增 |
| 5 | `ani_av_lorikeet` | 彩虹吸蜜鹦鹉 | Rainbow Lorikeet | Trichoglossus moluccanus | 鸟纲·鹦形目 | 步入式鸟园 | av-w | C 本项目自选 | P1 | 新增 |
| 6 | `ani_av_hornbill` | 双角犀鸟 | Great Hornbill | Buceros bicornis | 鸟纲·犀鸟目 | 飞行鸟舍·大型 | av-l | C 本项目自选 | P3 | 新增 |
| 7 | `ani_av_toucan` | 托哥巨嘴鸟 | Toco Toucan | Ramphastos toco | 鸟纲·䴕形目 | 飞行鸟舍·大型 | av-l | C 本项目自选 | P2 | 新增 |
| 8 | `ani_av_peafowl` | 蓝孔雀 | Indian Peafowl | Pavo cristatus | 鸟纲·鸡形目 | 飞行鸟舍·大型 | av-l / av-w | C 本项目自选 | P1 | 新增 |
| 9 | `ani_av_eagleowl` | 雕鸮 | Eurasian Eagle-Owl | Bubo bubo | 鸟纲·鸮形目 | 夜行鸟舍 | av-noc / av-l | C 本项目自选 | P2 | 新增 |
| 10 | `ani_av_vulture` | 白背兀鹫 | White-backed Vulture | Gyps africanus | 鸟纲·鹰形目 | 飞行鸟舍·大型 | av-l | C 本项目自选 | P3 | 新增 |
| 11 | `ani_av_ibis` | 朱鹮 | Crested Ibis | Nipponia nippon | 鸟纲·鹈形目 | 湿地鸟舍 | av-wet / av-l | C 本项目自选 | P3 | 新增（替代红隼；现行稳定 ID `ani_av_ibis`；12仅作配套对照） |
| 12 | `ani_av_kingfisher` | 普通翠鸟 | Common Kingfisher | Alcedo atthis | 鸟纲·佛法僧目 | 湿地鸟舍 | av-wet / av-w | C 本项目自选 | P2 | 新增 |
| 13 | `ani_av_heron` | 苍鹭 | Grey Heron | Ardea cinerea | 鸟纲·鹈形目 | 湿地鸟舍 | av-wet / av-l | C 本项目自选 | P1 | 新增 |
| 14 | `ani_av_stork` | 白鹳 | White Stork | Ciconia ciconia | 鸟纲·鹳形目 | 湿地鸟舍 | av-wet / av-l | C 本项目自选 | P2 | 新增 |
| 15 | `ani_av_crane` | 丹顶鹤 | Red-crowned Crane | Grus japonensis | 鸟纲·鹤形目 | 湿地鸟舍 | av-wet / av-l | C 本项目自选 | P3 | 新增 |
| 16 | `ani_av_falcon` | 游隼 | Peregrine Falcon | Falco peregrinus | 鸟纲·隼形目 | 飞行鸟舍·大型 | av-l | C 本项目自选 | P3 | 新增 |  |

> 飞行 16 种 = 旧 `ani_macaw` + 新 15（含 `ani_av_ibis` 朱鹮，替代原红隼；不另设红隼）。主展示类：大型飞鸟舍 6（macaw/hornbill/toucan/peafowl/vulture/falcon）、步入式 4（budgerigar/cockatiel/gouldian/lorikeet）、湿地 5（kingfisher/heron/stork/crane/ani_av_ibis 朱鹮）、夜行 1（eagleowl）= 16。**不含企鹅、火烈鸟等地面/半水生鸟（归主笔60）**；全部真鸟，蝴蝶/飞蛾归小型展示。珍稀朱鹮唯一 ID=`ani_av_ibis`（现行稳定 ID，不另建重复 ID）。

### 1.2 纯水生（37 种：淡水 15 + 海水/河口 22；含鲨/鳐/海龟/海牛/儒艮/鲎/中华鲟）

| # | 稳定ID | 中文物种名 | 英文名 | 学名 | 动物分类 | 主展示类 | 多栖地标签 | 来源证据 | 经营层级 | 旧ID/主笔60映射 |
|---|---|---|---|---|---|---|---|---|---|---|
| 17 | `ani_aq_koi` | 锦鲤 | Koi | Cyprinus rubrofuscus | 硬骨鱼纲·鲤形目 | 淡水鱼群缸（大型） | aq-fw-l / aq-fw-s | C 本项目自选 | P1 | 新增 |
| 18 | `ani_aq_goldfish` | 金鱼 | Goldfish | Carassius auratus | 硬骨鱼纲·鲤形目 | 淡水鱼群缸 | aq-fw-s | C 本项目自选 | P1 | 新增 |
| 19 | `ani_aq_guppy` | 孔雀鱼 | Guppy | Poecilia reticulata | 硬骨鱼纲·鳉形目 | 淡水鱼群缸 | aq-fw-s | C 本项目自选 | P1 | 新增 |
| 20 | `ani_aq_neon` | 霓虹脂鲤 | Neon Tetra | Paracheirodon innesi | 硬骨鱼纲·脂鲤目 | 淡水鱼群缸 | aq-fw-s | C 本项目自选 | P1 | 新增 |
| 21 | `ani_aq_angelfish` | 神仙鱼 | Angelfish | Pterophyllum scalare | 硬骨鱼纲·慈鲷目 | 淡水鱼群缸 | aq-fw-s / aq-fw-l | C 本项目自选 | P1 | 新增 |
| 22 | `ani_aq_discus` | 七彩神仙鱼 | Discus | Symphysodon aequifasciatus | 硬骨鱼纲·慈鲷目 | 淡水鱼群缸（专用） | aq-fw-s | C 本项目自选 | P2 | 新增 |
| 23 | `ani_aq_cichlid` | 黄唇电光慈鲷（非洲慈鲷代表） | Electric Yellow Cichlid | Labidochromis caeruleus | 硬骨鱼纲·慈鲷目 | 淡水鱼群缸 | aq-fw-s | C 本项目自选 | P1 | 新增 |
| 24 | `ani_aq_corydoras` | 胡椒鼠鱼（杂色鼠鱼） | Peppered Corydoras | Corydoras paleatus | 硬骨鱼纲·鲶形目 | 淡水鱼群缸（底栖） | aq-fw-s | C 本项目自选 | P1 | 新增 |
| 25 | `ani_aq_arowana` | 亚洲龙鱼 | Asian Arowana | Scleropages formosus | 硬骨鱼纲·骨舌鱼目 | 淡水大型缸 | aq-fw-l | C 本项目自选 | P3 | 新增 |
| 26 | `ani_aq_piranha` | 红腹锯脂鲤 | Red-bellied Piranha | Pygocentrus nattereri | 硬骨鱼纲·脂鲤目 | 淡水鱼群缸（掠食） | aq-fw-s / aq-fw-l | C 本项目自选 | P2 | 新增 |
| 27 | `ani_aq_sturgeon` | 西伯利亚鲟 | Siberian Sturgeon | Acipenser baerii | 硬骨鱼纲·鲟形目 | 淡水大型缸 | aq-fw-l | C 本项目自选 | P3 | 新增 |
| 28 | `ani_aq_gar` | 鳄雀鳝 | Alligator Gar | Atractosteus spatula | 硬骨鱼纲·雀鳝目 | 淡水大型缸 | aq-fw-l / aq-pred | C 本项目自选 | P2 | 新增 |
| 29 | `ani_aq_paddlefish` | 匙吻鲟 | American Paddlefish | Polyodon spathula | 硬骨鱼纲·鲟形目 | 淡水大型缸 | aq-fw-l | C 本项目自选 | P3 | 新增 |
| 30 | `ani_aq_silverdollar` | 红钩银板鱼 | Redhook Silver Dollar | Myloplus rubripinnis | 硬骨鱼纲·脂鲤目 | 淡水鱼群缸 | aq-fw-s / aq-fw-l | C 本项目自选 | P1 | 新增 |
| 31 | `ani_aq_clownfish` | 眼斑小丑鱼 | Ocellaris Clownfish | Amphiprion ocellaris | 硬骨鱼纲·鲈形目 | 海水礁缸 | aq-reef | C 本项目自选 | P1 | 新增 |
| 32 | `ani_aq_regalblue` | 蓝倒吊 | Regal Blue Tang | Paracanthurus hepatus | 硬骨鱼纲·刺尾鱼目 | 海水礁缸 | aq-reef | C 本项目自选 | P1 | 新增 |
| 33 | `ani_aq_yellowtang` | 黄金吊 | Yellow Tang | Zebrasoma flavescens | 硬骨鱼纲·刺尾鱼目 | 海水礁缸 | aq-reef | C 本项目自选 | P1 | 新增 |
| 34 | `ani_aq_emperor` | 皇后神仙鱼 | Emperor Angelfish | Pomacanthus imperator | 硬骨鱼纲·鲈形目 | 海水礁缸 | aq-reef | C 本项目自选 | P2 | 新增 |
| 35 | `ani_aq_lionfish` | 狮子鱼 | Red Lionfish | Pterois volitans | 硬骨鱼纲·鲉形目 | 海水礁缸（掠食） | aq-reef / aq-pred | C 本项目自选 | P2 | 新增 |
| 36 | `ani_aq_seahorse` | 膨腹海马 | Big-belly Seahorse | Hippocampus abdominalis | 硬骨鱼纲·海龙目 | 海马专用缸 | aq-spec | C 本项目自选 | P2 | 新增 |
| 37 | `ani_aq_seadragon` | 叶海龙 | Leafy Seadragon | Phycodurus eques | 硬骨鱼纲·海龙目 | 海马/海龙专用缸 | aq-spec | C 本项目自选 | P3 | 新增 |
| 38 | `ani_aq_jellyfish` | 海月水母 | Moon Jellyfish | Aurelia aurita | 刺胞动物纲·旗口水母目 | 水母浮游缸 | aq-jelly | C 本项目自选 | P1 | 新增 |
| 39 | `ani_aq_octopus` | 普通章鱼 | Common Octopus | Octopus vulgaris | 头足纲·八腕目 | 头足类专用缸 | aq-spec / aq-pred | C 本项目自选 | P3 | 新增 |
| 40 | `ani_aq_cuttlefish` | 普通乌贼 | Common Cuttlefish | Sepia officinalis | 头足纲·乌贼目 | 头足类专用缸 | aq-spec | C 本项目自选 | P2 | 新增 |
| 41 | `ani_aq_moray` | 绿裸胸鳝 | Green Moray | Gymnothorax funebris | 硬骨鱼纲·鳗鲡目 | 海水掠食大缸 | aq-pred | C 本项目自选 | P2 | 新增 |
| 42 | `ani_aq_reefshark` | 黑鳍礁鲨（乌翅真鲨） | Blacktip Reef Shark | Carcharhinus melanopterus | 软骨鱼纲·真鲨目 | 海水掠食大缸 | aq-pred | C 本项目自选 | P2 | 新增 |
| 43 | `ani_aq_lemonshark` | 柠檬鲨 | Lemon Shark | Negaprion brevirostris | 软骨鱼纲·真鲨目 | 海水掠食大缸 | aq-pred | C 本项目自选 | P3 | 新增 |
| 44 | `ani_aq_nurseshark` | 铰口鲨（护士鲨） | Nurse Shark | Ginglymostoma cirratum | 软骨鱼纲·须鲨目 | 海水掠食大缸 | aq-pred | C 本项目自选 | P2 | 新增 |
| 45 | `ani_aq_manta` | 双吻前口蝠鲼 | Giant Oceanic Manta Ray | Mobula birostris | 软骨鱼纲·鲼形目 | 海水掠食大缸（超大型） | aq-pred | C 本项目自选 | P3 | 新增 |
| 46 | `ani_aq_cownose` | 牛鼻鲼 | Cownose Ray | Rhinoptera bonasus | 软骨鱼纲·鲼形目 | 海水掠食大缸 | aq-pred | C 本项目自选 | P2 | 新增 |
| 47 | `ani_aq_bluespotted` | 蓝斑条尾魟 | Bluespotted Ribbontail Ray | Taeniura lymma | 软骨鱼纲·鲼形目 | 海水礁缸（底栖） | aq-reef / aq-pred | C 本项目自选 | P2 | 新增 |
| 48 | `ani_aq_seaturtle` | 绿海龟 | Green Sea Turtle | Chelonia mydas | 爬行纲·龟鳖目 | 海水海龟康复池 | aq-turtle / aq-pred | C 本项目自选 | P3 | 新增（非旧象龟） |
| 49 | `ani_aq_humphead` | 波纹唇鱼 | Humphead Wrasse | Cheilinus undulatus | 硬骨鱼纲·鲈形目 | 海水掠食大缸 | aq-pred / aq-reef | C 本项目自选 | P3 | 新增 |
| 50 | `ani_manatee` | 西印度海牛 | West Indian Manatee | Trichechus manatus | 哺乳纲·海牛目 | 纯水生·大型海兽池（温海水草） | aq-mammal | C 本项目自选 | P3 | 原主笔60移入，沿用ID |
| 51 | `ani_dugong` | 儒艮 | Dugong | Dugong dugon | 哺乳纲·海牛目 | 纯水生·大型海兽池（海草） | aq-mammal | C 本项目自选 | P3 | 原主笔60移入，沿用ID |
| 52 | `ani_horseshoe_crab` | 中国鲎 | Chinese Horseshoe Crab | Tachypleus tridentatus | 肢口纲·剑尾目 | 浅海鲎/触摸缸 | aq-touch / aq-benthic | C 本项目自选 | P3 | 原主笔60移入，沿用ID |  |
| 53 | `ani_aq_chinese_sturgeon` | 中华鲟 | Chinese Sturgeon | Acipenser sinensis | 硬骨鱼纲·鲟形目 | 淡水大型缸（珍稀） | aq-fw-l | C 本项目自选 | P3 | 现行稳定 ID `ani_aq_chinese_sturgeon`（12仅作配套对照） |  |

> 纯水生 37 种 = 淡水 15（含 `ani_aq_chinese_sturgeon` 中华鲟，与 `ani_aq_sturgeon` 西伯利亚鲟是两个不同物种，均保留）+ 海水/河口 22。含 3 鲨（reefshark=黑鳍礁鲨 *Carcharhinus melanopterus*、lemonshark、nurseshark）、3 鳐/鲼、1 海龟、1 海牛、1 儒艮、1 鲎、2 海马/海龙、1 水母、2 头足、1 海鳝、5 礁鱼、1 大型礁鱼；**不重复收企鹅/火烈鸟/象龟**。中华鲟唯一 ID=`ani_aq_chinese_sturgeon`（现行稳定 ID）。

### 1.3 小型展示（28 种：爬行 9 + 两栖 6 + 昆虫 6 + 蛛形 3 + 软体 1 + 蝴蝶 3）

| # | 稳定ID | 中文物种名 | 英文名 | 学名 | 动物分类 | 主展示类 | 多栖地标签 | 来源证据 | 经营层级 | 旧ID/主笔60映射 |
|---|---|---|---|---|---|---|---|---|---|---|
| 54 | `ani_ex_leogecko` | 豹纹守宫 | Leopard Gecko | Eublepharis macularius | 爬行纲·有鳞目 | 爬行·旱生展箱 | ex-dry | C 本项目自选 | P1 | 新增 |
| 55 | `ani_ex_daygecko` | 马达加斯加日行守宫 | Madagascar Giant Day Gecko | Phelsuma grandis | 爬行纲·有鳞目 | 爬行·雨林展箱 | ex-rain | C 本项目自选 | P2 | 新增 |
| 56 | `ani_ex_crestedgecko` | 睫角守宫 | Crested Gecko | Correlophus ciliatus | 爬行纲·有鳞目 | 爬行·雨林展箱 | ex-rain | C 本项目自选 | P1 | 新增 |
| 57 | `ani_ex_bearded` | 鬃狮蜥 | Bearded Dragon | Pogona vitticeps | 爬行纲·有鳞目 | 爬行·旱生展箱 | ex-dry | C 本项目自选 | P1 | 新增 |
| 58 | `ani_ex_chameleon` | 高冠变色龙 | Veiled Chameleon | Chamaeleo calyptratus | 爬行纲·有鳞目 | 爬行·雨林展箱 | ex-rain | C 本项目自选 | P2 | 新增 |
| 59 | `ani_ex_ballpython` | 球蟒 | Ball Python | Python regius | 爬行纲·有鳞目 | 爬行·旱生展箱（可湿润期） | ex-dry / ex-rain | C 本项目自选 | P1 | 新增 |
| 60 | `ani_ex_waterdragon` | 澳洲水龙 | Australian Water Dragon | Intellagama lesueurii | 爬行纲·有鳞目 | 爬行·水栖展箱 | ex-aq / ex-rain | C 本项目自选 | P2 | 新增 |
| 61 | `ani_ex_skink` | 蓝舌石龙子 | Blue-tongued Skink | Tiliqua scincoides | 爬行纲·有鳞目 | 爬行·旱生展箱 | ex-dry | C 本项目自选 | P1 | 新增 |
| 62 | `ani_ex_startortoise` | 印度星龟 | Indian Star Tortoise | Geochelone elegans | 爬行纲·龟鳖目 | 爬行·旱生展箱 | ex-dry | C 本项目自选 | P2 | 新增（非旧象龟） |
| 63 | `ani_ex_axolotl` | 美西螈 | Axolotl | Ambystoma mexicanum | 两栖纲·有尾目 | 两栖·水栖展箱 | ex-aq | C 本项目自选 | P1 | 新增 |
| 64 | `ani_ex_poisondart` | 钴蓝箭毒蛙 | Blue Poison Dart Frog | Dendrobates tinctorius | 两栖纲·无尾目 | 两栖·水陆缸 | ex-rain / ex-aq | C 本项目自选 | P2 | 新增 |
| 65 | `ani_ex_redtreefrog` | 红眼树蛙 | Red-eyed Tree Frog | Agalychnis callidryas | 两栖纲·无尾目 | 两栖·水陆缸 | ex-rain | C 本项目自选 | P1 | 新增 |
| 66 | `ani_ex_firebellied` | 东方铃蟾 | Fire-bellied Toad | Bombina orientalis | 两栖纲·无尾目 | 两栖·水陆缸 | ex-rain / ex-aq | C 本项目自选 | P1 | 新增 |
| 67 | `ani_giant_salamander` | 日本大鲵 | Japanese Giant Salamander | Andrias japonicus | 两栖纲·有尾目 | 两栖·水栖展箱（大型水缸） | ex-aq | C 本项目自选 | P3 | 原主笔60移入，沿用ID |
| 68 | `ani_ex_hellbender` | 美洲大鲵（隐鳃鲵） | Hellbender | Cryptobranchus alleganiensis | 两栖纲·有尾目 | 两栖·水栖展箱 | ex-aq | C 本项目自选 | P3 | 新增；主笔原 `ani_hellbender` 同物种去重 |
| 69 | `ani_ex_stick` | 巨棘竹节虫 | Giant Spiny Stick Insect | Extatosoma tiaratum | 昆虫纲·䗛目 | 昆虫展箱 | ex-ins | C 本项目自选 | P1 | 新增 |
| 70 | `ani_ex_leaf` | 菲律宾叶䗛 | Philippine Leaf Insect | Phyllium philippinicum | 昆虫纲·䗛目 | 昆虫展箱 | ex-ins | C 本项目自选 | P2 | 新增 |
| 71 | `ani_goliath_beetle` | 歌利亚大甲虫 | Goliath Beetle | Goliathus goliatus | 昆虫纲·鞘翅目 | 昆虫展箱 | ex-ins | C 本项目自选 | P1 | 原主笔60移入，沿用ID |
| 72 | `ani_ex_mantis` | 兰花螳螂 | Orchid Mantis | Hymenopus coronatus | 昆虫纲·螳螂目 | 昆虫展箱 | ex-ins | C 本项目自选 | P2 | 新增 |
| 73 | `ani_ex_antcolony` | 切叶蚁群落（巨首芭切叶蚁） | Leafcutter Ant colony (Atta cephalotes) | Atta cephalotes | 昆虫纲·膜翅目 | 昆虫展箱（群落） | ex-ins | C 本项目自选 | P1 | 新增 |
| 74 | `ani_ex_hissing` | 马达加斯加发声蟑螂 | Madagascar Hissing Cockroach | Gromphadorhina portentosa | 昆虫纲·蜚蠊目 | 昆虫展箱 | ex-ins | C 本项目自选 | P1 | 新增 |
| 75 | `ani_ex_tarantula` | 墨西哥红膝捕鸟蛛 | Mexican Red-knee Tarantula | Brachypelma hamorii | 蛛形纲·蜘蛛目 | 蛛形展箱 | ex-ins | C 本项目自选 | P1 | 新增 |
| 76 | `ani_ex_scorpion` | 帝王蝎 | Emperor Scorpion | Pandinus imperator | 蛛形纲·蝎目 | 蛛形展箱 | ex-ins | C 本项目自选 | P1 | 新增；主笔原 `ani_emperor_scorpion` 同物种去重 |
| 77 | `ani_goliath_birdeater` | 亚马逊巨人捕鸟蛛 | Goliath Birdeater | Theraphosa blondi | 蛛形纲·蜘蛛目 | 蛛形展箱 | ex-ins | C 本项目自选 | P2 | 原主笔60移入，沿用ID |
| 78 | `ani_giant_african_snail` | 非洲大蜗牛 | Giant African Land Snail | Lissachatina fulica | 腹足纲·柄眼目 | 软体·展箱 | ex-ins | C 本项目自选 | P2 | 原主笔60移入，沿用ID |
| 79 | `ani_ex_monarch` | 帝王蝶 | Monarch Butterfly | Danaus plexippus | 昆虫纲·鳞翅目 | 蝴蝶温室 | ex-bfly | C 本项目自选 | P1 | 新增 |
| 80 | `ani_ex_morpho` | 大蓝闪蝶（门氏闪蝶） | Menelaus Blue Morpho | Morpho menelaus | 昆虫纲·鳞翅目 | 蝴蝶温室 | ex-bfly | C 本项目自选 | P1 | 新增 |
| 81 | `ani_ex_owlbutterfly` | 欧氏猫头鹰蝶 | Owl Butterfly (Caligo eurilochus) | Caligo eurilochus | 昆虫纲·鳞翅目 | 蝴蝶温室 | ex-bfly | C 本项目自选 | P2 | 新增 |  |  |

> 小型展示 28 种：爬行 9 + 两栖 6 + 昆虫 6 + 蛛形 3 + 软体 1 + 蝴蝶 3。原 `ani_ex_anaconda` 已删，由主笔 `ani_green_anaconda` 保留为半水生大爬行；承接主笔的日本大鲵 `ani_giant_salamander`、美洲大鲵 `ani_ex_hellbender`、歌利亚大甲虫 `ani_goliath_beetle`、帝王蝎 `ani_ex_scorpion`、巨人捕鸟蛛 `ani_goliath_birdeater`、大蜗牛 `ani_giant_african_snail` 各计 1 次；色型/群落不计额外种。

### 1.4 计数核对（81/81）与两列定义

| 分块 | 数量 | 编号 |
|---|---|---|
| 飞行鸟类（大型6/步入式4/湿地5/夜行1） | 16 | #1–16 |
| 纯水生（淡水15/海水河口22） | 37 | #17–53 |
| 小型展示（爬行9/两栖6/昆虫6/蛛形3/软体1/蝴蝶3） | 28 | #54–81 |
| **本块合计** | **81** | **原80：朱鹮替换红隼（不恢复红隼）+ 中华鲟追加 = 81** |

- **两列定义**：`来源证据` 全部为 **C 本项目自选**（未核实为 PZ2 官方收录，不声称官方名单）；`经营层级` P1/P2/P3 为游戏内经营定位，不是保护等级、不是来源证据。**游戏稀有度 R1–R5** 另列：R4/R5 珍稀核心按现行 00/03/11（本块贡献 `ani_av_ibis` 朱鹮 R4、`ani_aq_chinese_sturgeon` 中华鲟 R5；`12-rare-conservation.md` 仅作配套/历史对照，不作系统规则源）；其他物种为 R1–R3，不套用 R4/R5 珍稀链。现实保护等级不引用，由主笔按学名/IUCN/日期核对或保留现行 00 口径。
- **主笔合并核对**：主笔 65 + 本块 81 = **146 个唯一物种/ID（65/16/37/28）**；不重名不重 ID。此前承接的 7 个沿用主笔 ID + 2 个同物异名合并已由主笔最新版移出/去重；绿森蚺归主笔、朱鹮 `ani_av_ibis`/中华鲟 `ani_aq_chinese_sturgeon` 归本块。珍稀核心 8 种（6主笔 + 朱鹮 + 中华鲟）配套见 11 与 12。

## 2. 现行落地对照（按 00/01/02/03/04/05/06/11 现行稿；不再保留旧草案建议）

> 说明：本节原为 V2 筹备期“接口建议”，现已被主笔 `00-contract.md`/`01-core-build.md`/`02-economy.md` 现行稿替代；以下只记录已落地状态，不再使用旧草案名称/数量或待定表述。

### 2.1 ID、名单与卡片
- 81 个稳定 ID（16 飞行 + 37 纯水 + 28 小型展示）已固定在 §1 名单及 `03-animals-aviary/aquarium/exhibit.md` 81 张卡；与主笔 65 种合计 **146 唯一物种/ID**。每卡标题均含稳定 ID、中文名、英文名与名单同一学名；编号按名单 #1–81 对齐（鸟 1–16、水 17–53、小展 54–81）。
- 主展示类/多标签仅用于适配与去重，不重复计种；群计价（只/群/群落）按卡；`ani_macaw` 保留旧 ID；朱鹮 `ani_av_ibis`、中华鲟 `ani_aq_chinese_sturgeon`、西伯利亚鲟 `ani_aq_sturgeon` 分别保留；美洲大鲵 `ani_ex_hellbender`、帝王蝎 `ani_ex_scorpion` 等承接 ID 保持。

### 2.2 环境状态（完全按 02 §2，现行已定稿）
- **WQ**：全部水族缸、湿地鸟舍、两栖水陆缸（`bld_ex_paludarium`）；对应专业岗 `wrk_aquarist`/`wrk_aviculturist`/`wrk_exhibitry`；必需维持资源=水质剂+至少1台 `equip_water_filter`；WQ 支持=岗位有效且足量剂且至少1过滤器；初始100；S3 唯一更新：支持全满足 `min(100,state+15)`，否则 `max(0,state−10×缺失支持项数)`；无自然日降/额外回升；过滤器不减少整数剂量；水质剂按11：朱鹮1/只/日、中华鲟2/只/日、扬子鳄1/只/日，专用配方同缸求和覆盖普通缸1份/日；无专用海兽池2份/池/日、两栖水陆缸1份/缸/日。
- **SAL**：仅海水/河口标签水族（含海龟/触摸/海牛/儒艮适配）；SAL 是稳定度（初100/满配回100），**不是物理盐度区间**；最低阈值统一 **≥80**（海牛/儒艮等均≥80；物理河口/海水由适配标签单列）；SAL 支持=岗位有效+足量剂；`equip_salinity_monitor` 非必需只作事故修正；S3 同式单步更新。
- **AIR**：全部鸟舍/小展，**全水栖专用缸除外**（美西螈 `ani_ex_axolotl`、日本大鲵 `ani_giant_salamander`、美洲大鲵 `ani_ex_hellbender` 全水栖不读 AIR；混养水陆缸中若有其他需 AIR 物种，仍按其他在住种需求读取/维持）；AIR 支持=岗位有效+建筑维护本日已付；建筑自带通风，**无空气耗材/设备**；S3 同式单步更新；无自然日降；`equip_mist_system`/`equip_ant_formicarium` 不改变 AIR 支持。
- 读取：全局≥80正常、50..79该对象W−10、<50 W−20（多状态取最重一次）；各卡阈值独立；事故修正×1/1.2/1.5；满配100稳定、70满配两日100。

### 2.3 建筑落地（现行 47 座；本块 81 种均至少有 1 个真实合法配置）
- 展示馆 17 座（均为 04 §9 正式表，不再用旧草案名）：飞行 `bld_av_large`（6×6，飞行120/150/180，900G，内置热带/温带温区）、`bld_av_walk`（4×4，40/55/70，520G）、`bld_aviary_wetland`（3×4，90/120/150，水体30吨，内置挡风/温带温区，560G）、`bld_av_nocturnal`（4×4，50/65/80，480G）；水族 `bld_aq_fw_school`（2×2，40/55/70吨，180G，内置恒温加热）、`bld_aq_tank_l`（4×3，120/160/200吨，520G，内置恒温循环；冷水另装 `equip_chiller`）、`bld_aq_reef`（3×3，80/100/120吨，420G）、`bld_aq_predator`（6×5，240/320/400吨，980G）、`bld_aq_spec`（2×2，20/28/36吨，260G）、`bld_aq_jelly`（2×2，30/40/50吨，240G）、`bld_aq_turtle`（4×4，60/80/100吨+岸台，620G）、`bld_aq_mammal`（6×5，200/260/320吨，1100G，内置温海水/浅水台，WQ/SAL）、`bld_aq_touch`（2×2，30/40/50吨，200G）；小展 `bld_ex_terrarium`（2×1，位3/4/5，150G，内置干热/雨林温区）、`bld_ex_paludarium`（2×1，位2/3/4，170G，AIR/WQ，内置雨林/两栖温区）、`bld_ex_insect`（2×1，位4/6/8，130G，内置常温/热带温区与湿度适配）、`bld_ex_butterfly`（4×4，群位6/8/10，560G）。V2 另含主笔配套4座与 PL/C 2座，共 47。
- 现行 47 建筑目录不含任何旧草案建筑别名：检疫统一 `bld_quarantine`+`item_quarantine_kit`（仅 R4/R5 强制，普通物种按00 §3 不强制），过滤统一 `equip_water_filter`，湿地/大淡水统一 `bld_aviary_wetland`/`bld_aq_tank_l`。

### 2.4 岗位落地（现行 11 岗）
- V1 7 岗 + V2 4 岗：`wrk_aviculturist`（55 G/日，3鸟舍/名，休息室4）、`wrk_aquarist`（60 G/日，4缸/名，休息室5）、`wrk_exhibitry`（45 G/日，6展箱/名，休息室7）、`wrk_conservation_specialist`（90 G/日，固定2珍稀栖地，不受休息室改变）；均按 02 §2 岗位合并 floor/欠薪规则；不新增岗位。岗位覆盖只影响福利/照护/事故修正/部分选项，除03/12明确外不硬拦引进。

### 2.5 事故落地（现行 47 起：V1 24 + V2 23）
- 鸟舍6：`inc_av_escape`、`inc_av_net_tear`、`inc_av_respiratory`、`inc_av_feather_pick`、`inc_av_visitor_feeding`、`inc_av_raptor_strike`；水族7：`inc_aq_water_quality`、`inc_aq_salinity`、`inc_aq_filter_fail`、`inc_aq_parasite`、`inc_aq_fishkill`、`inc_aq_sting`、`inc_aq_octopus_escape`；小展6：`inc_ex_escape`、`inc_ex_thermal`、`inc_ex_mite`、`inc_ex_butterfly_crash`、`inc_ex_visitor_bite`、`inc_ex_livefood_shortage`；珍稀4：`inc2_rare_supply_shortage`、`inc2_rare_stress`、`inc2_rare_disease`、`inc2_rare_theft`。全部并入同一 S8 抽签/封顶（02 §5、06 §1/§6），不另开轮次；本册旧草案名称已作废，仅以上现行 23 起为准。

### 2.6 地图、后备与图鉴（按 00 §2/01 §1/§3）
- 地图5：`MAP_MAIN`（陆生/半水生）、`MAP_AVIARY`（飞行）、`MAP_AQUA`（纯水）、`MAP_EXHIBIT`（小展）、`MAP_EXT`（任意展示）；入口均在格外 `(1,0)`，只连图内 `(1,1)` 免费道路；主图8×8按01扩至12×12（260/420/620/880G），四副图6×6花600扩8×8（Rep≥55或Day≥8，无先建馆数量要求）；鸟舍图Day3、水族/展示图Day1、延伸图Day20或Rep70免费开。不采用旧草案分区/24×24同图方案。
- 后备每类别2组共10组（00 §2；不展示/不繁育/不占照护/不耗展示耗材，费用 round(组内基础日费×0.5)+10G）；`codex_seen` 长期图鉴与 `current_owned` 分离，Day30 目标12种、146为长期图鉴总数；跨地图同类合并计新鲜度，主访地图唯一、全园售票一次。

## 3. 现行核对结论与残余

1. **ID/数量**：81 种 ID 唯一，与主笔65合计146；03四册共65/16/37/28；建筑47、岗位11、游客6、事故47、设备13/item21/gds11/exp10/don9 均按 00 §1 现行计数；本文件不另改对象数量。
2. **已落地而非待接**：环境、展馆、岗位、事故、地图/后备均已进入 00/01/02/03/04/05/06/11 现行稿；旧草案建议不再生效。12-rare-conservation.md 只作珍稀配套/历史算例对照，不作系统规则源。
3. **残余未决**：仅试玩校准风险（数值/节奏/回本/事故频率）与主笔对12历史算例的后续重算；如发现具体对象值与 00/01/02/09 冲突，按现行稿/09 裁定修正并回写源文件。本块不再新增物种/岗位/事故/商品/设备。

> 文件状态：总名单 81/81 与 03 三册 81 卡、04/05/06/11 现行稿对齐；现行落地对照完成，不再保留旧接口草案。
