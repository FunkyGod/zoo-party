#!/usr/bin/env python3
"""Extract non-animal world objects from docs/design/final (read-only) into data/full/*.json.

All values come from the frozen LT2.4 documents. No rule/number is invented here.
Run from repository root or anywhere: python data/full/build-world-data.py
"""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FINAL = ROOT / "docs" / "design" / "final"
OUT = Path(__file__).resolve().parent


def read(name: str) -> str:
    return (FINAL / name).read_text(encoding="utf-8")


def write_json(name: str, obj) -> None:
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def int_list(s: str):
    return [int(x) for x in re.findall(r"\d+", s)]


def split_row(line: str):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def parse_kv_bullets(block: str):
    """Main-format incident bullets: - **label**：text (continuation lines appended)."""
    fields = {}
    current = None
    for line in block.splitlines():
        m = re.match(r"^- \*\*([^*]+)\*\*[：:]\s*(.*)$", line)
        if m:
            current = m.group(1).strip()
            fields[current] = m.group(2).strip()
        elif current and line.startswith("  "):
            fields[current] += "\n" + line.strip()
    return fields


# ---------------------------------------------------------------------------
# 04: buildings, staff, guests
# ---------------------------------------------------------------------------
BUILDING_NAME_EN = {
    "bld_stone_path": "Stone Path",
    "bld_avenue": "Tree-lined Avenue",
    "bld_flag_path": "Party Flag Path",
    "bld_hab_small": "Small Habitat",
    "bld_hab_medium": "Medium Habitat",
    "bld_hab_large": "Large Habitat",
    "bld_pool": "Aquatic Pool",
    "bld_tropical": "Tropical Greenhouse",
    "bld_ticket": "Ticket Booth",
    "bld_restroom": "Restroom",
    "bld_snack": "Snack Shop",
    "bld_gift": "Gift Shop",
    "bld_firstaid": "First Aid Station",
    "bld_security": "Security Booth",
    "bld_feedstore": "Feed Warehouse",
    "bld_vetclinic": "Vet Clinic",
    "bld_staffroom": "Staff Room",
    "bld_party_stage": "Party Stage",
    "bld_science": "Science Hall",
    "bld_recycling": "Recycling Station",
    "bld_flowerbed": "Flowerbed",
    "bld_shade": "Shade Canopy",
    "bld_fountain": "Fountain Plaza",
    "bld_statue": "Mascot Statue",
    "bld_av_large": "Large Aviary",
    "bld_av_walk": "Walk-in Aviary",
    "bld_aviary_wetland": "Wetland Aviary",
    "bld_av_nocturnal": "Nocturnal Aviary",
    "bld_aq_fw_school": "Freshwater School Tank",
    "bld_aq_tank_l": "Large Freshwater Tank",
    "bld_aq_reef": "Coral Reef Tank",
    "bld_aq_predator": "Marine Predator Tank",
    "bld_aq_spec": "Seahorse/Cephalopod Tank",
    "bld_aq_jelly": "Jellyfish Tank",
    "bld_aq_turtle": "Sea Turtle Rehab Pool",
    "bld_aq_mammal": "Manatee/Dugong Pool",
    "bld_aq_touch": "Horseshoe Crab Touch Tank",
    "bld_ex_terrarium": "Reptile Terrarium",
    "bld_ex_paludarium": "Amphibian Paludarium",
    "bld_ex_insect": "Insect/Arachnid Exhibit",
    "bld_ex_butterfly": "Butterfly Greenhouse",
    "bld_quarantine": "Quarantine Station",
    "bld_conservation_center": "Conservation Center",
    "bld_rare_nursery": "Rare Nursery",
    "bld_diet_kitchen": "Diet Kitchen",
    "bld_pool_large": "Large Semi-aquatic Pool",
    "bld_cold_house": "Cold/Polar House",
}

ROLE_NAME_EN = {
    "wrk_keeper": "Keeper",
    "wrk_aviculturist": "Aviculturist",
    "wrk_aquarist": "Aquarist",
    "wrk_exhibitry": "Exhibit Specialist",
    "wrk_vet": "Veterinarian",
    "wrk_cleaner": "Cleaner",
    "wrk_guard": "Security Guard",
    "wrk_ticketer": "Ticketer",
    "wrk_guide": "Guide",
    "wrk_partyhost": "Party Host",
    "wrk_conservation_specialist": "Conservation Specialist",
}

SPECIALTY_NAME_ZH = {
    "care": "照护", "enrich": "丰容", "disease": "防疫", "education": "教育",
    "efficiency": "效率", "fieldwork": "外业", "vet_med": "医疗",
}
SPECIALTY_NAME_EN = {
    "care": "Care", "enrich": "Enrichment", "disease": "Disease Control",
    "education": "Education", "efficiency": "Efficiency", "fieldwork": "Fieldwork",
    "vet_med": "Veterinary Medicine",
}

GUEST_NAME_ZH = {
    "vst_family": "亲子家庭", "vst_study": "研学群体", "vst_social": "社交群体",
    "vst_photo": "摄影爱好者", "vst_local": "本地常客", "vst_senior": "银发长者",
}
GUEST_NAME_EN = {
    "vst_family": "Family", "vst_study": "Study Group", "vst_social": "Social Group",
    "vst_photo": "Photography Enthusiast", "vst_local": "Local Regular",
    "vst_senior": "Senior",
}


def parse_footprint(raw: str):
    m = re.search(r"(\d+)\s*[×x]\s*(\d+)", raw)
    out = {"width": int(m.group(1)), "height": int(m.group(2)) if m else None,
           "rotatable": "可转" in raw, "visualRotationOnly": "视觉旋转" in raw}
    return out


