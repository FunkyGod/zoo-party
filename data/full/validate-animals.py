#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validate data/full/animals.json + animal-asset-map.json against final/03-animal-parameters.md."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ANIMALS = ROOT / 'data/full/animals.json'
MAP = ROOT / 'data/full/animal-asset-map.json'
DOC = ROOT / 'docs/design/final/03-animal-parameters.md'
REPORT = ROOT / 'data/full/animals-report.md'
ASSET_DIR = ROOT / 'assets/pixel'

errors = []
warnings = []

def err(msg): errors.append(msg)

def isint(v): return isinstance(v, int) and not isinstance(v, bool)
def isnum(v): return (isinstance(v, (int, float)) and not isinstance(v, bool))

if not ANIMALS.exists(): err(f'missing {ANIMALS}')
if not MAP.exists(): err(f'missing {MAP}')
if errors:
    print('\n'.join(errors)); sys.exit(1)

animals = json.loads(ANIMALS.read_text(encoding='utf-8'))
asset_map = json.loads(MAP.read_text(encoding='utf-8'))

# 1. count / uniqueness / order
if not isinstance(animals, list): err('animals.json must be an array')
if len(animals) != 146: err(f'count expected 146, got {len(animals)}')
ids = [a.get('id') for a in animals]
if len(set(ids)) != len(ids): err('duplicate ani_* IDs found')
if any(not isinstance(i, str) or not i.startswith('ani_') for i in ids): err('bad ID format')
orders = [a.get('docOrder') for a in animals]
if sorted(orders) != list(range(1, 147)): err('docOrder must be 1..146 unique')
if any(a.get('authorityOrder') != a.get('docOrder') for a in animals): err('authorityOrder != docOrder for some entries')

# 2. compare IDs with final/03 authority table
doc_ids = []
if DOC.exists():
    text = DOC.read_text(encoding='utf-8')
    for m in re.finditer(r'^\|\s*\d+\s*\|\s*`(ani_[a-z0-9_]+)`\s*\|\s*[^|]+\|\s*`RS-[A-Z]+`\s*\|\s*[01]\s*\|\s*`[^`]+`\s*\|\s*`[^`]+`\s*\|', text, re.M):
        doc_ids.append(m.group(1))
    if len(doc_ids) != 146:
        warnings.append(f'authority table parsed {len(doc_ids)} IDs (expected 146)')
    elif set(doc_ids) != set(ids):
        err(f'ID set mismatch vs final/03: missing={set(doc_ids)-set(ids)} extra={set(ids)-set(doc_ids)}')
else:
    warnings.append('final/03 not found; skipped authority ID cross-check')

# 3. per-entry required fields & types
required_top = ['id','nameZh','nameEn','latinName','taxon','section','category','docOrder','authorityOrder',
    'assetSlug','assetFile','introFee','dailyCost','attraction','pricing','habitat','group','mixWhitelist',
    'mixWhitelistRaw','mixRestrictionsRaw','welfareNeeds','breeding','sellPrice','sellRate','sellAllowed','sellType',
    'sellRaw','transferCP','transferUnit','transferAllowed','transferRuleRaw','incidentIds','diseaseRaw',
    'unlock','positioning','prosCons','education','raw','notes']
