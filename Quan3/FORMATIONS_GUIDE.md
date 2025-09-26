# Formations.xlsx 队形配置示例

## 基础队形 (2×2网格)

| id | nameKey | shape | canRotate | canMirror | 说明 |
|----|---------|-------|-----------|-----------|------|
| formation_line_2x2 | formation.line2x2 | 1100 | true | false | 2×2直线阵 |
| formation_square_2x2 | formation.square2x2 | 1111 | false | false | 2×2方阵 |
| formation_corner_2x2 | formation.corner2x2 | 1101 | true | false | 2×2角落阵 |
| formation_dot_2x2 | formation.dot2x2 | 1000 | true | false | 2×2单点阵 |

## 标准队形 (3×3网格)

| id | nameKey | shape | canRotate | canMirror | 说明 |
|----|---------|-------|-----------|-----------|------|
| formation_line_3x3 | formation.line3x3 | 111000000 | true | false | 3×3直线阵 |
| formation_square_3x3 | formation.square3x3 | 110110000 | false | false | 3×3方阵 |
| formation_t_shape | formation.tShape | 010111000 | true | false | T型队形 |
| formation_l_shape | formation.lShape | 100110000 | true | false | L型队形 |
| formation_l_reverse | formation.lReverse | 001110000 | true | false | 反L型队形 |
| formation_s_shape | formation.sShape | 011110000 | true | false | S型队形 |
| formation_z_shape | formation.zShape | 110011000 | true | false | Z型队形 |
| formation_cross | formation.cross | 010111010 | false | false | 十字队形 |
| formation_diagonal | formation.diagonal | 100010001 | true | false | 对角线队形 |

## 特殊队形 (4×4网格)

| id | nameKey | shape | canRotate | canMirror | 说明 |
|----|---------|-------|-----------|-----------|------|
| formation_line_4x4 | formation.line4x4 | 1111000000000000 | true | false | 4×4直线阵 |
| formation_square_4x4 | formation.square4x4 | 1100110011000000 | false | false | 4×4方阵 |
| formation_large_t | formation.largeT | 0110111011000000 | true | false | 大T型队形 |

## 骑兵专用队形 (2×1网格)

| id | nameKey | shape | canRotate | canMirror | 说明 |
|----|---------|-------|-----------|-----------|------|
| formation_cavalry_line | formation.cavalryLine | 11 | false | false | 骑兵直线阵 |
| formation_cavalry_single | formation.cavalrySingle | 10 | false | false | 骑兵单点阵 |

## 队形字符串详细说明

### 2×2网格示例
```
"1100" = 1 1
         0 0

"1111" = 1 1
         1 1

"1101" = 1 1
         0 1
```

### 3×3网格示例
```
"111000000" = 1 1 1
              0 0 0
              0 0 0

"010111000" = 0 1 0
              1 1 1
              0 0 0

"100110000" = 1 0 0
              1 1 0
              0 0 0
```

### 4×4网格示例
```
"1111000000000000" = 1 1 1 1
                     0 0 0 0
                     0 0 0 0
                     0 0 0 0
```

## 旋转规则说明

### 可旋转队形
- **直线队形**: 0°和90°两种状态
- **L型队形**: 0°, 90°, 180°, 270°四种状态
- **T型队形**: 0°, 90°, 180°, 270°四种状态
- **S/Z型队形**: 0°和90°两种状态

### 不可旋转队形
- **方阵队形**: 旋转后形状不变
- **骑兵队形**: 规则限制不可旋转
- **特殊队形**: 如十字形等

## 实际配置建议

### 基础队形 (推荐)
```csv
id,nameKey,shape,canRotate,canMirror
formation_line_2x2,formation.line2x2,1100,true,false
formation_square_2x2,formation.square2x2,1111,false,false
formation_line_3x3,formation.line3x3,111000000,true,false
formation_t_shape,formation.tShape,010111000,true,false
formation_l_shape,formation.lShape,100110000,true,false
```

### 高级队形 (可选)
```csv
formation_s_shape,formation.sShape,011110000,true,false
formation_z_shape,formation.zShape,110011000,true,false
formation_cross,formation.cross,010111010,false,false
formation_cavalry_line,formation.cavalryLine,11,false,false
```

## 队形设计原则

1. **平衡性**: 确保不同队形有各自的优势
2. **策略性**: 提供多种战术选择
3. **可读性**: 队形字符串要清晰易懂
4. **扩展性**: 支持未来添加新队形
5. **性能**: 避免过于复杂的队形影响性能

这些队形配置可以直接用于Formations.xlsx文件中，为游戏提供丰富的战术选择！
