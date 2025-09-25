#!/usr/bin/env node
/**
 * Convert a CSV file (single sheet schema) to an XLSX workbook with one sheet.
 * Usage: node tools/csv-to-xlsx.js <inputCsvPath> <outputXlsxPath> [sheetName]
 */
const fs = require('fs');
const path = require('path');

function ensureXlsx() {
  try {
    return require('xlsx');
  } catch (e) {
    console.error('[csv-to-xlsx] 需要依赖 "xlsx"，请先执行: npm i -D xlsx');
    process.exit(1);
  }
}

function main() {
  const [,, inputCsv, outputXlsx, sheetNameArg] = process.argv;
  if (!inputCsv || !outputXlsx) {
    console.error('用法: node tools/csv-to-xlsx.js <input.csv> <output.xlsx> [sheetName]');
    process.exit(1);
  }
  const xlsx = ensureXlsx();

  if (!fs.existsSync(inputCsv)) {
    console.error(`[csv-to-xlsx] 未找到输入文件: ${inputCsv}`);
    process.exit(1);
  }

  const csvContent = fs.readFileSync(inputCsv, 'utf8');
  // 通过 read 以 CSV 方式加载为 workbook，再取首个 sheet
  const wbCsv = xlsx.read(csvContent, { type: 'string' });
  const firstSheetName = wbCsv.SheetNames[0];
  const wsFromCsv = wbCsv.Sheets[firstSheetName];
  const wb = xlsx.utils.book_new();
  const sheetName = sheetNameArg || 'Data';
  xlsx.utils.book_append_sheet(wb, wsFromCsv, sheetName);

  // 确保输出目录存在
  const outDir = path.dirname(outputXlsx);
  fs.mkdirSync(outDir, { recursive: true });

  xlsx.writeFile(wb, outputXlsx);
  console.log(`[csv-to-xlsx] 已生成: ${outputXlsx}`);
}

main();


