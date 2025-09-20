// 配置表双向转换工具 (JSON ↔ Excel)
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const ROOT = path.resolve(__dirname, '..');
const CONFIG_DIR = path.join(ROOT, 'configs');
const EXCEL_FILE = path.join(ROOT, 'configs.xlsx');

// ===== JSON 转 Excel =====
function jsonToExcel() {
  console.log('🔄 正在将JSON配置转换为Excel...');
  
  const wb = XLSX.utils.book_new();
  
  // 读取并转换maps.json
  try {
    const mapsData = JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, 'maps.json'), 'utf8'));
    const mapsSheet = createMapsSheet(mapsData);
    XLSX.utils.book_append_sheet(wb, mapsSheet, 'maps');
    console.log('✓ maps 工作表已创建');
  } catch (e) {
    console.warn('⚠ maps.json 读取失败:', e.message);
  }
  
  // 读取并转换enemies.json
  try {
    const enemiesData = JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, 'enemies.json'), 'utf8'));
    const enemiesSheet = createEnemiesSheet(enemiesData);
    XLSX.utils.book_append_sheet(wb, enemiesSheet, 'enemies');
    console.log('✓ enemies 工作表已创建');
  } catch (e) {
    console.warn('⚠ enemies.json 读取失败:', e.message);
  }
  
  // 读取并转换levels.json
  try {
    const levelsData = JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, 'levels.json'), 'utf8'));
    const levelsSheet = createLevelsSheet(levelsData);
    XLSX.utils.book_append_sheet(wb, levelsSheet, 'levels');
    console.log('✓ levels 工作表已创建');
  } catch (e) {
    console.warn('⚠ levels.json 读取失败:', e.message);
  }
  
  XLSX.writeFile(wb, EXCEL_FILE);
  console.log('✅ Excel文件已生成:', EXCEL_FILE);
}

function createMapsSheet(data) {
  const rows = [['id', 'name', 'gridSize', 'backgroundColor', 'gridColor', 'decor_json']];
  (data.maps || []).forEach(m => {
    rows.push([
      m.id, m.name, m.gridSize, m.backgroundColor, m.gridColor,
      JSON.stringify(m.decor || [])
    ]);
  });
  return XLSX.utils.aoa_to_sheet(rows);
}

function createEnemiesSheet(data) {
  const rows = [['templateKey', 'type', 'name', 'count']];
  const templates = data.templates || {};
  Object.keys(templates).forEach(key => {
    const t = templates[key];
    rows.push([key, t.type, t.name, t.count || '']);
  });
  return XLSX.utils.aoa_to_sheet(rows);
}

function createLevelsSheet(data) {
  const rows = [['id', 'name', 'mapId', 'player_units_json', 'enemies_json']];
  (data.levels || []).forEach(level => {
    rows.push([
      level.id, level.name, level.mapId,
      JSON.stringify((level.player && level.player.units) || []),
      JSON.stringify(level.enemies || [])
    ]);
  });
  return XLSX.utils.aoa_to_sheet(rows);
}

// ===== Excel 转 JSON =====
function excelToJson() {
  console.log('🔄 正在将Excel配置转换为JSON...');
  
  if (!fs.existsSync(EXCEL_FILE)) {
    console.error('❌ 找不到Excel文件:', EXCEL_FILE);
    console.log('💡 请先运行 JSON→Excel 转换');
    return;
  }
  
  try {
    const workbook = XLSX.readFile(EXCEL_FILE);
    
    // 转换maps工作表
    if (workbook.Sheets['maps']) {
      const mapsData = parseMapsSheet(workbook.Sheets['maps']);
      fs.writeFileSync(path.join(CONFIG_DIR, 'maps.json'), JSON.stringify(mapsData, null, 2));
      console.log('✓ maps.json 已生成');
    }
    
    // 转换enemies工作表
    if (workbook.Sheets['enemies']) {
      const enemiesData = parseEnemiesSheet(workbook.Sheets['enemies']);
      fs.writeFileSync(path.join(CONFIG_DIR, 'enemies.json'), JSON.stringify(enemiesData, null, 2));
      console.log('✓ enemies.json 已生成');
    }
    
    // 转换levels工作表
    if (workbook.Sheets['levels']) {
      const levelsData = parseLevelsSheet(workbook.Sheets['levels']);
      fs.writeFileSync(path.join(CONFIG_DIR, 'levels.json'), JSON.stringify(levelsData, null, 2));
      console.log('✓ levels.json 已生成');
    }
    
    console.log('✅ 所有JSON配置文件已生成！');
    
  } catch (error) {
    console.error('❌ 转换失败:', error.message);
  }
}

function parseMapsSheet(sheet) {
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
  if (rows.length < 2) return { maps: [] };
  
  const maps = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length < 5) continue;
    
    const map = {
      id: row[0] || `map_${i}`,
      name: row[1] || `地图${i}`,
      gridSize: parseInt(row[2]) || 40,
      backgroundColor: row[3] || '#2c3e50',
      gridColor: row[4] || 'rgba(255,255,255,0.10)',
      decor: parseJsonField(row[5] || '[]')
    };
    maps.push(map);
  }
  
  return { maps };
}

function parseEnemiesSheet(sheet) {
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
  if (rows.length < 2) return { templates: {} };
  
  const templates = {};
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length < 3) continue;
    
    const key = row[0] || `template_${i}`;
    templates[key] = {
      type: row[1] || 'infantry',
      name: row[2] || '单位',
      count: parseInt(row[3]) || 1
    };
  }
  
  return { templates };
}

function parseLevelsSheet(sheet) {
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
  if (rows.length < 2) return { levels: [] };
  
  const levels = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length < 3) continue;
    
    const level = {
      id: row[0] || `level_${i}`,
      name: row[1] || `关卡${i}`,
      mapId: row[2] || 'plain_day',
      player: {
        units: parseJsonField(row[3] || '[]')
      },
      enemies: parseJsonField(row[4] || '[]')
    };
    levels.push(level);
  }
  
  return { levels };
}

function parseJsonField(jsonStr) {
  try {
    return JSON.parse(jsonStr);
  } catch (e) {
    console.warn('⚠ JSON解析失败，使用默认值:', jsonStr);
    return [];
  }
}

// ===== 主程序 =====
function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'help';
  
  switch (command) {
    case 'to-excel':
    case 'export':
      jsonToExcel();
      break;
      
    case 'to-json':
    case 'import':
      excelToJson();
      break;
      
    case 'help':
    default:
      console.log(`
🎮 《调兵遣将》配置表转换工具

用法:
  node config-converter.js [命令]

命令:
  to-excel, export    将JSON配置转换为Excel文件
  to-json, import     将Excel配置转换为JSON文件
  help                显示帮助信息

示例:
  node config-converter.js to-excel    # JSON → Excel
  node config-converter.js to-json     # Excel → JSON
      `);
      break;
  }
}

main();