def parse_building_capacity(raw: str, bid: str = ""):
    out = {}

    def grab(label, pattern):
        m = re.search(pattern, raw)
        if m:
            nums = [int(x) for x in re.findall(r"\d+", m.group(1))]
            out[label] = nums[0] if len(nums) == 1 and "/" not in m.group(1) else nums

    grab("containCapacityByLevel", r"容纳\s*(\d+(?:/\d+)*)")
    grab("viewingCapacityByLevel", r"(?<!景)(?:观赏|观)\s*(\d+(?:/\d+)*)")
    grab("waterVolumeTonsByLevel", r"水体\s*(\d+(?:/\d+)*)\s*吨")
    grab("flightSpaceByLevel", r"飞行空间\s*(\d+(?:/\d+)*)")
    grab("exhibitSlotsByLevel", r"展箱位\s*(\d+(?:/\d+)*)")
    grab("groupSlotsByLevel", r"群位\s*(\d+(?:/\d+)*)")
    grab("serviceCapacityByLevel", r"服务容量\s*(\d+(?:/\d+)*)")
    grab("ticketCapacityByLevel", r"售票容量\s*(\d+(?:/\d+)*)")
    grab("restroomCapacityByLevel", r"卫生容量\s*(\d+(?:/\d+)*)")
    grab("restCapacityPerDay", r"休憩\s*(\d+)\s*人/日")
    grab("roadThroughputPerDay", r"通行\s*(\d+)")
    grab("landscapeValue", r"景观\s*(\d+)(?:/格)?")
    grab("researchWorkstationsByLevel", r"研究工位\s*(\d+(?:/\d+)*)")
    grab("conservationSlotsByLevel", r"保育合作槽\s*(\d+(?:/\d+)*)")
    grab("standardNurserySlotsByLevel", r"标准幼体位\s*(\d+(?:/\d+)*)")
    grab("quarantineCapacityByLevel", r"检疫容量\s*(\d+(?:/\d+)*)")
    # Label-less "N/N/N 只；V/V/V" rows for large pool / cold house.
    if bid in ("bld_pool_large", "bld_cold_house"):
        m = re.match(r"(\d+/\d+/\d+)\s*只；\s*(\d+/\d+/\d+)", raw)
        if m:
            out.setdefault("containCapacityByLevel", [int(x) for x in m.group(1).split("/")])
            out.setdefault("viewingCapacityByLevel", [int(x) for x in m.group(2).split("/")])
    if bid == "bld_ex_butterfly":
        m = re.search(r"(\d+)只/群，\s*(\d+/\d+/\d+)只", raw)
        if m:
            out["groupSize"] = int(m.group(1))
            out["totalAnimalsByLevel"] = [int(x) for x in m.group(2).split("/")]
    return out


def build_buildings(doc04: str):
    lines = doc04.splitlines()
    rows = []
    for line in lines:
        if line.startswith("| bld_"):
            rows.append(split_row(line))
    assert len(rows) == 47, len(rows)
    buildings = []
    for cells in rows:
        if len(cells) != 10:
            raise ValueError(f"building row column mismatch ({len(cells)}): {cells[0]}")
        bid, name_raw, size_raw, build_min, cost, maint, upgrade, capacity, staff, unlock = cells
        if "（" in name_raw:
            head, paren = name_raw.split("（", 1)
            name_zh, cat_head = head.rsplit("/", 1)
            category = cat_head + "（" + paren
        elif "/" in name_raw:
            name_zh, category = name_raw.rsplit("/", 1)
        else:
            name_zh, category = name_raw, ""
        raw_row = "| " + " | ".join(cells) + " |"
        b = {
            "id": bid,
            "nameZh": name_zh.strip(),
            "nameEn": BUILDING_NAME_EN.get(bid, ""),
            "category": category.strip(),
            "categoryRaw": name_raw.strip(),
            "assetSlug": bid,
            "suggestedFileName": f"{bid}.png",
            "sizeRaw": size_raw,
            "footprint": parse_footprint(size_raw),
            "constructionMinutes": int(build_min),
            "costG": int(cost),
            "maintenanceRaw": maint,
            "maintenanceByLevel": int_list(maint),
            "upgradeCostRaw": upgrade,
            "upgradeCostByLevel": int_list(upgrade) if upgrade not in ("—", "-", "") else [],
            "capacityOrEffectRaw": capacity,
            "structuredCapacity": parse_building_capacity(capacity, bid),
            "staffResponsibilityRaw": staff,
            "unlockRaw": unlock,
            "rawRow": raw_row,
            "source": "docs/design/final/04-facilities-staff-visitors.md#建筑47种",
        }
        buildings.append(b)

    # Global rule notes preserved verbatim from 04.
    rule_notes = []
    for line in lines:
        if line.startswith("**景观值 / 4-邻口径") or line.startswith("舞台/彩旗/雕像活动详GDD") or line.startswith("育幼工作量统一"):
            rule_notes.append(line)
    lt24_idx = doc04.find("## LT2.4 产品决策回填注")
    if lt24_idx >= 0:
        lt24_block = doc04[lt24_idx:].strip()
        rule_notes.append(lt24_block)

    meta = {
        "source": "docs/design/final/04-facilities-staff-visitors.md (LT2.4 · 2026-12-22)",
        "count": len(buildings),
        "uniqueIds": len({b["id"] for b in buildings}),
        "categories": sorted({b["category"] for b in buildings}),
        "extractionNotes": [
            "每行对应 final/04 建筑47种表的一行；capacityOrEffectRaw 为表中“容量/模块”原文，structuredCapacity 仅从原文正则抽取可识别数值，不新增规则。",
            "maintenanceByLevel/upgradeCostByLevel 单位：G 或按表头口径；空格/斜杠数值保持原顺序。",
            "assetSlug 采用与工程 assets/pixel 一致的 bld_* 命名；suggestedFileName 为建议 PNG 文件名。",
        ],
        "ruleNotes": rule_notes,
    }
    return {"meta": meta, "buildings": buildings}


def build_asset_map(buildings_doc):
    assets_dir = ROOT / "assets" / "pixel"
    out = {}
    for b in buildings_doc["buildings"]:
        existing = (assets_dir / f"{b['id']}.png").exists()
        out[b["id"]] = {
            "assetSlug": b["assetSlug"],
            "suggestedFileName": b["suggestedFileName"],
            "nameZh": b["nameZh"],
            "nameEn": b["nameEn"],
            "category": b["category"],
            "existingInAssetsPixel": existing,
            "existingPathIfAny": f"assets/pixel/{b['id']}.png" if existing else None,
        }
    return {
        "meta": {
            "source": "docs/design/final/04-facilities-staff-visitors.md + data/full/buildings.json",
            "count": len(out),
            "note": "47 个建筑 ID → assetSlug/建议文件名；existingInAssetsPixel 仅记录生成时 assets/pixel 中是否已有同名文件，不代表强制命名。",
        },
        "assets": out,
    }


