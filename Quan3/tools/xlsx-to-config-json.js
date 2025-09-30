#!/usr/bin/env node
/*
  Usage:
    node Quan3/tools/xlsx-to-config-json.js Quan3/configs/split Quan3/configs/config.json

  Reads Excel files from the split directory (Texts.xlsx, Locations.xlsx)
  and emits a runtime config.json compatible with the game's JSON loader.
*/
const fs = require('fs');
const path = require('path');
let XLSX;
try {
  XLSX = require('xlsx');
} catch (e) {
  console.error('[xlsx-to-config-json] 请先安装依赖: npm i -D xlsx');
  process.exit(1);
}

function readSheet(wb, name) {
  const sh = wb.Sheets[name] || wb.Sheets[wb.SheetNames[0]];
  if (!sh) return [];
  return XLSX.utils.sheet_to_json(sh, { defval: '' });
}

function toBool(v) {
  const s = String(v).trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes';
}

function loadTexts(splitDir) {
  const f = path.join(splitDir, 'Texts.xlsx');
  if (!fs.existsSync(f)) return new Map();
  const wb = XLSX.readFile(f);
  const rows = readSheet(wb, 'Texts');
  const m = new Map();
  // 支持两种格式：
  // 1) 简洁列: key, zh, en
  // 2) 行式列: table,id,field,value,lang
  if (rows.length && 'key' in rows[0]) {
    for (const r of rows) {
      const key = String(r.key || '').trim();
      if (!key) continue;
      const zh = (r.zh != null ? String(r.zh) : '').trim();
      if (zh) m.set(key, zh);
    }
  } else if (rows.length && 'field' in rows[0]) {
    for (const r of rows) {
      if (String(r.table).trim() !== 'Texts') continue;
      if (String(r.field).trim() !== 'value') continue;
      if (r.lang && String(r.lang).trim() !== 'zh') continue;
      const keyRow = rows.find(rr => String(rr.table).trim() === 'Texts' && String(rr.id).trim() === String(r.id).trim() && String(rr.field).trim() === 'key');
      const key = keyRow ? String(keyRow.value).trim() : String(r.id).trim();
      const val = String(r.value || '').trim();
      if (key && val) m.set(key, val);
    }
  }
  return m;
}

function loadLocations(splitDir) {
  const f = path.join(splitDir, 'Locations.xlsx');
  if (!fs.existsSync(f)) return [];
  const wb = XLSX.readFile(f);
  const rows = readSheet(wb, 'Locations');
  const out = [];
  if (!rows.length) return out;
  // 1) 简洁宽表：每行是一条地点记录
  if ('id' in rows[0]) {
    for (const r of rows) {
      const id = String(r.id || '').trim();
      if (!id) continue;
      const loc = {
        id,
        nameKey: String(r.nameKey || r.namekey || r.name_key || r.name || '').trim(),
        x: Number(r.x || 0),
        y: Number(r.y || 0),
        type: String(r.type || 'Village').trim(),
        relation: String(r.relation || 'Neutral').trim(),
      };
      if (r.captureDropTableId) loc.captureDropTableId = String(r.captureDropTableId).trim();
      if (r.sackDropTableId) loc.sackDropTableId = String(r.sackDropTableId).trim();
      if (r.destroyDropTableId) loc.destroyDropTableId = String(r.destroyDropTableId).trim();
      out.push(loc);
    }
    return out;
  }
  // 2) 行式长表：列有 field/value，每行是一条字段
  if ('field' in rows[0]) {
    const alias = new Map([
      ['nameKey','nameKey'], ['x','x'], ['y','y'],
      ['type','type'], ['relation','relation'],
      ['captureDropTableId','captureDropTableId'],
      ['sackDropTableId','sackDropTableId'],
      ['destroyDropTableId','destroyDropTableId']
    ]);
    const locMap = new Map();
    for (const r of rows) {
      const table = String(r.table || '').trim();
      if (table && table !== 'Locations') continue;
      const id = String(r.id || '').trim();
      const field = String(r.field || '').trim();
      if (!id) continue;
      if (!locMap.has(id)) locMap.set(id, { id });
      const loc = locMap.get(id);
      const f = alias.get(field);
      if (!f) continue;
      if (f === 'x' || f === 'y') loc[f] = Number(r.value || 0);
      else loc[f] = String(r.value || '').trim();
    }
    for (const [,loc] of locMap) {
      loc.nameKey = loc.nameKey || '';
      loc.x = Number(loc.x || 0);
      loc.y = Number(loc.y || 0);
      loc.type = String(loc.type || 'Village');
      loc.relation = String(loc.relation || 'Neutral');
      out.push(loc);
    }
    return out;
  }
  return out;
}