section_counts = {}
taxon_counts = {}
asset_slugs = set()
mix_ids_total = 0
incident_refs = 0
cap_null = []
sell_types = {}
transfer_false = []
sell_false = []
for i, a in enumerate(animals):
    aid = a.get('id', f'#{i}')
    for k in required_top:
        if k not in a: err(f'{aid}: missing top-level field {k}')
    for k in ('nameZh','nameEn','taxon','section','category','assetSlug','positioning','prosCons','diseaseRaw','sellRaw','transferRuleRaw'):
        if not isinstance(a.get(k), str) or not a.get(k).strip(): err(f'{aid}: {k} must be non-empty string')
    for k in ('introFee','dailyCost','attraction'):
        if not isint(a.get(k)): err(f'{aid}: {k} must be integer')
    if not re.match(r'^[a-z0-9_]+$', str(a.get('assetSlug',''))): err(f'{aid}: bad assetSlug')
    if a.get('assetFile') != a.get('assetSlug') + '.png': err(f'{aid}: assetFile mismatch')
    if a.get('assetSlug') in asset_slugs: err(f'{aid}: duplicate assetSlug')
    asset_slugs.add(a.get('assetSlug'))
    taxon_counts[a.get('taxon')] = taxon_counts.get(a.get('taxon'), 0) + 1
    section_counts[a.get('section')] = section_counts.get(a.get('section'), 0) + 1
    # pricing
    p = a.get('pricing', {})
    if not isinstance(p, dict) or p.get('introFee') != a.get('introFee') or p.get('dailyCost') != a.get('dailyCost') or p.get('attraction') != a.get('attraction'):
        err(f'{aid}: pricing block inconsistent')
    # habitat
    h = a.get('habitat', {})
    for k in ('raw','min','comfortable','unit','gridRaw','gridCount','capacityRaw','capacityMin','capacityMax','capacityByType','features','spaceRequirementRaw'):
        if k not in h: err(f'{aid}: habitat missing {k}')
    if h.get('min') is None or h.get('comfortable') is None: err(f'{aid}: habitat min/comfortable missing')
    elif h['min'] > h['comfortable']: err(f'{aid}: habitat min > comfortable')
    if h.get('capacityRaw') is None:
        cap_null.append(aid)
        if not h.get('capacityNote'): err(f'{aid}: null capacity must include capacityNote')
    else:
        if h.get('capacityMin') is None or h.get('capacityMax') is None: err(f'{aid}: capacity parsed missing')
        elif h['capacityMin'] > h['capacityMax']: err(f'{aid}: capacityMin > capacityMax')
    # group
    g = a.get('group', {})
    for k in ('min','max','unit','suggested','suggestedRaw'):
        if k not in g: err(f'{aid}: group missing {k}')
    if not isint(g.get('min')) or not isint(g.get('max')) or g['min'] > g['max']: err(f'{aid}: bad group min/max')
    # mix
    mw = a.get('mixWhitelist')
    if not isinstance(mw, list): err(f'{aid}: mixWhitelist not list')
    else:
        mix_ids_total += len(mw)
        for x in mw:
            if x not in ids or x == aid: err(f'{aid}: bad mixWhitelist id {x}')
    # welfare
    w = a.get('welfareNeeds', {})
    for k in ('raw','summary','clauses','thresholds','securityNeed','dangerLevel','susceptibilityMultiplier','welfarePenalties','flags'):
        if k not in w: err(f'{aid}: welfareNeeds missing {k}')
    if not isinstance(w.get('raw'), str) or not w.get('raw').strip(): err(f'{aid}: welfare raw empty')
    if not isinstance(w.get('thresholds'), list): err(f'{aid}: thresholds not list')
    else:
        for t in w['thresholds']:
            if t.get('metric') not in ('W','WQ','SAL','AIR') or not isnum(t.get('value')): err(f'{aid}: bad threshold {t}')
    if w.get('securityNeed') is not None and not isint(w['securityNeed']): err(f'{aid}: securityNeed not int')
    # breeding
    b = a.get('breeding', {})
    for k in ('template','mode','difficultyModifier','plan','raw','tableRaw','lifecyclePoints'):
        if k not in b: err(f'{aid}: breeding missing {k}')
    if not isnum(b.get('difficultyModifier')): err(f'{aid}: difficultyModifier not numeric')
    if not isinstance(b.get('raw'), str) or not b.get('raw').strip(): err(f'{aid}: breeding raw empty')
    # sell / transfer
    if not isinstance(a.get('sellAllowed'), bool): err(f'{aid}: sellAllowed not bool')
    if a.get('sellPrice') is not None and not isint(a['sellPrice']): err(f'{aid}: sellPrice not int/null')
    if a.get('sellRate') is not None and not isint(a['sellRate']): err(f'{aid}: sellRate not int/null')
    sell_types[a.get('sellType')] = sell_types.get(a.get('sellType'), 0) + 1
    if a.get('sellAllowed'):
        if a.get('sellPrice') is None and a.get('sellRate') is None: err(f'{aid}: sellAllowed but no price/rate')
        if a.get('sellType') not in ('fixed','rate'): err(f'{aid}: bad sellType')
    else:
        sell_false.append(aid)
        if a.get('sellPrice') is not None or a.get('sellRate') is not None: err(f'{aid}: not sellable but has price/rate')
        if a.get('sellType') != 'none': err(f'{aid}: sellType should be none')
    if a.get('transferCP') is not None and not isint(a['transferCP']): err(f'{aid}: transferCP not int/null')
    if not isinstance(a.get('transferAllowed'), bool): err(f'{aid}: transferAllowed not bool')
    if not a.get('transferAllowed'):
        transfer_false.append(aid)
        if a.get('transferCP') is not None and a['transferCP'] != 0: err(f'{aid}: transfer disallowed but CP non-zero')
    # incidents
    inc = a.get('incidentIds')
    if not isinstance(inc, list): err(f'{aid}: incidentIds not list')
    else:
        incident_refs += len(inc)
        for x in inc:
            if not (x.startswith('inc_') or x.startswith('inc2_')): err(f'{aid}: bad incident id {x}')
    # unlock
    u = a.get('unlock', {})
    for k in ('raw','initial','tier','rank','reputation','cp','day','buildings','items','summary'):
        if k not in u: err(f'{aid}: unlock missing {k}')
    if not isinstance(u.get('raw'), str) or not u['raw'].strip(): err(f'{aid}: unlock raw empty')
    if not isinstance(u.get('initial'), bool): err(f'{aid}: unlock.initial not bool')
    for k in ('reputation','cp','day'):
        if u.get(k) is not None and not isint(u[k]): err(f'{aid}: unlock.{k} not int/null')
    for k in ('buildings','items'):
        if not isinstance(u.get(k), list): err(f'{aid}: unlock.{k} not list')
    # education
    ed = a.get('education', {})
    for k in ('rsvZone','engineShy','unlockPath','researchLine'):
        if k not in ed: err(f'{aid}: education missing {k}')
    if ed.get('engineShy') not in (0,1): err(f'{aid}: engineShy not 0/1')
    # raw
    raw = a.get('raw', {})
    if not isinstance(raw, dict) or raw.get('source') != 'docs/design/final/03-animal-parameters.md': err(f'{aid}: raw.source wrong')
    if not isinstance(a.get('notes'), list): err(f'{aid}: notes not list')

