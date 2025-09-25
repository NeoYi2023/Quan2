#!/usr/bin/env node
/**
 * 将单 Sheet 配置表按 table 拆分成多个 Excel 文件
 * Usage: node tools/split-configs.js <inputCsvPath> <outputDir>
 */
const fs = require('fs');
const path = require('path');

function ensureXlsx() {
  try {
    return require('xlsx');
  } catch (e) {
    console.error('[split-configs] 需要依赖 "xlsx"，请先执行: npm i -D xlsx');
    process.exit(1);
  }
}

function main() {
  const [,, inputCsv, outputDir] = process.argv;
  if (!inputCsv || !outputDir) {
    console.error('用法: node tools/split-configs.js <input.csv> <outputDir>');
    process.exit(1);
  }
  
  const xlsx = ensureXlsx();
  
  if (!fs.existsSync(inputCsv)) {
    console.error(`[split-configs] 未找到输入文件: ${inputCsv}`);
    process.exit(1);
  }

  // 确保输出目录存在
  fs.mkdirSync(outputDir, { recursive: true });

  // 读取 CSV
  const csvContent = fs.readFileSync(inputCsv, 'utf8');
  const lines = csvContent.split('\n').filter(line => line.trim());
  const headers = lines[0].split(',');
  
  console.log(`[split-configs] 读取到 ${lines.length - 1} 行数据`);

  // 按 table 分组
  const tables = {};
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',');
    const row = {};
    headers.forEach((header, index) => {
      row[header] = values[index] || '';
    });
    
    const tableName = row.table;
    if (!tables[tableName]) {
      tables[tableName] = [];
    }
    tables[tableName].push(row);
  }

  console.log(`[split-configs] 发现 ${Object.keys(tables).length} 个表:`, Object.keys(tables));

  // 工具：根据 header 和对象行生成带有首行空白的工作表
  function sheetWithBlankFirstRow(xlsx, header, rowObjs) {
    const aoa = [];
    // 第一行空白（备注占位）
    aoa.push(['']);
    // 第二行表头
    aoa.push(header);
    // 数据行（严格按 header 顺序取值）
    for (const obj of rowObjs) {
      aoa.push(header.map(h => (obj[h] !== undefined ? obj[h] : '')));
    }
    return xlsx.utils.aoa_to_sheet(aoa);
  }

  // 为每个表创建 Excel 文件（对大多数表做通用透视，Texts 例外保留原样）
  for (const [tableName, rows] of Object.entries(tables)) {
    console.log(`[split-configs] 处理表 ${tableName}: ${rows.length} 行`);
    
    // 创建新的工作簿
    const wb = xlsx.utils.book_new();
    
    let ws;
    if (tableName === 'Texts') {
      // Texts 透视为宽表：id、key、<langs...>、version、meta
      const langs = new Set();
      const byId = new Map();
      for (const r of rows) {
        const id = r.id;
        const field = r.field;
        const value = r.value;
        const lang = r.lang || '';
        if (!byId.has(id)) byId.set(id, { id, key: '', version: r.version || '', meta: r.meta || '' });
        if (field === 'key') {
          byId.get(id).key = value;
        } else if (field === 'value') {
          if (lang) {
            langs.add(lang);
            byId.get(id)[lang] = value;
          }
        }
      }
      const langCols = Array.from(langs);
      const header = ['id', 'key', ...langCols, 'version', 'meta'];
      const wideRows = Array.from(byId.values());
      console.log(`[split-configs] Texts 语言列: ${langCols.length ? langCols.join(', ') : '(无)'}`);
      ws = sheetWithBlankFirstRow(xlsx, header, wideRows);
    } else {
      // 通用透视：按 id 把 field → column
      const byId = new Map();
      const dynamicFields = new Set();
      for (const r of rows) {
        const id = r.id;
        const field = r.field;
        const value = r.value;
        if (!byId.has(id)) {
          byId.set(id, { id, lang: r.lang || '', version: r.version || '', meta: r.meta || '' });
        }
        // 收集出现过的字段
        if (field && field !== 'id') {
          dynamicFields.add(field);
          byId.get(id)[field] = value;
        }
      }
      const header = ['id', ...Array.from(dynamicFields), 'lang', 'version', 'meta'];
      const wideRows = Array.from(byId.values());
      ws = sheetWithBlankFirstRow(xlsx, header, wideRows);
    }
    xlsx.utils.book_append_sheet(wb, ws, tableName);
    
    // 保存文件
    const outputFile = path.join(outputDir, `${tableName}.xlsx`);
    xlsx.writeFile(wb, outputFile);
    console.log(`[split-configs] 已生成: ${outputFile}`);
  }

  console.log(`[split-configs] 拆分完成！生成了 ${Object.keys(tables).length} 个 Excel 文件`);
}

main();
