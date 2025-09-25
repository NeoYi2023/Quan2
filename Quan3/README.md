# Quan3

一个可运行的最小原型，包含初始化、更新、渲染循环与暂停、FPS 显示。

## 使用

- 直接双击 `index.html` 在本地浏览器打开，或使用任意静态服务器（如 Python）

```bash
python -m http.server 8000
# 然后访问 http://localhost:8000/Quan3/
```

## 结构

- `index.html` 页面骨架、画布与基础UI
- `styles.css` 样式
- `main.js` 游戏循环（init/update/render）
- `start.bat` Windows 快捷启动（可选）

## 开发建议

- 后续可在 `update()` 中接入系统/关卡/实体更新
- 在 `render()` 中绘制更多层次（背景/实体/UI/特效）
- 如需模块化与打包，可迁移至 Vite 模板（参考仓库已有 Vite 项目）

