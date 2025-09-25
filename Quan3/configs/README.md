# 配置管理脚本说明

## 双击执行脚本

在 `Quan3/configs/` 目录下，您可以直接双击以下 `.bat` 文件来执行配置管理操作：

### 1. `merge-configs.bat` - 合并拆分文件
- **功能**：将 `split/` 目录下的 8 个 Excel 文件合并回单个 CSV 文件
- **输入**：`split/` 目录下的所有 Excel 文件
- **输出**：`merged-data.csv`
- **用途**：编辑完拆分文件后，合并回主配置文件

### 2. `split-configs.bat` - 拆分配置文件
- **功能**：将 `example-data.csv` 按表拆分成 8 个独立的 Excel 文件
- **输入**：`example-data.csv`
- **输出**：`split/` 目录下的 8 个 Excel 文件
- **用途**：按功能模块分别编辑配置

### 3. `make-xlsx.bat` - 生成单 Sheet Excel
- **功能**：将 `example-data.csv` 转换为单 Sheet Excel 文件
- **输入**：`example-data.csv`
- **输出**：`example-data.xlsx`
- **用途**：生成 Excel 模板供编辑

## 工作流程

### 方式一：单文件编辑
1. 直接编辑 `example-data.csv`
2. 双击 `make-xlsx.bat` 生成 Excel 模板
3. 编辑 `example-data.xlsx`（可选）

### 方式二：分表编辑
1. 双击 `split-configs.bat` 拆分配置文件
2. 分别编辑 `split/` 目录下的 8 个 Excel 文件
3. 双击 `merge-configs.bat` 合并回主文件
4. 双击 `make-xlsx.bat` 生成最终 Excel 模板

## 注意事项

- 所有脚本会自动切换到项目根目录执行
- 脚本执行完成后会暂停，按任意键关闭
- 确保在 `E:\Work\Cursor` 目录下有 `package.json` 文件
- 拆分和合并过程会保持数据完整性

## 文件说明

- `example-data.csv` - 主配置文件（CSV 格式）
- `example-data.xlsx` - 单 Sheet Excel 模板
- `merged-data.csv` - 合并后的配置文件
- `split/` - 按表拆分的 Excel 文件目录
  - `Texts.xlsx` - 文本多语言数据
  - `Locations.xlsx` - 地点配置
  - `Production.xlsx` - 生产配置
  - `Patrols.xlsx` - 巡逻配置
  - `RecruitShop.xlsx` - 招募商店
  - `Reputation.xlsx` - 声望系统
  - `Drops.xlsx` - 掉落配置
  - `Units.xlsx` - 单位配置