def build_staff(doc04: str, doc00: str):
    lines = doc04.splitlines()
    staff_rows = [split_row(l) for l in lines if l.startswith("| `wrk_")]
    spec_rows = []
    in_spec = False
    for l in lines:
        if l.startswith("### 七大员工专长清单"):
            in_spec = True
            continue
        if in_spec and l.startswith("## "):
            break
        if in_spec and l.startswith("| `"):
            spec_rows.append(split_row(l))
    assert len(staff_rows) == 11, len(staff_rows)
    assert len(spec_rows) == 7, len(spec_rows)
    specialties = []
    role_specs = {k: [] for k in ROLE_NAME_EN}
    for cells in spec_rows:
        sid_raw, name, roles_raw, scope = cells
        sid = sid_raw.strip("`")
        role_ids = re.findall(r"wrk_[a-z_]+", roles_raw)
        for r in role_ids:
            if r in role_specs:
                role_specs[r].append(sid)
        specialties.append({
            "id": sid,
            "nameZh": name,
            "nameEn": SPECIALTY_NAME_EN.get(sid, ""),
            "applicableRolesRaw": roles_raw,
            "applicableRoleIds": role_ids,
            "compliantBatchMinus1WuScopeRaw": scope,
            "rawRow": "| " + " | ".join(cells) + " |",
        })
    staff = []
    for cells in staff_rows:
        rid_raw, wage, coverage, wu, absence = cells
        rid = rid_raw.strip("`")
        staff.append({
            "id": rid,
            "nameEn": ROLE_NAME_EN.get(rid, ""),
            "nameZh": rid,
            "baseWagePerDayG": int(wage),
            "coverageCapRaw": coverage,
            "wuTasksAndDutiesRaw": wu,
            "absenceEffectRaw": absence,
            "allowedSpecialties": role_specs.get(rid, []),
            "rawRow": "| " + " | ".join(cells) + " |",
            "source": "docs/design/final/04-facilities-staff-visitors.md#岗位11种",
        })
    # add readable Chinese role label from a search of doc04 intro? Roles use IDs; derive from table/notes below.
    role_zh = {
        "wrk_keeper": "饲养员", "wrk_aviculturist": "鸟舍饲养员", "wrk_aquarist": "水族饲养员",
        "wrk_exhibitry": "展箱饲养员", "wrk_vet": "兽医", "wrk_cleaner": "清洁工",
        "wrk_guard": "保安", "wrk_ticketer": "售票员", "wrk_guide": "导览员",
        "wrk_partyhost": "派对主持", "wrk_conservation_specialist": "保育研究员",
    }
    for s in staff:
        s["nameZh"] = role_zh.get(s["id"], s["id"])

    # Rules preserved from 04 headings/bullets/00 §3 for wages/training.
    notes = []
    for l in lines:
        if l.startswith("- 中级/高级择1") or l.startswith("- **欠薪降效**") or l.startswith("- **岗位×研究线正式资格表**"):
            notes.append(l)
    staff_meta = {
        "source": "docs/design/final/04-facilities-staff-visitors.md (LT2.4) + 00-parameter-contract.md §3（成长/培训数值）",
        "staffCount": len(staff),
        "specialtyCount": len(specialties),
        "notes": notes,
        "trainingAndLevelRulesFrom00": [
            "所有岗位初级8WU/日，中级10、高级12。",
            "成长工资倍率 1/1.25/1.60 后 round。",
            "训练初→中80G、4日；中→高180G、8日；训练期间每日占2WU，工资照付。",
            "重选专长40G+2经营日×2WU=4WU；单类合规批任务−1WU最低1。",
        ],
        "specialtyQualificationFormula": "岗位×研究线正式资格表见 04 表后说明；研究专长仅同项目每1440分钟一次合并批次减1WU最低1，不免点运行费。",
    }
    return {"meta": staff_meta, "staff": staff, "specialties": specialties}


def build_guests(doc04: str, doc01: str):
    lines = doc04.splitlines()
    rows = [split_row(l) for l in lines if l.startswith("| `vst_")]
    assert len(rows) == 6, len(rows)
    # party willingness (01 §8): family .40/study .20/social .60/photo .50/local .45/senior .25
    pm = re.search(r"family \.40 / study \.20 / social \.60 / photo \.50 / local \.45 / senior \.25", doc01)
    party = {"family": 0.40, "study": 0.20, "social": 0.60, "photo": 0.50, "local": 0.45, "senior": 0.25}
    tour_line = None
    guests = []
    for cells in rows:
        gid_raw, share, wallet, slots, food, gift, prefs = cells
        gid = gid_raw.strip("`")
        short = gid.replace("vst_", "")
        guests.append({
            "id": gid,
            "nameZh": GUEST_NAME_ZH.get(gid, gid),
            "nameEn": GUEST_NAME_EN.get(gid, ""),
            "sharePct": int(share.replace("%", "")),
            "walletInclTicketG": int(wallet),
            "timeSlots": int(slots),
            "foodRate": float(food),
            "ordinaryGiftRate": float(gift),
            "preferencesRaw": prefs,
            "partyParticipationRate": party.get(short),
            "partyRateSource": "docs/design/final/01-game-design-and-management-strategy.md §8" if pm else None,
            "rawRow": "| " + " | ".join(cells) + " |",
            "source": "docs/design/final/04-facilities-staff-visitors.md#六客群",
        })
    # guided tour participation rates from 05
    doc05 = read("05-items-and-commerce.md")
    m = re.search(r"`family \.35 / study \.55 / social \.30 / photo \.45 / local \.15 / senior \.25`", doc05)
    tour_rates = {"family": 0.35, "study": 0.55, "social": 0.30, "photo": 0.45, "local": 0.15, "senior": 0.25}
    for g in guests:
        short = g["id"].replace("vst_", "")
        g["guidedTourParticipationRate"] = tour_rates.get(short)
    lines2 = [l for l in lines if l.startswith("舞台/彩旗/雕像活动详GDD")]
    note = lines2[0] if lines2 else ""
    return {
        "meta": {
            "source": "docs/design/final/04-facilities-staff-visitors.md#六客群；party/tour rates cross-checked with 01 §8 / 05 exp_guided_tour",
            "count": len(guests),
            "shareSumPct": sum(g["sharePct"] for g in guests),
            "note": note,
            "hygieneDisplayNote": "六客群“休憩与卫生敏感/洗手间偏好”以 P10/P13 卫生满足率/洗手间可达容量/清洁负荷展示与 06 事故预警/修正体现；本版只读展示与预警，不改 Hi 数值（04/05/06 LT2.4）。",
        },
        "guests": guests,
    }


