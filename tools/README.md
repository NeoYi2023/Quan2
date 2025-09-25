# 工具说明（根目录）

## Excel/CSV 配置工作流（简要）

- 示例：`../Quan3/configs/example-data.csv`
- Excel：`../Quan3/configs/example-data.xlsx`
- **按表拆分**：`../Quan3/configs/split/` 目录（8个 Excel 文件）
- 列：`table,id,field,value,lang,version,meta`
- 多语言：同一 `table+id+field`，分两行写 `zh` 与 `en`

### 生成单 Sheet Excel 模板（从 CSV）
```bash
npm run cfg:make-xlsx
```

### 按表拆分 Excel 文件（从单 CSV 生成多个 Excel）
```bash
npm run cfg:split
```
生成结果：`Quan3/configs/split/` 目录下的 8 个 Excel 文件：
- `Texts.xlsx` - 文本多语言数据
- `Locations.xlsx` - 地点配置
- `Production.xlsx` - 生产配置
- `Patrols.xlsx` - 巡逻配置
- `RecruitShop.xlsx` - 招募商店
- `Reputation.xlsx` - 声望系统
- `Drops.xlsx` - 掉落配置
- `Units.xlsx` - 单位配置

### 合并拆分文件（从多个 Excel 合并回单 CSV）
```bash
npm run cfg:merge
```

> 构建阶段将执行强校验并阻断不合法数据；允许新增字段，不允许重命名/删除既有 `table/id/field`。
