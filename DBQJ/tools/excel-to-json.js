// Excel 转 JSON 配置表工具
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const ROOT = path.resolve(__dirname, '..');
const CONFIG_DIR = path.join(ROOT, 'configs');
const INPUT = path.join(ROOT, 'configs.xlsx');

function parseDecor(decorStr) {
  try {
    return JSON.parse(decorStr);
  } catch (e) {
    console.warn('解析装饰物数据失败:', decorStr);
    return [];
  }
}

function parseUnits(unitsStr) {
  try {
    return JSON.parse(unitsStr);
  } catch (e) {
    console.warn('解析单位数据失败:', unitsStr);
    return [];
  }
}

function excelToMaps(sheet) {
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
      decor: parseDecor(row[5] || '[]')
    };
    maps.push(map);
  }
  
  return { maps };
}

function excelToEnemies(sheet) {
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

function excelToLevels(sheet) {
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
        units: parseUnits(row[3] || '[]')
      },
      enemies: parseUnits(row[4] || '[]')
    };
    levels.push(level);
  }
  
  return { levels };
}

function main() {
  if (!fs.existsSync(INPUT)) {
    console.error('找不到输入文件:', INPUT);
    console.log('请先运行 export-configs-to-excel.js 生成Excel文件');
    return;
  }
  
  try {
    const workbook = XLSX.readFile(INPUT);
    
    // 转换各个工作表
    if (workbook.Sheets['maps']) {
      const mapsData = excelToMaps(workbook.Sheets['maps']);
      fs.writeFileSync(path.join(CONFIG_DIR, 'maps.json'), JSON.stringify(mapsData, null, 2));
      console.log('✓ 已生成 maps.json');
    }
    
    if (workbook.Sheets['enemies']) {
      const enemiesData = excelToEnemies(workbook.Sheets['enemies']);
      fs.writeFileSync(path.join(CONFIG_DIR, 'enemies.json'), JSON.stringify(enemiesData, null, 2));
      console.log('✓ 已生成 enemies.json');
    }
    
    if (workbook.Sheets['levels']) {
      const levelsData = excelToLevels(workbook.Sheets['levels']);
      fs.writeFileSync(path.join(CONFIG_DIR, 'levels.json'), JSON.stringify(levelsData, null, 2));
      console.log('✓ 已生成 levels.json');
    }
    
    console.log('所有配置文件已从Excel转换完成！');
    
  } catch (error) {
    console.error('转换失败:', error.message);
  }
}

main();