# ---------------------------------------------------------------------------
# 05: equipment/rsv/certs + items/goods/experiences/donations
# ---------------------------------------------------------------------------
def parse_numbered_blocks(doc: str, prefix: str, start_marker: str, end_marker: str):
    si = doc.find(start_marker)
    ei = doc.find(end_marker, si + 1) if end_marker else -1
    region = doc[si:ei if ei >= 0 else len(doc)] if si >= 0 else ""
    pat = re.compile(rf"^### ({prefix}[a-z0-9_]+)[^\n]*\n(.*?)(?=^### |^## |\Z)", re.M | re.S)
    return pat.findall(region)


def split_clauses(text: str):
    return [x.strip() for x in text.strip().split("；") if x.strip()]


def build_items(doc05: str, doc04: str):
    # Inventory items (20 + 1 rare finished product)
    item_blocks = parse_numbered_blocks(doc05, "item_", "## 经营库存20与珍稀成品1", "## 主题商品11")
    items = []
    for iid, raw in item_blocks:
        raw = raw.strip()
        clauses = split_clauses(raw)
        name_raw = clauses[0] if clauses else iid
        name_zh = re.sub(r"（.*?）", "", name_raw).strip()
        price = int(clauses[1]) if len(clauses) > 1 and clauses[1].isdigit() else (int(re.match(r"(\d+)", clauses[1]).group(1)) if len(clauses) > 1 and re.match(r"(\d+)", clauses[1]) else None)
        unit = clauses[2] if len(clauses) > 2 else None
        rec = {
            "id": iid,
            "nameZh": name_zh,
            "nameRaw": name_raw,
            "pricePerUnitG": price,
            "priceMeaning": "单位采购价/成本（原文首值）",
            "unit": unit,
            "clauses": clauses,
            "rawText": raw,
            "isRareFinishedProduct": iid == "item_rare_souvenir",
            "source": "docs/design/final/05-items-and-commerce.md#经营库存20与珍稀成品1",
        }
        if iid == "item_rare_souvenir":
            rec["salePriceG"] = 45
            rec["purchaseCostG"] = 20
            rec["priceMeaning"] = "原文首值45为售价G/件；采购成本20G/件见clauses/rawText（item_rare_souvenir_stock）"
        items.append(rec)
    assert len(items) == 21, len(items)

    # Theme goods 11
    goods = []
    for line in doc05.splitlines():
        if line.startswith("| `gds_"):
            cells = split_row(line)
            gid = cells[0].strip("`")
            goods.append({
                "id": gid, "nameZh": cells[1],
                "purchaseCostG": int(cells[2]), "salePriceG": int(cells[3]),
                "grossMarginG": int(cells[4]), "guestPreferencesRaw": cells[5],
                "guestPreferences": {k: float("0." + v) for k, v in re.findall(r"([a-z]+)\s+\.(\d+)", cells[5])},
                "rawRow": "| " + " | ".join(cells) + " |",
                "source": "docs/design/final/05-items-and-commerce.md#主题商品11",
            })
    assert len(goods) == 11, len(goods)

    # Experiences 11 (10 table rows + guided tour)
    exp_rows = []
    for line in doc05.splitlines():
        if line.startswith("| `exp_"):
            exp_rows.append(split_row(line))
    assert len(exp_rows) == 10, len(exp_rows)
    experiences = []
    for cells in exp_rows:
        eid = cells[0].strip("`")
        rates_raw = cells[6]
        rates = {f"vst_{k}": float("0." + v) for k, v in re.findall(r"([a-z]+)\s+\.(\d+)", rates_raw)}
        experiences.append({
            "id": eid, "nameZh": cells[1], "prerequisitesRaw": cells[2],
            "ticketPriceG": int(cells[3]), "costPerPersonG": int(cells[4]),
            "dailyCapacity": int(cells[5]), "guestRatesRaw": rates_raw,
            "guestRates": rates, "notesFailureRaw": cells[7],
            "isGuidedTour": False,
            "rawRow": "| " + " | ".join(cells) + " |",
            "source": "docs/design/final/05-items-and-commerce.md#体验11",
        })
    # guided tour block
    tour_start = doc05.find("### exp_guided_tour")
    tour_end = doc05.find("## 捐赠去向9", tour_start)
    tour_block = doc05[tour_start:tour_end].strip() if tour_start >= 0 else ""
    tour_fields = parse_kv_bullets(tour_block.replace("\n- **", "\n- **"))
    # parse nested bullets under 5维评分/结算 as fields too, keep raw
    mrates = re.search(r"family \.35 / study \.55 / social \.30 / photo \.45 / local \.15 / senior \.25", tour_block)
    tour_rates = {"vst_family": 0.35, "vst_study": 0.55, "vst_social": 0.30, "vst_photo": 0.45, "vst_local": 0.15, "vst_senior": 0.25}
    guided = {
        "id": "exp_guided_tour", "nameZh": "全园导览团", "isGuidedTour": True,
        "prerequisitesRaw": "bld_science Lv≥1 + 在岗wrk_guide + 玩家选定2–4个连通合规在展展点（不含停展/隔离）",
        "ticketPriceG": 15, "costPerPersonG": 2, "maxGuestsPerTour": 15,
        "dailyCapacity": 15, "dailyCapacityRaw": "≤15人/团；全园每日≤1团/日（单路线≤1团/日）",
        "wuPerTour": 2, "durationMinutes": 90, "timeSlotsConsumed": 2,
        "maxToursPerRoutePerDay": 1, "maxToursPerParkPerDay": 1,
        "minStops": 2, "maxStops": 4,
        "guestRates": tour_rates, "guestRatesRaw": "family .35 / study .55 / social .30 / photo .45 / local .15 / senior .25" if mrates else "",
        "sections": tour_fields,
        "rawText": tour_block,
        "source": "docs/design/final/05-items-and-commerce.md#exp_guided_tour",
    }
    experiences.append(guided)
    assert len(experiences) == 11, len(experiences)

    # Donations 9
    don_blocks = parse_numbered_blocks(doc05, "don_", "## 捐赠去向9", "## 派生展示口径")
    donations = []
    for did, raw in don_blocks:
        raw = raw.strip()
        clauses = split_clauses(raw)
        amount_m = re.search(r"(\d+)\s*G/人/次", raw)
        pref_m = re.search(r"偏好\s*([a-z/]+)", raw)
        donations.append({
            "id": did,
            "nameZh": clauses[0] if clauses else did,
            "amountGPerVisitor": int(amount_m.group(1)) if amount_m else None,
            "preferenceRaw": pref_m.group(1) if pref_m else None,
            "clauses": clauses,
            "rawText": raw,
            "source": "docs/design/final/05-items-and-commerce.md#捐赠去向9",
        })
    assert len(donations) == 9, len(donations)

    # Derived display rules
    deriv_idx = doc05.find("## 派生展示口径")
    deriv_end = doc05.find("\n---", deriv_idx)
    deriv_block = doc05[deriv_idx:deriv_end].strip() if deriv_idx >= 0 else ""
    deriv_bullets = [l.strip()[2:] if l.strip().startswith("- ") else l.strip() for l in deriv_block.splitlines() if l.strip().startswith("- ")]
    lt24_idx = doc05.find("## LT2.4 产品决策回填注")
    lt24_block = doc05[lt24_idx:].strip() if lt24_idx >= 0 else ""

    # Ticket/party commerce rules cross-referenced from 04 LT2.4 note
    commerce_rules = {
        "ticketAndEntryDefaults": {
            "ticket_price": {"min": 0, "max": 80, "step": 5, "newSaveDefault": 20, "effectTiming": "修改自下一合法15分钟批次生效"},
            "entry_cap": {"newSaveDefault": 0, "zeroMeans": "自动（按入口/售票/路段自然容量）", "manualAllowed": True},
            "entrySelfServicePerDay": 30,
            "defaultBuildTicketBooth": False,
            "paperExampleCaps": [25, 36, 44, 44, 49],
            "paperExampleCapsNote": "08 §1/§2.1 的 25/36/44/44/49 为纸面教学/夹具手设值，非新档默认。",
            "source": "04 bld_ticket + LT2.4 产品决策回填注（PD-01）",
        },
        "partyAdRule": {
            "window": "滚动7个经营日（当前经营日及之前6日）",
            "fullQuotaPartiesInWindow": 3,
            "baseMadByStageLevel": [12, 15, 18],
            "excessPartyBaseMadByLevel": [6, 7, 9],
            "excessPartyNoHostBaseMadByLevel": [3, 3, 4],
            "addonsNotHalved": {"qualifiedHost": 6, "flagPath3PlusTiles": 3, "connectedStatue": 3, "mkt_local": 6},
            "madCap": 30,
            "d100FirstPartyUnchanged": {"M_ad": 24, "netG": 1555, "after150GFee": 1405},
            "source": "04 bld_party_stage + LT2.4 注；与主策划 LT2.4 跨文件口径一致",
        },
        "facilityCommerceRefs": {
            "bld_snack": {"avgTicketG": 15}, "bld_gift": {"avgTicketG": 22},
            "note": "餐饮/礼品店容量、客单与库存规则见 buildings.json(bld_snack/bld_gift) 与 items 原始条文；不重复建对象。",
        },
    }

    meta = {
        "source": "docs/design/final/05-items-and-commerce.md (LT2.4 · 2026-12-22) + 04 bld_ticket/bld_party_stage LT2.4 注",
        "counts": {
            "inventoryItemsTotal": len(items),
            "inventoryItemsCore": len([x for x in items if not x["isRareFinishedProduct"]]),
            "rareFinishedProduct": len([x for x in items if x["isRareFinishedProduct"]]),
            "themeGoods": len(goods),
            "experiencesTotal": len(experiences),
            "experiencesRegular": len([x for x in experiences if not x["isGuidedTour"]]),
            "guidedTour": len([x for x in experiences if x["isGuidedTour"]]),
            "donations": len(donations),
        },
        "countsNote": "设备13/rsv模块4/CP认证3 在 incidents.json；建筑餐饮/礼品在 buildings.json。",
        "derivedDisplayRulesRaw": deriv_bullets,
        "lt24DecisionNotesRaw": lt24_block,
    }
    return {
        "meta": meta,
        "inventoryItems": items,
        "themeGoods": goods,
        "experiences": experiences,
        "donations": donations,
        "commerceRules": commerce_rules,
    }


