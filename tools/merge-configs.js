#!/usr/bin/env node
/**
 * 将多个按 table 拆分的 Excel 文件合并回单 Sheet 格式
 * Usage: node tools/merge-configs.js <inputDir> <outputCsvPath>
 */
const fs = require('fs');
const path = require('path');

function ensureXlsx() {
  try {
    return require('xlsx');
  } catch (e) {
    console.error('[merge-configs] 需要依赖 "xlsx"，请先执行: npm i -D xlsx');
    process.exit(1);
  }
}

function main() {
  const [,, inputDir, outputCsv] = process.argv;
  if (!inputDir || !outputCsv) {
    console.error('用法: node tools/merge-configs.js <inputDir> <outputCsvPath>');
    process.exit(1);
  }
  
  const xlsx = ensureXlsx();
  
  if (!fs.existsSync(inputDir)) {
    console.error(`[merge-configs] 未找到输入目录: ${inputDir}`);
    process.exit(1);
  }

  // 读取所有 Excel 文件
  const files = fs.readdirSync(inputDir).filter(file => file.endsWith('.xlsx'));
  console.log(`[merge-configs] 发现 ${files.length} 个 Excel 文件:`, files);

  const allRows = [];
  
  for (const file of files) {
    const filePath = path.join(inputDir, file);
    console.log(`[merge-configs] 读取文件: ${file}`);
    
    const wb = xlsx.readFile(filePath);
    const sheetName = wb.SheetNames[0];
    const ws = wb.Sheets[sheetName];
    const rows = xlsx.utils.sheet_to_json(ws);
    console.log(`[merge-configs] 表 ${sheetName}: ${rows.length} 行`);

    if (sheetName === 'Texts') {
      // Texts 宽表 → 窄行：id、key、langs...、version、meta
      const narrow = [];
      for (const r of rows) {
        const id = r.id;
        const key = r.key;
        const version = r.version || '';
        const meta = r.meta || '';
        if (key) {
          narrow.push({ table: 'Texts', id, field: 'key', value: String(key), lang: 'zh', version, meta });
        }
        for (const [k, v] of Object.entries(r)) {
          if (['id','key','version','meta'].includes(k)) continue;
          if (v === undefined || v === '') continue;
          // k 视为语言代码
          narrow.push({ table: 'Texts', id, field: 'value', value: String(v), lang: k, version, meta });
        }
      }
      allRows.push(...narrow);
    } else {
      // 通用：宽表还原为窄行模型
      const narrow = [];
      for (const r of rows) {
        const base = { table: sheetName, id: r.id, lang: r.lang || '', version: r.version || '', meta: r.meta || '' };
        for (const [k, v] of Object.entries(r)) {
          if (k === 'id' || k === 'lang' || k === 'version' || k === 'meta') continue;
          if (v === undefined || v === '') continue;
          narrow.push({ ...base, field: k, value: String(v) });
        }
      }
      allRows.push(...narrow);
    }
  }

  // 转换为 CSV
  if (allRows.length === 0) {
    console.error('[merge-configs] 没有找到任何数据');
    process.exit(1);
  }

  const headers = Object.keys(allRows[0]);
  const csvLines = [headers.join(',')];
  
  for (const row of allRows) {
    const values = headers.map(header => row[header] || '');
    csvLines.push(values.join(','));
  }

  const csvContent = csvLines.join('\n');
  fs.writeFileSync(outputCsv, csvContent, 'utf8');
  
  console.log(`[merge-configs] 合并完成！输出: ${outputCsv}`);
  console.log(`[merge-configs] 总计 ${allRows.length} 行数据`);
}

main();