function main() {
  const splitDir = process.argv[2] || 'Quan3/configs/split';
  const outFile = process.argv[3] || 'Quan3/configs/config.json';
  if (!fs.existsSync(splitDir)) {
    console.error('[xlsx-to-config-json] 找不到目录:', splitDir);
    process.exit(1);
  }
  const texts = loadTexts(splitDir);
  const locations = loadLocations(splitDir);

  // 其余表：若存在则按“宽表”读取
  const loadWide = (file, sheet, mapRow) => {
    const p = path.join(splitDir, file);
    if (!fs.existsSync(p)) return [];
    const wb = XLSX.readFile(p);
    const rows = readSheet(wb, sheet);
    const out = [];
    for (const r of rows) out.push(mapRow(r));
    return out.filter(Boolean);
  };

  const battles = loadWide('Battles.xlsx', 'Battles', (r) => {
    const id = String(r.id || '').trim();
    if (!id) return null;
    return {
      id,
      nameKey: String(r.nameKey || r.namekey || r.name || ''),
      width: Number(r.width || 0),
      height: Number(r.height || 0),
      maxCardsPerRound: Number(r.maxCardsPerRound || 0),
      playerAreaX: Number(r.playerAreaX || 0),
      playerAreaY: Number(r.playerAreaY || 0),
      playerAreaWidth: Number(r.playerAreaWidth || 0),
      playerAreaHeight: Number(r.playerAreaHeight || 0),
      enemyAreaX: Number(r.enemyAreaX || 0),
      enemyAreaY: Number(r.enemyAreaY || 0),
      enemyAreaWidth: Number(r.enemyAreaWidth || 0),
      enemyAreaHeight: Number(r.enemyAreaHeight || 0),
      enemyTotalPower: Number(r.enemyTotalPower || 0),
      enemyFormationCount: Number(r.enemyFormationCount || 0),
      enemyMaxPowerDiff: Number(r.enemyMaxPowerDiff || 0),
      enemyMinSinglePower: Number(r.enemyMinSinglePower || 0)
    };
  });

  const formations = loadWide('Formations.xlsx', 'Formations', (r) => {
    const id = String(r.id || '').trim();
    if (!id) return null;
    return {
      id,
      nameKey: String(r.nameKey || r.name || ''),
      shape: String(r.shape || '1100'),
      canRotate: toBool(r.canRotate),
      canMirror: toBool(r.canMirror)
    };
  });

  const units = loadWide('Units.xlsx', 'Units', (r) => {
    const id = String(r.id || '').trim();
    if (!id) return null;
    return {
      id,
      nameKey: String(r.nameKey || r.name || ''),
      attack: Number(r.attack || 0),
      hp: Number(r.hp || 0),
      speed: Number(r.speed || 0),
      race: String(r.race || ''),
      type: String(r.type || '')
    };
  });

  const cards = loadWide('Cards.xlsx', 'Cards', (r) => {
    const id = String(r.id || '').trim();
    if (!id) return null;
    return {
      id,
      nameKey: String(r.nameKey || r.name || ''),
      formationId: String(r.formationId || ''),
      unitId: String(r.unitId || '')
    };
  });

  const globalSkills = loadWide('GlobalSkills.xlsx', 'GlobalSkills', (r) => {
    const id = String(r.id || '').trim();
    if (!id) return null;
    return {
      id,
      nameKey: String(r.nameKey || r.name || ''),
      targetType: String(r.targetType || 'all'),
      effectType: String(r.effectType || 'power_boost'),
      effectValue: Number(r.effectValue || 0),
      captureRateBoost: Number(r.captureRateBoost || 0)
    };
  });

  const dropsRows = loadWide('Drops.xlsx', 'Drops', (r) => ({
    tableId: String(r.tableId || r.id || '').trim(),
    itemId: String(r.itemId || '').trim(),
    min: Number(r.min || 0),
    max: Number(r.max || 0)
  }));
  const dropTables = {}; // { tableId: [{itemId,min,max}] }
  for (const dr of dropsRows) {
    if (!dr.tableId || !dr.itemId) continue;
    if (!dropTables[dr.tableId]) dropTables[dr.tableId] = [];
    dropTables[dr.tableId].push({ itemId: dr.itemId, min: dr.min, max: dr.max });
  }

  const production = loadWide('Production.xlsx', 'Production', (r) => {
    const locationId = String(r.locationId || '').trim();
    if (!locationId) return null;
    return {
      locationId,
      resource: String(r.resource || 'gold'),
      perMinute: Number(r.perMinute || 0),
      maxStorage: Number(r.maxStorage || 0),
      activeWhenOwned: toBool(r.activeWhenOwned)
    };
  });

  const patrols = loadWide('Patrols.xlsx', 'Patrols', (r) => {
    const locationId = String(r.locationId || '').trim();
    const unitId = String(r.unitId || '').trim();
    if (!locationId || !unitId) return null;
    
    // 如果没有id字段，自动生成
    const id = String(r.id || '').trim() || `patrol_${locationId}_${unitId}`;
    
    return {
      id,
      locationId,
      unitId,
      count: Number(r.count || 1),
      maxAlive: Number(r.maxAlive || 1),
      spawnCdSec: Number(r.spawnCdSec || 120),
      spawnRadius: Number(r.spawnRadius || 6),
      aggroRadius: Number(r.aggroRadius || 5),
      leashRadius: Number(r.leashRadius || 12)
    };
  });

  const json = {
    texts: Object.fromEntries(texts),
    locations,
    battles,
    formations,
    units,
    cards,
    globalSkills,
    dropTables,
    production,
    patrols
  };
  fs.writeFileSync(outFile, JSON.stringify(json, null, 2), 'utf8');
  console.log('[xlsx-to-config-json] 已输出', outFile,
    '地点=', locations.length,
    '战场=', battles.length,
    '队形=', formations.length,
    '单位=', units.length,
    '卡牌=', cards.length,
    '技能=', globalSkills.length,
    '巡逻=', patrols.length);
}

main();