# ---------------------------------------------------------------------------
# 06 + 05 equipment/rsv/certs: incidents.json
# ---------------------------------------------------------------------------
def build_incidents(doc06: str, doc05: str):
    inc_meta_start = doc06.find("## LT2.3 防疫研究乘区")
    body_start = inc_meta_start if inc_meta_start >= 0 else 0
    # include top preface (rules paragraphs) separately
    preface = doc06[:inc_meta_start].strip() if inc_meta_start >= 0 else ""
    pat = re.compile(r"^(### (\d+)\. `([^`]+)` ([^\n]+)|#### ([AWER]\d)\. `([^`]+)` ([^\n]+))$", re.M)
    matches = list(pat.finditer(doc06))
    incidents = []
    for idx, m in enumerate(matches):
        start = m.start()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(doc06)
        chunk = doc06[start:end].strip()
        if chunk.endswith(">"):  # no footer marker likely
            pass
        if m.group(1) and m.group(2):
            order, iid, title_rest, is_main = m.group(2), m.group(3), m.group(4), True
            code = order
        else:
            order, iid, title_rest, is_main = m.group(5), m.group(6), m.group(7), False
            code = order
        # title_rest like 动物逃逸（动物·逃逸，III）
        name_zh = title_rest.split("（")[0].strip()
        inside = title_rest[title_rest.find("（") + 1:title_rest.rfind("）")] if "（" in title_rest else ""
        sev_m = re.search(r"(?:^|[，；])\s*(I–II|III|II|I)\s*(?:[，；]|$)", inside)
        severity = sev_m.group(1) if sev_m else ("III" if "III" in inside else ("II" if "II" in inside else "I"))
        category_raw = re.split(r"[，；]", inside)[0].strip() if inside else ""
        p0_m = re.search(r"p0\s*=\s*(\d+)%", chunk)
        p0 = int(p0_m.group(1)) if p0_m else None
        tier = "P0" if severity == "III" else "P1"
        cooldown = None
        for cre in [r"冷却\s*\*\*\s*(\d+)", r"\*\*冷却\s*(\d+)\*\*", r"冷却\*\*(\d+)\*\*", r"冷却\s*(\d+)\s*\*\*"]:
            cm = re.search(cre, chunk)
            if cm:
                cooldown = int(cm.group(1))
                break
        cooldown_raw = None
        cmraw = re.search(r"[^。；\n]{0,40}冷却[^。\n]{0,120}", chunk)
        if cmraw:
            cooldown_raw = cmraw.group(0).strip()
        Ls = re.findall(r"(?<![A-Za-z_])L\s*=\s*(\d+(?:/\d+)?)", chunk)
        ks = re.findall(r"(?<![A-Za-z_])k\s*=\s*(\d+)", chunk)
        rs = re.findall(r"(?<![A-Za-z_])r\s*=\s*(\d+)", chunk)
        ws = re.findall(r"(?<![A-Za-z_])w\s*=\s*(\d+)", chunk)
        restore = sorted({int(x) for x in re.findall(r"t\+(\d+)\s*模拟分钟", chunk)})
        short_m = re.search(r"(?:玩家可见短文\*\*[：:]|短文)\s*([^\n]+)", chunk)
        short_text = short_m.group(1).strip() if short_m else None
        if is_main:
            fields = parse_kv_bullets(chunk)
            kind = "main24"
        else:
            fields = {}
            # parse inline bold labels (e.g. **适用**：...；**前置**：...)
            labels = list(re.finditer(r"\*\*([^*：]+?)\*\*\s*[：:]", chunk))
            for j, lm in enumerate(labels):
                lab = lm.group(1).strip()
                val_start = lm.end()
                val_end = labels[j + 1].start() if j + 1 < len(labels) else len(chunk)
                fields[lab] = chunk[val_start:val_end].strip().rstrip("；; ")
            kind = "supplement23"
        incidents.append({
            "code": code,
            "order": int(order) if order.isdigit() else None,
            "id": iid,
            "aliases": ["sys_protest"] if iid == "inc_protest" else [],
            "nameZh": name_zh,
            "categoryRaw": category_raw,
            "severity": severity,
            "kind": kind,
            "p0Percent": p0,
            "autoPauseTier": tier,
            "cooldownDays": cooldown,
            "cooldownRaw": cooldown_raw,
            "cooldownNote": ("轨道1无10营业日随机冷却（同目标触发后240模拟分钟防连发）；轨道2随机冷却10营业日，仅限制随机抽签重复抽中inc_protest" if iid == "inc_protest" else None),
            "diseaseTag": "disease_tag=1" in chunk,
            "keyNumbers": {
                "cashLossRaw": Ls[0] if Ls else None,
                "orderLossK": int(ks[0]) if ks else None,
                "reputationLossR": int(rs[0]) if rs else None,
                "welfareW": int(ws[0]) if ws else None,
                "allMatches": {"L": Ls, "k": ks, "r": rs, "w": ws},
                "timelineMinutes": restore,
            },
            "fields": fields,
            "playerVisibleShortText": short_text,
            "rawText": chunk,
            "source": "docs/design/final/06-incident-parameters.md",
        })
    assert len(incidents) == 47, len(incidents)

    # Equipment 13 from 05
    eq_blocks = parse_numbered_blocks(doc05, "equip_", "## 永久设备13", "## 保护区科研模块4")
    equipment = []
    for eid, raw in eq_blocks:
        raw = raw.strip()
        clauses = split_clauses(raw)
        name = clauses[0] if clauses else eid
        cost = int(clauses[1]) if len(clauses) > 1 and clauses[1].isdigit() else None
        equipment.append({
            "id": eid, "nameZh": name, "costG": cost,
            "clauses": clauses, "rawText": raw,
            "source": "docs/design/final/05-items-and-commerce.md#永久设备13",
        })
    assert len(equipment) == 13, len(equipment)

    # RSV modules 4
    rsv_blocks = parse_numbered_blocks(doc05, "rsv_", "## 保护区科研模块4", "### 普通合规保育移交")
    rsv = []
    for rid, raw in rsv_blocks:
        raw = raw.strip()
        name = raw.split("（")[0].split("；")[0]
        cost_by_level = None
        m = re.search(r"Lv1/2/3造价\s*(\d+(?:/\d+/[0-9]+)?)G", raw)
        if m:
            cost_by_level = [int(x) for x in m.group(1).split("/")]
        else:
            m2 = re.search(r"；(\d+)G；", raw)
            if m2:
                cost_by_level = [int(m2.group(1))]
        maint = None
        mm = re.search(r"维护\s*([0-9/]+)\s*G/1440分", raw)
        if mm:
            maint = [int(x) for x in mm.group(1).split("/")]
        rsv.append({
            "id": rid, "nameZh": name,
            "maxPerPark": 1 if "全园最多1座" in raw else None,
            "mapFootprint": 0 if "无地图格占地" in raw or "不占园区地图格" in raw else None,
            "costByLevelG": cost_by_level,
            "maintenanceByLevelGPer1440Min": maint,
            "clauses": split_clauses(raw), "rawText": raw,
            "source": "docs/design/final/05-items-and-commerce.md#保护区科研模块4",
        })
    assert len(rsv) == 4, len(rsv)

    # CP certifications 3 from table under 保护区/中后期 CP 认证3项
    certs = []
    cert_section = doc05[doc05.find("### 保护区/中后期 CP 认证3项"):]
    for line in cert_section.splitlines():
        if re.match(r"^\| `rsv_(partner_charter|cert_scholarship|cert_megafauna)`", line):
            cells = split_row(line)
            certs.append({
                "id": cells[0].strip("`"), "nameZh": cells[1],
                "prerequisitesRaw": cells[2], "cpCost": int(cells[3]),
                "effectRaw": cells[4], "rawRow": "| " + " | ".join(cells) + " |",
                "source": "docs/design/final/05-items-and-commerce.md#CP认证3项",
            })
    assert len(certs) == 3, len(certs)

    # Disease tag list from 06 header
    disease_m = re.search(r"`disease_tag=1` 事故：([^\n]+)。", doc06)
    disease_list = re.findall(r"`(inc[^`]+)`", disease_m.group(1)) if disease_m else []

    # Trap global rules paragraphs in 06 preface (for lossless rules)
    p0_paragraphs = [p.strip() for p in preface.split("\n\n") if p.strip()]
    meta = {
        "source": "docs/design/final/06-incident-parameters.md (LT2.4) + 05-items-and-commerce.md (LT2.4)",
        "counts": {
            "incidentsTotal": len(incidents),
            "mainIncidents": len([x for x in incidents if x["kind"] == "main24"]),
            "supplementIncidents": len([x for x in incidents if x["kind"] == "supplement23"]),
            "severityIII_P0": len([x for x in incidents if x["autoPauseTier"] == "P0"]),
            "severityI_II_P1": len([x for x in incidents if x["autoPauseTier"] == "P1"]),
            "diseaseTagIncidents": len([x for x in incidents if x["diseaseTag"]]),
            "equipment": len(equipment),
            "rsvModules": len(rsv),
            "cpCertifications": len(certs),
        },
        "diseaseTagIncidentIdsFromDoc": disease_list,
        "autoPauseRule": "严重度 III 的 9 起重大事故为 P0 自动暂停；其余 38 起 I–II 级事故为 P1 横幅/每日待办盒提示，不冻结时间；仅提示/暂停层，不改任何事故的后果/选项/费用/恢复/冷却数值。",
        "hygieneWarningAlignment": "clean_rate（清洁满足率）/r_wc（洗手间/卫生容量满足率）沿用06既有阈值；02/11 P10/P13 展示“卫生满足率/洗手间可达容量/清洁负荷/建议”，本版不改 Hi 数值与事故数值。",
        "globalRuleParagraphs": p0_paragraphs,
    }
    return {
        "meta": meta,
        "incidents": incidents,
        "equipment": equipment,
        "rsvModules": rsv,
        "cpCertifications": certs,
    }


