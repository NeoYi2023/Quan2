# DBQJ 子项目说明

## 配置数据（Excel/CSV）工作流（简要）

- 示例数据：`../Quan3/configs/example-data.csv`
- Excel 模板：`../Quan3/configs/example-data.xlsx`
- 单 Sheet 列：`table,id,field,value,lang,version,meta`
- 文本多语言：同一 `table+id+field`，分两行 `zh`、`en`

### 生成 Excel 模板（从 CSV）
```bash
npm run cfg:make-xlsx
```

> 构建期会对数据做强校验并在失败时阻断；允许新增字段，不允许重命名/删除既有 `table/id/field`。


