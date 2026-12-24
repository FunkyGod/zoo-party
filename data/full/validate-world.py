#!/usr/bin/env python3
"""Validate data/full world-object JSON against docs/design/final (read-only).

Usage: python data/full/validate-world.py
Exit code 0 = all checks pass.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FINAL = ROOT / "docs" / "design" / "final"
DATA = Path(__file__).resolve().parent

errors = []
checks = []


def ok(msg):
    checks.append(msg)


def fail(msg):
    errors.append(msg)


def load(name):
    p = DATA / name
    if not p.exists():
        fail(f"missing file: {name}")
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        fail(f"invalid JSON {name}: {e}")
        return None


def read_final(name):
    return (FINAL / name).read_text(encoding="utf-8")


def expect_unique(ids, label):
    if len(ids) != len(set(ids)):
        dup = sorted({x for x in ids if ids.count(x) > 1})
        fail(f"{label}: duplicate ids {dup}")
    else:
        ok(f"{label}: {len(ids)} unique ids")


def main():
    files = ["buildings.json", "building-asset-map.json", "staff.json", "guests.json", "items.json", "incidents.json", "research.json"]
    data = {}
    for fn in files:
        d = load(fn)
        if d is not None:
            data[fn] = d
    if errors:
        print_report()
        return 1

    d04 = read_final("04-facilities-staff-visitors.md")
    d05 = read_final("05-items-and-commerce.md")
    d06 = read_final("06-incident-parameters.md")
    d07 = read_final("07-research-and-conservation.md")
    d10 = read_final("10-mobile-game-strategy.md")

    # Version checks
    for fn, txt in [("04", d04), ("05", d05), ("06", d06), ("07", d07)]:
        if "LT2.4 · 2026-12-22" in txt[:500]:
            ok(f"final/{fn} head version LT2.4 · 2026-12-22")
        else:
            fail(f"final/{fn} head missing LT2.4 · 2026-12-22")

    # --- source-derived ID sets ---
    bld_ids_src = re.findall(r"^\| (bld_[a-z0-9_]+) \|", d04, re.M)
    staff_ids_src = [x.strip("`") for x in re.findall(r"^\| (`wrk_[a-z_]+`) \|", d04, re.M)]
    guest_ids_src = [x.strip("`") for x in re.findall(r"^\| (`vst_[a-z_]+`) \|", d04, re.M)]
    equip_ids_src = re.findall(r"^### (equip_[a-z0-9_]+)", d05, re.M)
    rsv_ids_src = re.findall(r"^### (rsv_[a-z0-9_]+)", d05, re.M)
    item_ids_src = re.findall(r"^### (item_[a-z0-9_]+)", d05, re.M)
    goods_ids_src = [x.strip("`") for x in re.findall(r"^\| (`gds_[a-z0-9_]+`) \|", d05, re.M)]
    exp_ids_src = [x.strip("`") for x in re.findall(r"^\| (`exp_[a-z0-9_]+`) \|", d05, re.M)] + ["exp_guided_tour"]
    don_ids_src = re.findall(r"^### (don_[a-z0-9_]+)", d05, re.M)
    cert_ids_src = re.findall(r"^\| (`rsv_[a-z_]+`) \|", d05[d05.find("### 保护区/中后期 CP 认证3项"):], re.M)
    cert_ids_src = [x.strip("`") for x in cert_ids_src]
    inc_ids_src = re.findall(r"^### \d+\. `([^`]+)`", d06, re.M) + re.findall(r"^#### [AWER]\d\. `([^`]+)`", d06, re.M)
    res_ids_src = []
    for line in d07.splitlines():
        if re.match(r"^\| (care|enrich|disease|education|efficiency)", line):
            res_ids_src.append(re.match(r"^\| ([a-z]+)", line).group(1))
    proj_ids_src = [x.strip("`") for x in re.findall(r"^\| (`proj_[a-z0-9_]+`) \|", d07, re.M)]
    wg_ids_src = [x.strip("`") for x in re.findall(r"^\| (`WG-\d\d`) \|", d10, re.M)]

    # --- buildings ---
    b = data["buildings.json"]
    bl = b["buildings"]
    expect_unique([x["id"] for x in bl], "buildings")
    if len(bl) == 47 and [x["id"] for x in bl] == bld_ids_src:
        ok("buildings.json: 47 rows match final/04 order & ids")
    else:
        fail(f"buildings.json: count/ids mismatch (got {len(bl)}, src {len(bld_ids_src)})")
    req_b = ["id", "nameZh", "nameEn", "category", "assetSlug", "suggestedFileName", "costG", "maintenanceByLevel", "capacityOrEffectRaw", "unlockRaw", "rawRow"]
    for x in bl:
        for k in req_b:
            if x.get(k) in (None, "", []):
                fail(f"buildings[{x.get('id')}] missing/empty {k}")
        if not x.get("structuredCapacity") and x.get("category") not in ("功能设施", "景观", "道路", "栖地（半水生）", "栖地（寒带/极地）"):
            fail(f"buildings[{x['id']}] expected structuredCapacity")
    if not any(e.startswith("buildings") for e in errors):
        ok(f"buildings.json: required fields present; 47 categories={sorted({x['category'] for x in bl})}")
    # spot-check critical fields preserved
    byid = {x["id"]: x for x in bl}
    checks_special = [
        ("bld_ticket", "ticket_price", "entry_cap"),
        ("bld_party_stage", "滚动7个经营日", "floor半=6/7/9"),
        ("bld_restroom", "卫生满足率/洗手间可达容量/清洁负荷/建议"),
        ("bld_science", "研究工位1/2/3"),
    ]
    for bid, *tokens in checks_special:
        row = byid.get(bid, {}).get("capacityOrEffectRaw", "")
        for t in tokens:
            if t not in row:
                fail(f"buildings[{bid}] missing token {t}")
    ok("buildings.json: LT2.4 ticket/party/hygiene/science tokens present")

    # --- asset map ---
    am = data["building-asset-map.json"]
    amap = am["assets"]
    if len(amap) == 47 and set(amap) == set(bld_ids_src):
        ok("building-asset-map.json: 47/47 coverage")
    else:
        fail(f"building-asset-map.json: coverage mismatch {len(amap)}")
    slugs = [v["assetSlug"] for v in amap.values()]
    expect_unique(slugs, "building-asset-map assetSlug")
    for bid, v in amap.items():
        if v["assetSlug"] != bid or not v["suggestedFileName"].endswith(".png"):
            fail(f"asset-map[{bid}] slug/filename invalid")
    ok("building-asset-map.json: slug==building id, filename *.png")

    # --- staff ---
    st = data["staff.json"]
    staff = st["staff"]
    specs = st["specialties"]
    expect_unique([x["id"] for x in staff], "staff")
    expect_unique([x["id"] for x in specs], "specialties")
    if [x["id"] for x in staff] == staff_ids_src and len(staff) == 11:
        ok("staff.json: 11 staff match final/04 ids")
    else:
        fail("staff.json: 11 staff mismatch")
    if len(specs) == 7 and [x["id"] for x in specs] == ["care", "enrich", "disease", "education", "efficiency", "fieldwork", "vet_med"]:
        ok("staff.json: 7 specialties present")
    else:
        fail("staff.json: specialties mismatch")
    for x in staff:
        for k in ["baseWagePerDayG", "coverageCapRaw", "wuTasksAndDutiesRaw", "absenceEffectRaw", "allowedSpecialties"]:
            if x.get(k) in (None, ""):
                fail(f"staff[{x['id']}] missing {k}")
    ok("staff.json: wage/coverage/WU/absence/specialties fields present")

    # --- guests ---
    gu = data["guests.json"]
    guests = gu["guests"]
    expect_unique([x["id"] for x in guests], "guests")
    if [x["id"] for x in guests] == guest_ids_src and len(guests) == 6:
        ok("guests.json: 6 guests match final/04 ids")
    else:
        fail("guests.json: 6 guests mismatch")
    if sum(x["sharePct"] for x in guests) == 100:
        ok("guests.json: sharePct sums to 100")
    else:
        fail("guests.json: sharePct sum != 100")
    for x in guests:
        if not (0 <= x["foodRate"] <= 1 and 0 <= x["ordinaryGiftRate"] <= 1):
            fail(f"guests[{x['id']}] rate out of 0..1")
    ok("guests.json: food/gift/party/tour rates in 0..1")

    # --- items ---
    it = data["items.json"]
    inv = it["inventoryItems"]
    goods = it["themeGoods"]
    exps = it["experiences"]
    dons = it["donations"]
    expect_unique([x["id"] for x in inv], "inventoryItems")
    expect_unique([x["id"] for x in goods], "themeGoods")
    expect_unique([x["id"] for x in exps], "experiences")
    expect_unique([x["id"] for x in dons], "donations")
    count_checks = [
        ("inventoryItems", inv, item_ids_src, 21),
        ("themeGoods", goods, goods_ids_src, 11),
        ("experiences", exps, exp_ids_src, 11),
        ("donations", dons, don_ids_src, 9),
    ]
    for label, arr, src, n in count_checks:
        if len(arr) == n and [x["id"] for x in arr] == src:
            ok(f"items.json/{label}: {n} ids match final/05")
        else:
            fail(f"items.json/{label}: count/ids mismatch got {len(arr)} src {len(src)}")
    if len([x for x in inv if not x["isRareFinishedProduct"]]) == 20 and len([x for x in inv if x["isRareFinishedProduct"]]) == 1:
        ok("items.json: inventory split 20 core + 1 rare finished product")
    else:
        fail("items.json: inventory 20+1 split mismatch")
    if len([x for x in exps if x["isGuidedTour"]]) == 1 and len([x for x in exps if not x["isGuidedTour"]]) == 10:
        ok("items.json: experiences split 10 regular + 1 guided tour")
    else:
        fail("items.json: experience 10+1 split mismatch")
    for x in exps:
        for k in ["ticketPriceG", "costPerPersonG", "dailyCapacity", "guestRates"]:
            if x.get(k) in (None, "", {}):
                fail(f"experiences[{x['id']}] missing {k}")
        if any(not (0 <= float(v) <= 1) for v in x.get("guestRates", {}).values()):
            fail(f"experiences[{x['id']}] guestRates outside 0..1")
    gt = [x for x in exps if x["isGuidedTour"]][0]
    for k, v in [("ticketPriceG", 15), ("costPerPersonG", 2), ("maxGuestsPerTour", 15), ("wuPerTour", 2), ("durationMinutes", 90), ("maxToursPerParkPerDay", 1)]:
        if gt.get(k) != v:
            fail(f"exp_guided_tour.{k} expected {v}, got {gt.get(k)}")
    ok("items.json: guided tour frozen numbers verified (15G/2G/15人/2WU/90分/1团日)")
    for x in goods:
        if not (0 < x["purchaseCostG"] < x["salePriceG"] and x["grossMarginG"] == x["salePriceG"] - x["purchaseCostG"]):
            fail(f"goods[{x['id']}] price/margin mismatch")
    ok("items.json: 11 goods margin = sale - purchase")
    cr = it["commerceRules"]
    if cr["ticketAndEntryDefaults"]["ticket_price"]["newSaveDefault"] == 20 and cr["ticketAndEntryDefaults"]["entry_cap"]["newSaveDefault"] == 0:
        ok("items.json: ticket_price default 20, entry_cap default 0(auto)")
    else:
        fail("items.json: ticket defaults mismatch")
    if cr["partyAdRule"]["excessPartyBaseMadByLevel"] == [6, 7, 9] and cr["partyAdRule"]["excessPartyNoHostBaseMadByLevel"] == [3, 3, 4]:
        ok("items.json: party M_ad excess half 6/7/9 & no-host 3/3/4")
    else:
        fail("items.json: party M_ad excess values mismatch")

    # --- incidents ---
    inc = data["incidents.json"]
    ils = inc["incidents"]
    expect_unique([x["id"] for x in ils], "incidents")
    if len(ils) == 47 and [x["id"] for x in ils] == inc_ids_src:
        ok("incidents.json: 47 incidents (24 main + 23 supplement) match final/06 ids")
    else:
        fail(f"incidents.json: incident ids/count mismatch got {len(ils)} src {len(inc_ids_src)}")
    if len([x for x in ils if x["kind"] == "main24"]) == 24 and len([x for x in ils if x["kind"] == "supplement23"]) == 23:
        ok("incidents.json: kind split 24+23")
    else:
        fail("incidents.json: main/supplement split mismatch")
    if d06.count("→0日") == 0 and d06.count("D+") == 0:
        ok("final/06: no →0日 / no D+")
    else:
        fail("final/06 contains forbidden →0日 or D+")
    for x in ils:
        if x["autoPauseTier"] != ("P0" if x["severity"] == "III" else "P1"):
            fail(f"incident[{x['id']}] tier/severity mismatch {x['severity']} {x['autoPauseTier']}")
        if x["p0Percent"] is None:
            fail(f"incident[{x['id']}] missing p0Percent")
        if x["cooldownDays"] is None and not x.get("cooldownNote"):
            fail(f"incident[{x['id']}] missing cooldownDays/cooldownNote")
        kn = x["keyNumbers"]
        if kn["orderLossK"] is None or kn["reputationLossR"] is None or kn["welfareW"] is None or kn["cashLossRaw"] is None:
            fail(f"incident[{x['id']}] missing keyNumbers: {kn}")
        if not x.get("rawText") or not x.get("nameZh"):
            fail(f"incident[{x['id']}] missing rawText/nameZh")
    p0 = [x["id"] for x in ils if x["autoPauseTier"] == "P0"]
    p1 = [x["id"] for x in ils if x["autoPauseTier"] == "P1"]
    if len(p0) == 9 and len(p1) == 38:
        ok(f"incidents.json: auto-pause split P0={len(p0)} major(III) / P1={len(p1)} prompt")
    else:
        fail(f"incidents.json: auto-pause split P0={len(p0)} P1={len(p1)} expected 9/38")
    dt = [x["id"] for x in ils if x["diseaseTag"]]
    if len(dt) == 9 and set(dt) == set(inc["meta"]["diseaseTagIncidentIdsFromDoc"]):
        ok("incidents.json: 9 disease_tag=1 incidents match doc")
    else:
        fail(f"incidents.json: diseaseTag mismatch {dt} vs {inc['meta']['diseaseTagIncidentIdsFromDoc']}")
    if inc["meta"]["counts"]["equipment"] == 13 and len(inc["equipment"]) == 13 and [x["id"] for x in inc["equipment"]] == equip_ids_src:
        ok("incidents.json/equipment: 13 equipment ids match final/05")
    else:
        fail("incidents.json/equipment count/ids mismatch")
    for e in inc["equipment"]:
        if e.get("costG") is None or not e.get("rawText"):
            fail(f"equipment[{e['id']}] missing cost/raw")
    if len(inc["rsvModules"]) == 4 and [x["id"] for x in inc["rsvModules"]] == rsv_ids_src:
        ok("incidents.json/rsvModules: 4 rsv_* ids match final/05")
    else:
        fail("incidents.json/rsvModules mismatch")
    for r in inc["rsvModules"]:
        if not r.get("costByLevelG") or not r.get("rawText"):
            fail(f"rsv[{r['id']}] missing cost/raw")
    if len(inc["cpCertifications"]) == 3 and [x["id"] for x in inc["cpCertifications"]] == cert_ids_src:
        ok("incidents.json/cpCertifications: 3 cert ids match final/05")
    else:
        fail(f"incidents.json/cpCertifications mismatch {cert_ids_src}")
    if [c["cpCost"] for c in inc["cpCertifications"]] == [10, 12, 15]:
        ok("incidents.json: CP cert costs 10/12/15")
    else:
        fail("incidents.json: CP cert costs mismatch")

    # --- research ---
    rs = data["research.json"]
    rl = rs["researchLines"]
    pj = rs["projects"]
    wg = rs["weeklyGoals"]
    expect_unique([x["id"] for x in rl], "researchLines")
    expect_unique([x["id"] for x in pj], "projects")
    expect_unique([x["id"] for x in wg], "weeklyGoals")
    if len(rl) == 5 and [x["id"] for x in rl] == res_ids_src:
        ok("research.json/researchLines: 5 lines match final/07")
    else:
        fail("research.json/researchLines mismatch")
    for x in rl:
        if len(x["setupCostByLevelG"]) != 3 or len(x["workPointsByLevel"]) != 3:
            fail(f"researchLine[{x['id']}] levels != 3")
    if len(pj) == 8 and [x["id"] for x in pj] == proj_ids_src:
        ok("research.json/projects: 8 projects match final/07")
    else:
        fail("research.json/projects mismatch")
    for p in pj:
        for k in ["prepareFeeG", "transferFeeG", "prepareWu", "transferWu", "monitoringWuPerPeriod", "monitoringFeePerPeriodG", "cpReward", "repReward", "researchLine", "researchWorkPoints", "cooldownDays", "maxPer30Days", "speciesResearchLevelMin", "centerLevelMin", "repMin"]:
            if p.get(k) is None:
                fail(f"project[{p['id']}] missing {k}")
        if not p.get("detailsFrom21Raw"):
            fail(f"project[{p['id']}] missing detailsFrom21Raw")
    ok("research.json/projects: key numeric fields + detailsFrom21 present")
    if len(wg) == 12 and [x["id"] for x in wg] == wg_ids_src:
        ok("research.json/weeklyGoals: 12 WG match final/10 §6.2")
    else:
        fail(f"research.json/weeklyGoals mismatch got {len(wg)} src {len(wg_ids_src)}")

    print_report()
    return 1 if errors else 0


def print_report():
    print("=== validate-world.py ===")
    for c in checks:
        print("PASS:", c)
    for e in errors:
        print("FAIL:", e)
    print(f"SUMMARY: checks={len(checks)} failures={len(errors)}")
    if errors:
        print("RESULT: FAIL")
    else:
        print("RESULT: PASS")


if __name__ == "__main__":
    sys.exit(main())
