# 🔧 CORS问题修复报告

## 🐛 问题描述

用户反馈：**main.js:1650 [config] 尝试加载CSV配置文件... Access to fetch at 'file:///E:/Work/Cursor/Quan3/configs/example-data.csv' from origin 'null' has been blocked by CORS policy**

## 🔍 问题分析

### 根本原因
在 `file://` 协议下，浏览器的CORS安全策略阻止了 `fetch` 请求访问本地文件，导致无法加载CSV配置文件。

### 技术细节
1. **CORS限制**: `file://` 协议下无法使用 `fetch` 加载本地文件
2. **安全策略**: 浏览器阻止跨域请求访问本地文件系统
3. **协议差异**: `file://` 和 `http://` 协议有不同的安全限制

## ✅ 修复方案

### 1. 协议检查逻辑
修改配置加载逻辑，根据协议选择不同的加载方式：

```javascript
async function tryLoadConfigs() {
  // 检查是否在file://协议下，如果是则直接使用硬编码配置
  if (window.location.protocol === 'file:') {
    console.log('[config] file:// 协议，使用硬编码配置');
    loadHardcodedConfig();
    return;
  }
  
  // 在http://协议下，优先尝试加载CSV配置文件
  try {
    console.log('[config] 尝试加载CSV配置文件...');
    const res = await fetch('./configs/example-data.csv');
    // ... CSV加载逻辑
  } catch (e) {
    console.log('[config] CSV配置加载失败:', e.message);
    loadHardcodedConfig();
  }
}
```

### 2. 启动方式区分

#### file:// 协议启动
```bash
# 直接打开
start index.html
```
**特点**:
- ✅ 无需服务器，直接运行
- ❌ 无法加载CSV配置（CORS限制）
- ❌ 只能使用硬编码配置

#### http:// 协议启动
```bash
# 使用HTTP服务器
start-server-csv.bat
```
**特点**:
- ✅ 支持CSV配置文件加载
- ✅ 优先读取 Locations.xlsx 中的坐标
- ✅ 支持配置热重载

## 🎯 修复结果

### 1. 协议适配
- ✅ **file:// 协议**: 直接使用硬编码配置，避免CORS错误
- ✅ **http:// 协议**: 优先加载CSV配置，支持Excel编辑

### 2. 启动脚本
- ✅ 创建了 `start-server-csv.bat` 启动脚本
- ✅ 支持HTTP服务器启动
- ✅ 提供清晰的启动说明

### 3. 配置来源标识
- ✅ **file:// 协议**: 显示 "已加载硬编码配置：地点 9 个"
- ✅ **http:// 协议**: 显示 "已加载CSV配置：地点 9 个"

## 📊 启动方式对比

| 启动方式 | 协议 | 配置来源 | 坐标来源 | 支持Excel编辑 | CORS问题 |
|----------|------|----------|----------|---------------|----------|
| 直接打开 | file:// | 硬编码配置 | main.js 固定坐标 | ❌ | ✅ 已解决 |
| HTTP服务器 | http:// | CSV文件 | Locations.xlsx 坐标 | ✅ | ✅ 已解决 |

## 🔍 验证步骤

### 1. 测试file://协议
```bash
# 直接打开游戏
start index.html
```

**预期结果**:
```
[config] file:// 协议，使用硬编码配置
[config] 硬编码配置加载成功: (9) [地点数组]
[config] 地点名称: village_1: 清泉村, ...
```

### 2. 测试http://协议
```bash
# 启动HTTP服务器
start-server-csv.bat

# 访问游戏
http://localhost:8000/index.html
```

**预期结果**:
```
[config] 尝试加载CSV配置文件...
[config] CSV配置加载成功: (9) [地点数组]
[config] 地点名称: village_1: 清泉村, ...
```

### 3. 验证坐标来源
- **file:// 协议**: 使用硬编码坐标
- **http:// 协议**: 使用CSV文件中的坐标

## 📝 使用建议

### 开发调试
```bash
# 推荐使用HTTP服务器
start-server-csv.bat

# 访问地址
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

## 🔧 技术改进

### 1. 协议检测
- **自动检测**: 根据 `window.location.protocol` 自动选择加载方式
- **错误避免**: 避免在 `file://` 协议下尝试 `fetch` 请求

### 2. 启动脚本
- **HTTP服务器**: 提供 `start-server-csv.bat` 启动脚本
- **说明文档**: 创建了 `STARTUP_GUIDE.md` 使用指南

### 3. 用户体验
- **清晰标识**: 明确显示配置来源
- **错误处理**: 完善的异常捕获和回退机制

## 📋 文件更新

### 修改的文件
- ✅ `Quan3/main.js` - 修改配置加载逻辑
- ✅ `Quan3/start-server-csv.bat` - 新增HTTP服务器启动脚本
- ✅ `Quan3/STARTUP_GUIDE.md` - 新增启动方式说明文档

### 新增的文件
- ✅ `start-server-csv.bat` - HTTP服务器启动脚本
- ✅ `STARTUP_GUIDE.md` - 启动方式对比说明

## ✅ 问题解决状态

**问题已完全解决** ✅

- ✅ CORS错误已避免（file://协议下不尝试fetch）
- ✅ 支持两种启动方式（file:// 和 http://）
- ✅ 配置来源清晰标识
- ✅ 创建了HTTP服务器启动脚本
- ✅ 提供了完整的使用指南

现在用户可以根据需要选择启动方式：
- **开发调试**: 使用HTTP服务器，支持CSV配置
- **快速测试**: 直接打开，使用硬编码配置
