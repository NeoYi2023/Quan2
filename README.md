# 调兵遣将 (DBQJ)

一个基于Web的战争策略游戏Demo项目。

## 项目简介

《调兵遣将》是一款以古代战争为背景的策略游戏，玩家需要合理调配兵力，制定战术，在战场上取得胜利。

## 技术栈

- HTML5
- CSS3
- JavaScript (ES6+)
- Canvas API
- Web Audio API

## 项目结构

```
DBQJ/
├── src/           # 源代码目录
│   ├── components/    # 游戏组件
│   ├── scenes/        # 游戏场景
│   └── utils/         # 工具函数
├── assets/        # 资源文件
│   ├── images/        # 图片资源
│   ├── audio/         # 音频资源
│   └── fonts/         # 字体文件
├── styles/        # 样式文件
├── scripts/       # 脚本文件
└── docs/          # 文档
```

## 开发计划

- [ ] 基础游戏引擎
- [ ] 兵种系统
- [ ] 战场地图
- [ ] 战斗系统
- [ ] 用户界面
- [ ] 音效系统

## 开始使用

1. 克隆项目
2. 在浏览器中打开 `index.html`
3. 开始游戏开发

## 贡献

欢迎提交Issue和Pull Request！

## 许可证

MIT License 

## 文档索引

- 配置数据工作流（根文档）：`docs/快速开始.md`
- DBQJ 子项目说明：`DBQJ/README.md`
- 工具说明（根目录）：`tools/README.md`
- 数据字典 v1.0：`docs/数据字典_v1.md`

## 命令速查表

```bash
# 生成/更新 Excel 模板（从 CSV 同步生成 configs/example-data.xlsx）
npm run cfg:make-xlsx
```

提示：后续会补充导入/导出/校验相关命令（如 cfg:import / cfg:export / cfg:report）。

## 配置数据（Excel/CSV）工作流（简要）

- 示例数据：`Quan3/configs/example-data.csv`
- Excel 模板：`Quan3/configs/example-data.xlsx`
- **按表拆分的 Excel**：`Quan3/configs/split/` 目录（8个文件）
- 单 Sheet 固定列：`table,id,field,value,lang,version,meta`
- 命令：
  - 生成单 Sheet Excel 模板（从 CSV）：
    ```bash
    npm run cfg:make-xlsx
    ```
  - 按表拆分 Excel 文件：
    ```bash
    npm run cfg:split
    ```
  - 合并拆分文件回 CSV：
    ```bash
    npm run cfg:merge
    ```
  - 说明：构建期将进行强校验与阻断（后续命令将补充导入/校验）。