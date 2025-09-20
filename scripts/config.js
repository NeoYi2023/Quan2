/**
 * 调兵遣将 - 配置系统
 * 提供配置文件加载与关卡/地图管理
 */

class ConfigLoader {
	static cache = new Map();

	static async loadJSON(url) {
		if (this.cache.has(url)) return this.cache.get(url);
		const response = await fetch(url, { cache: 'no-store' });
		if (!response.ok) {
			throw new Error(`加载配置失败: ${url} (${response.status})`);
		}
		const data = await response.json();
		this.cache.set(url, data);
		return data;
	}
}

class MapManager {
	static maps = new Map();

	static async initialize() {
		const data = await ConfigLoader.loadJSON('configs/maps.json');
		(data.maps || []).forEach(m => this.maps.set(m.id, m));
	}

	static getMap(mapId) {
		return this.maps.get(mapId) || null;
	}
}

class LevelManager {
	static levels = new Map();
	static initialized = false;

	static async initialize() {
		if (this.initialized) return;
		await MapManager.initialize();
		// 敌人模板可按需使用
		await ConfigLoader.loadJSON('configs/enemies.json');
		const levelData = await ConfigLoader.loadJSON('configs/levels.json');
		(levelData.levels || []).forEach(lv => this.levels.set(lv.id, lv));
		this.initialized = true;
	}

	static getLevelById(id) {
		return this.levels.get(id) || null;
	}

	static getFirstLevelId() {
		return this.levels.keys().next().value || null;
	}
}

// 导出到全局
window.ConfigLoader = ConfigLoader;
window.MapManager = MapManager;
window.LevelManager = LevelManager; 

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
    rows.push([m.id, m.name, m.gridSize, m.backgroundColor, m.gridColor, JSON.stringify(m.decor || [])]);
  });
  return XLSX.utils.aoa_to_sheet(rows);
}

function toSheetEnemies(data) {
  const rows = [['templateKey', 'type', 'name', 'count']];
  const t = data.templates || {};
  Object.keys(t).forEach(k => rows.push([k, t[k].type, t[k].name, t[k].count ?? '']));
  return XLSX.utils.aoa_to_sheet(rows);
}

function toSheetLevels(data) {
  const rows = [['id', 'name', 'mapId', 'player_units_json', 'enemies_json']];
  (data.levels || []).forEach(lv => {
    rows.push([lv.id, lv.name, lv.mapId, JSON.stringify((lv.player && lv.player.units) || []), JSON.stringify(lv.enemies || [])]);
  });
  return XLSX.utils.aoa_to_sheet(rows);
}

(function main() {
  const wb = XLSX.utils.book_new();
  const maps = readJSON('maps.json');
  const enemies = readJSON('enemies.json');
  const levels = readJSON('levels.json');
  if (maps) XLSX.utils.book_append_sheet(wb, toSheetMaps(maps), 'maps');
  if (enemies) XLSX.utils.book_append_sheet(wb, toSheetEnemies(enemies), 'enemies');
  if (levels) XLSX.utils.book_append_sheet(wb, toSheetLevels(levels), 'levels');
  XLSX.writeFile(wb, OUTPUT);
  console.log('已导出:', OUTPUT);
})(); 