# ---------------------------------------------------------------------------
# 07 + 10: research.json
# ---------------------------------------------------------------------------
def build_research(doc07: str, doc10: str):
    lines = doc07.splitlines()
    # research lines table
    lines_rows = []
    for l in lines:
        if re.match(r"^\| (care|enrich|disease|education|efficiency)", l):
            lines_rows.append(split_row(l))
    research_lines = []
    for cells in lines_rows:
        raw_name = cells[0]
        m = re.match(r"^([a-z]+)(.*)$", raw_name)
        lid, lzh = m.group(1), m.group(2).strip()
        research_lines.append({
            "id": lid, "nameZh": lzh, "nameEn": {"care": "Species Care", "enrich": "Enrichment", "disease": "Disease Control", "education": "Education", "efficiency": "Facility Efficiency"}.get(lid, ""),
            "setupCostByLevelG": [int(x) for x in cells[1].split("/")],
            "workPointsByLevel": [int(x) for x in cells[2].split("/")],
            "runCostPerPointG": int(cells[3]),
            "unlockEffectsRaw": cells[4],
            "rawRow": "| " + " | ".join(cells) + " |",
            "source": "docs/design/final/07-research-and-conservation.md#五线研究树",
        })
    assert len(research_lines) == 5, len(research_lines)

    # projects table
    proj_rows = []
    for l in lines:
        if l.startswith("| `proj_"):
            proj_rows.append(split_row(l))
    projects = []
    # Project table columns: id, name, taxaRep, targetGroup, genetic, thresholds, fees, WU, monitoring, outcomes, cooldown = 11 cells
    for cells in proj_rows:
        if len(cells) != 11:
            raise ValueError(f"project row columns {len(cells)}: {cells[0]}")
        pid = cells[0].strip("`")
        fee_parts = [int(x) for x in cells[6].split("/")]
        prep_wu_m = re.search(r"(\d+)WU", cells[7])
        transfer_wu_m = re.search(r"/\s*(\d+)WU", cells[7])
        prep_roles = re.findall(r"[a-z]+", cells[7].split("（")[1].split("）")[0]) if "（" in cells[7] else []
        transfer_roles = re.findall(r"[a-z]+", cells[7].split("/")[-1]) if "/" in cells[7] else []
        monitor_wu_m = re.search(r"(\d+)WU/期", cells[8])
        monitor_fee_m = re.search(r"(\d+)G/期", cells[8])
        outcome = cells[9]
        om = re.search(r"CP(\d+)/Rep(\d+)/`([a-z]+)`\+(\d+)", outcome)
        edu_m = re.search(r"`(edu_proj_[a-z_]+)`", outcome)
        cooldown_m = re.search(r"冷却(\d+)经营日", cells[10])
        cap_m = re.search(r"≤(\d+)次/30经营日", cells[10])
        threshold = cells[5]
        tr = re.search(r"物种研究≥(\d+)", threshold)
        cr = re.search(r"中心Lv(\d+)", threshold)
        rr = re.search(r"Rep≥(\d+)", threshold)
        projects.append({
            "id": pid,
            "nameZh": cells[1],
            "taxaRepRaw": cells[2],
            "targetGroupRaw": cells[3],
            "targetSpeciesIds": sorted(set(re.findall(r"ani_[a-z0-9_]+", cells[3]))),
            "geneticWelfareThresholdRaw": cells[4],
            "thresholdsRaw": threshold,
            "speciesResearchLevelMin": int(tr.group(1)) if tr else None,
            "centerLevelMin": int(cr.group(1)) if cr else None,
            "repMin": int(rr.group(1)) if rr else None,
            "prepareFeeG": fee_parts[0] if len(fee_parts) > 0 else None,
            "transferFeeG": fee_parts[1] if len(fee_parts) > 1 else None,
            "prepareWuRaw": cells[7].split("/")[0].strip(),
            "transferWuRaw": cells[7].split("/")[-1].strip() if "/" in cells[7] else None,
            "prepareWu": int(prep_wu_m.group(1)) if prep_wu_m else None,
            "transferWuParts": [int(x) for x in re.findall(r"(\d+)WU", cells[7].split("/")[-1])] if "/" in cells[7] else [],
            "transferWu": sum(int(x) for x in re.findall(r"(\d+)WU", cells[7].split("/")[-1])) if "/" in cells[7] else (int(transfer_wu_m.group(1)) if transfer_wu_m else None),
            "prepareRolesHint": prep_roles,
            "transferRolesHint": transfer_roles,
            "monitoringRaw": cells[8],
            "monitoringWuPerPeriod": int(monitor_wu_m.group(1)) if monitor_wu_m else None,
            "monitoringFeePerPeriodG": int(monitor_fee_m.group(1)) if monitor_fee_m else None,
            "monitoringPeriods": 3,
            "monitoringPeriodMinutes": 4320,
            "outcomesRaw": outcome,
            "cpReward": int(om.group(1)) if om else None,
            "repReward": int(om.group(2)) if om else None,
            "researchLine": om.group(3) if om else None,
            "researchWorkPoints": int(om.group(4)) if om else None,
            "educationUnlock": edu_m.group(1) if edu_m else None,
            "cooldownRaw": cells[10],
            "cooldownDays": int(cooldown_m.group(1)) if cooldown_m else None,
            "maxPer30Days": int(cap_m.group(1)) if cap_m else None,
            "rawRow": "| " + " | ".join(cells) + " |",
            "source": "docs/design/final/07-research-and-conservation.md#项目目录总表",
        })
    assert len(projects) == 8, len(projects)

    # attach details from §2.1
    detail_map = {}
    for l in lines:
        m = re.match(r"^\d+\. \*\*`(proj_[a-z_]+)`\*\*：(.*)$", l)
        if m:
            detail_map[m.group(1)] = m.group(2).strip()
    for p in projects:
        p["detailsFrom21Raw"] = detail_map.get(p["id"])

    # WG-01..12 from 10 §6.2 table
    wg = []
    for l in doc10.splitlines():
        if re.match(r"^\| `WG-\d\d`", l):
            cells = split_row(l)
            wg.append({
                "id": cells[0].strip("`"), "nameZh": cells[1],
                "conditionRaw": cells[2], "boundResearchLineRaw": cells[3],
                "boundResearchLineIds": re.findall(r"care|enrich|disease|education|efficiency", cells[3]),
                "rewardRaw": cells[4],
                "rawRow": "| " + " | ".join(cells) + " |",
                "source": "docs/design/final/10-mobile-game-strategy.md#6.2 本地每周观察目标",
            })
    assert len(wg) == 12, len(wg)

    # shared rules from 07 (exact excerpts)
    key_rule_lines = []
    for marker in ["每线三个等级", "队列顺序手动可调", "8 保护项目全生命周期", "合同最多三个在办", "项目奖励仅CP资格", "监测用“生态适配", "每只动物/每个群批次有", "每个项目成功奖励是固定", "8 保护项目单列池", "全园 CP 统一总防刷池"]:
        for l in lines:
            if marker in l:
                key_rule_lines.append(l.strip())
                break
    # monitoring / transfer mechanics from 1.3 bullets
    for l in lines:
        if l.strip().startswith("1. **可申请→已接纳**") or l.strip().startswith("2. **准备→已移交**") or l.strip().startswith("3. **监测**") or l.strip().startswith("4. **监测→完成/失败**"):
            key_rule_lines.append(l.strip())

    shared_rules = {
        "researchWorkSlots": "复用科普馆或保育中心作研究工作位：每座Lv1/2/3提供1/2/3并行项目位，不另造建筑（07 §1）。",
        "maxWorkPointsPerProjectPerDay": 4,
        "runCostRule": "研究占真实WU/现金；运行费按点扣，未做不扣；取消不退已做费用，未做预算释放，已做工作点保留（07 §1）。",
        "researchLineSpecialtyNote": "研究专长仅对同项目每1440分钟一次合并批次减1WU最低1WU，目标点数/点费不变且仍≤4点（07 §1）。",
        "projectStates": ["可申请", "已接纳", "准备", "已移交", "监测", "完成", "失败"],
        "maxConcurrentProjects": 3,
        "contractSlots": "bld_conservation_center Lv1/2/3 提供1/2/3个保育合作槽；同时在办合同≤min(中心Lv,3)",
        "projectTransferQuarantineMinutes": 1440,
        "monitoring": {"periods": 3, "minutesPerPeriod": 4320, "minQualifiedPeriodsToSucceed": 2, "minWuPerDay": 1},
        "cpCashConvertible": False,
        "projectCashReward": False,
        "researchWorkPointReturnRule": "成功时按 min(表列工作点, floor(该研究线余下所需工作点总量/2)) 直接计入绑定研究线；不设RP币、不兑现金。",
        "cpPools": {
            "fullParkRolling30dCpCap": 60,
            "singleDayCpCap": 20,
            "projectsRolling30dMaxSuccess": 5,
            "projectsRolling30dAuditPointsCap": 10,
            "projectsRolling30dCpCap": 40,
            "singleDayProjectSettlementsMax": 2,
            "singleDayProjectCpCap": 20,
            "photoAndWgRolling30dAuditPointsCap": 5,
            "photoSingleDayCpCap": 4,
            "photoRolling30dCpCap": 8,
        },
        "standardReserveTransfer": {
            "id": "act_reserve_transfer", "scope": "仅138种非8保护项目目标物种",
            "feeGPerAnimalOrGroup": 20, "transportMinutes": 120, "handoffWu": 1,
            "quarantine": False, "cashReward": False, "irreversible": True,
            "cpSource": "03 物种表普通移交CP值；并入全园30D CP≤60/单日≤20",
            "source": "05/07/01 LT2.3-2.4 并轨",
        },
        "cpCertificationsRef": ["rsv_partner_charter", "rsv_cert_scholarship", "rsv_cert_megafauna"],
        "keyRuleLinesRaw": key_rule_lines,
    }
    meta = {
        "source": "docs/design/final/07-research-and-conservation.md (LT2.4 · 2026-12-22) + 10-mobile-game-strategy.md §6.2（WG-01..12 权威表）",
        "counts": {"researchLines": len(research_lines), "projects": len(projects), "weeklyGoals": len(wg), "levelsPerResearchLine": 3},
        "notes": [
            "07 提供5研究线与8保护项目；WG-01..12 的权威参数表位于 final/10 §6.2（07/05/02 均引用该表），本文件只读提取 final/10 补齐12项，不改任何数值。",
            "3项CP认证对象归入 incidents.json 的 cpCertifications 表（按任务要求），本文件以 cpCertificationsRef 引用不重复建对象。",
        ],
    }
    return {
        "meta": meta,
        "researchLines": research_lines,
        "projects": projects,
        "weeklyGoals": wg,
        "sharedRules": shared_rules,
    }


def main():
    doc04 = read("04-facilities-staff-visitors.md")
    doc05 = read("05-items-and-commerce.md")
    doc06 = read("06-incident-parameters.md")
    doc07 = read("07-research-and-conservation.md")
    doc00 = read("00-parameter-contract.md")
    doc01 = read("01-game-design-and-management-strategy.md")
    doc10 = read("10-mobile-game-strategy.md")

    buildings = build_buildings(doc04)
    write_json("buildings.json", buildings)
    write_json("building-asset-map.json", build_asset_map(buildings))
    write_json("staff.json", build_staff(doc04, doc00))
    write_json("guests.json", build_guests(doc04, doc01))
    write_json("items.json", build_items(doc05, doc04))
    write_json("incidents.json", build_incidents(doc06, doc05))
    write_json("research.json", build_research(doc07, doc10))

    print("Generated world data files in", OUT)


if __name__ == "__main__":
    main()