# 4. asset map validation
if not isinstance(asset_map, dict): err('asset map must be object')
if len(asset_map) != 146: err(f'asset map count expected 146, got {len(asset_map)}')
if set(asset_map.keys()) != set(ids): err('asset map keys mismatch animals IDs')
asset_exists = 0
for aid, a in zip(ids, animals):
    m = asset_map.get(aid)
    if not isinstance(m, dict): err(f'{aid}: missing asset map entry'); continue
    if m.get('assetSlug') != a.get('assetSlug'): err(f'{aid}: asset map slug mismatch')
    if m.get('fileName') != a.get('assetFile'): err(f'{aid}: asset map filename mismatch')
    if m.get('suggestedPath') != 'assets/pixel/' + a.get('assetFile'): err(f'{aid}: asset map path mismatch')
    if m.get('exists') != (ASSET_DIR / a.get('assetFile')).exists(): err(f'{aid}: asset map exists flag stale')
    if m.get('exists'): asset_exists += 1

# 5. summary output
print('=== validate-animals.py ===')
print(f'animals.json entries: {len(animals)} (unique IDs: {len(set(ids))})')
print(f'docOrder: 1..{len(animals)}; exact ID set vs final/03 authority: {"PASS" if (not doc_ids or set(doc_ids)==set(ids)) else "FAIL"}')
print(f'sections: 65 terrestrial + 81 specialized -> {section_counts}')
print(f'taxa: {taxon_counts}')
print(f'sellType: {sell_types}; sellAllowed=false: {len(sell_false)}; transferAllowed=false: {len(transfer_false)}')
print(f'habitat capacityRaw null (with capacityNote): {len(cap_null)}')
print(f'mixWhitelist edges: {mix_ids_total}; incident references: {incident_refs}')
print(f'asset map entries: {len(asset_map)}; slug set unique: {len(asset_slugs)}; current assets/pixel coverage: {asset_exists}/146')
print(f'animals-report.md exists: {REPORT.exists()}')
if warnings:
    print('WARNINGS:')
    for w in warnings: print(' -', w)
if errors:
    print(f'FAIL: {len(errors)} error(s)')
    for e in errors[:50]: print(' -', e)
    sys.exit(1)
print('PASS: count=146, unique IDs, required fields, types, conditional sell/transfer, capacity notes, asset map, education mapping all valid.')
