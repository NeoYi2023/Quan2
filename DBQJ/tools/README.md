# 🎮 《调兵遣将》配置表转换工具

## 📋 工具说明

本目录包含用于《调兵遣将》游戏的配置表转换工具，支持JSON和Excel格式之间的双向转换。

## 🛠️ 工具列表

### 1. `config-converter.js` - 统一转换工具（推荐）
- **功能**: 支持JSON ↔ Excel双向转换
- **用法**: `node config-converter.js [命令]`

### 2. `export-configs-to-excel.js` - JSON转Excel
- **功能**: 将JSON配置文件转换为Excel文件
- **用法**: `node export-configs-to-excel.js`

### 3. `excel-to-json.js` - Excel转JSON
- **功能**: 将Excel文件转换为JSON配置文件
- **用法**: `node excel-to-json.js`

## 🚀 使用方法

### 安装依赖
```bash
cd E:\Work\Cursor\DBQJ
npm install xlsx --save-dev
```

### 使用统一转换工具（推荐）

#### JSON → Excel
```bash
node tools\config-converter.js to-excel
```

#### Excel → JSON
```bash
node tools\config-converter.js to-json
```

#### 查看帮助
```bash
node tools\config-converter.js help
```

### 使用单独工具

#### 导出到Excel
```bash
node tools\export-configs-to-excel.js
```

#### 从Excel导入
```bash
node tools\excel-to-json.js
```

## 📊 数据格式说明

### Maps工作表
| 列名 | 说明 | 示例 |
|------|------|------|
| id | 地图ID | plain_day |
| name | 地图名称 | 平原·晴天 |
| gridSize | 网格大小 | 40 |
| backgroundColor | 背景颜色 | #2c3e50 |
| gridColor | 网格颜色 | rgba(255,255,255,0.10) |
| decor_json | 装饰物JSON | [{"type":"rock","x":100,"y":100}] |

### Enemies工作表
| 列名 | 说明 | 示例 |
|------|------|------|
| templateKey | 模板键名 | infantry_basic |
| type | 单位类型 | infantry |
| name | 单位名称 | 步卒 |
| count | 数量 | 1 |

### Levels工作表
| 列名 | 说明 | 示例 |
|------|------|------|
| id | 关卡ID | level_001 |
| name | 关卡名称 | 序章·初阵 |
| mapId | 地图ID | plain_day |
| player_units_json | 玩家单位JSON | [{"type":"infantry","x":100,"y":500}] |
| enemies_json | 敌人单位JSON | [{"type":"infantry","x":600,"y":120}] |

## ⚠️ 注意事项

1. **JSON字段**: 复杂数据（如装饰物、单位位置）以JSON字符串形式存储
2. **数据验证**: 工具会自动验证数据格式，无效数据会使用默认值
3. **文件路径**: 确保在正确的目录下运行工具
4. **依赖安装**: 必须先安装`xlsx`库

## 🔄 工作流程

### 编辑配置的推荐流程
1. 运行 `node tools\config-converter.js to-excel` 生成Excel文件
2. 在Excel中编辑配置数据
3. 运行 `node tools\config-converter.js to-json` 更新JSON文件
4. 游戏自动读取更新后的配置

## 📦 统一 Excel/CSV（单 Sheet）方案（简要）

- 样例文件：`../../configs/example-data.csv` 与 `../../configs/example-data.xlsx`
- 单 Sheet 固定列：`table,id,field,value,lang,version,meta`
- 文本多语言：同一 `table+id+field`，分两行填 `zh`、`en`
- 生成 Excel 模板（从 CSV）：
```bash
npm run cfg:make-xlsx
```
> 构建期会引入强校验与阻断，Schema 允许新增字段，不允许重命名/删除既有 `table/id/field`。

### 快速测试
```bash
# 一键生成Excel
node tools\config-converter.js to-excel

# 打开Excel文件
start configs.xlsx

# 编辑完成后转换回JSON
node tools\config-converter.js to-json
```

## 🆘 故障排除

### 常见错误
- **"Cannot find module 'xlsx'"**: 运行 `npm install xlsx --save-dev`
- **"找不到输入文件"**: 确保先运行JSON→Excel转换
- **"转换失败"**: 检查Excel文件格式是否正确

### 调试模式
在工具中添加 `console.log()` 来查看具体的数据处理过程。

