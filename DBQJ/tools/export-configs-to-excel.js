// 导出 configs/*.json 到 Excel
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const ROOT = path.resolve(__dirname, '..');
const CONFIG_DIR = path.join(ROOT, 'configs');
const OUTPUT = path.join(ROOT, 'configs.xlsx');

function readJSON(file) {
  const full = path.join(CONFIG_DIR, file);
  if (!fs.existsSync(full)) {
    console.warn(`缺少文件: ${full}`);
    return null;
  }
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

function toSheetMaps(data) {
  const rows = [['id', 'name', 'gridSize', 'backgroundColor', 'gridColor', 'decor_json']];
  (data.maps || []).forEach(m => {
    rows.push([
      m.id, m.name, m.gridSize, m.backgroundColor, m.gridColor,
      JSON.stringify(m.decor || [])
    ]);
  });
  return XLSX.utils.aoa_to_sheet(rows);
}

function toSheetEnemies(data) {
  const rows = [['templateKey', 'type', 'name', 'count']];
  const t = data.templates || {};
  Object.keys(t).forEach(k => {
    rows.push([k, t[k].type, t[k].name, t[k].count ?? '']);
  });
  return XLSX.utils.aoa_to_sheet(rows);
}

function toSheetLevels(data) {
  const rows = [['id', 'name', 'mapId', 'player_units_json', 'enemies_json']];
  (data.levels || []).forEach(lv => {
    rows.push([
      lv.id, lv.name, lv.mapId,
      JSON.stringify((lv.player && lv.player.units) || []),
      JSON.stringify(lv.enemies || [])
    ]);
  });
  return XLSX.utils.aoa_to_sheet(rows);
}

function main() {
  const wb = XLSX.utils.book_new();
  const maps = readJSON('maps.json');
  const enemies = readJSON('enemies.json');
  const levels = readJSON('levels.json');
  if (maps) XLSX.utils.book_append_sheet(wb, toSheetMaps(maps), 'maps');
  if (enemies) XLSX.utils.book_append_sheet(wb, toSheetEnemies(enemies), 'enemies');
  if (levels) XLSX.utils.book_append_sheet(wb, toSheetLevels(levels), 'levels');
  XLSX.writeFile(wb, OUTPUT);
  console.log('已导出:', OUTPUT);
}

main();

