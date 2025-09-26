# 🚀 Quan3 启动方式说明

## 📁 启动方式对比

### 1. 直接打开 (file:// 协议)
```bash
# 双击或直接打开
index.html
```

**特点**:
- ✅ 无需服务器，直接运行
- ❌ 无法加载CSV配置文件（CORS限制）
- ❌ 只能使用硬编码配置
- ❌ 无法读取 Locations.xlsx 中的坐标

**适用场景**: 快速测试、演示

### 2. HTTP服务器 (推荐)
```bash
# 使用批处理文件
start-server-csv.bat

# 或手动启动
python -m http.server 8000
```

**特点**:
- ✅ 支持CSV配置文件加载
- ✅ 优先读取 Locations.xlsx 中的坐标
- ✅ 支持配置热重载
- ✅ 完整的配置功能

**访问地址**: http://localhost:8000/index.html

**适用场景**: 开发、配置编辑、完整功能测试

## 🔧 配置加载逻辑

### file:// 协议
```
[config] file:// 协议，使用硬编码配置
[config] 硬编码配置加载成功: (9) [地点数组]
[config] 地点名称: village_1: 清泉村, ...
```

### http:// 协议
```
[config] 尝试加载CSV配置文件...
[config] CSV配置加载成功: (9) [地点数组]
[config] 地点名称: village_1: 清泉村, ...
```

## 📊 配置来源对比

| 启动方式 | 配置来源 | 坐标来源 | 支持Excel编辑 |
|----------|----------|----------|---------------|
| file:// | 硬编码配置 | main.js 中的固定坐标 | ❌ |
| http:// | CSV文件 | Locations.xlsx 中的坐标 | ✅ |

## 🎯 推荐使用方式

### 开发调试
```bash
# 启动HTTP服务器
start-server-csv.bat

# 访问游戏
http://localhost:8000/index.html
```

### 配置编辑流程
1. **编辑Excel**: 修改 `configs/split/Locations.xlsx`
2. **合并配置**: 运行 `merge-configs.bat`
3. **刷新游戏**: 在浏览器中刷新页面
4. **验证效果**: 检查地点坐标是否更新

### 快速测试
```bash
# 直接打开（使用硬编码配置）
start index.html
```

## 🔍 验证方法

### 1. 检查配置来源
打开浏览器控制台，查看配置加载消息：
- **CSV配置**: "已加载CSV配置：地点 9 个"
- **硬编码配置**: "已加载硬编码配置：地点 9 个"

### 2. 测试坐标修改
1. 修改 `configs/split/Locations.xlsx` 中的坐标
2. 运行 `merge-configs.bat` 更新CSV
3. 刷新游戏页面
4. 检查地点是否出现在新坐标

### 3. 使用测试页面
```bash
# CSV配置测试
start csv-load-test.html

# 坐标验证测试
start location-coordinate-test.html
```

## 📝 注意事项

### 1. CORS限制
- `file://` 协议下无法使用 `fetch` 加载本地文件
- 必须使用HTTP服务器才能加载CSV配置

### 2. 配置同步
- Excel文件修改后需要运行 `merge-configs.bat`
- 游戏需要刷新页面才能加载新配置

### 3. 开发建议
- 开发时使用HTTP服务器启动
- 发布时可以提供两种方式供用户选择

## ✅ 总结

**推荐使用HTTP服务器启动**，这样可以：
- 读取Excel表中的实际坐标
- 支持配置热重载
- 完整的配置编辑功能

只有在无法启动服务器的情况下，才使用直接打开的方式（但会失去CSV配置功能）。
