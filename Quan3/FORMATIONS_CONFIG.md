# Formations.xlsx 实际配置数据

## 基础队形配置

| id | nameKey | shape | canRotate | canMirror | version | meta |
|----|---------|-------|-----------|-----------|---------|------|
| formation_line_2x2 | formation.line2x2 | 1100 | true | false | 1 | 基础直线阵 |
| formation_square_2x2 | formation.square2x2 | 1111 | false | false | 1 | 基础方阵 |
| formation_corner_2x2 | formation.corner2x2 | 1101 | true | false | 1 | 角落阵 |
| formation_dot_2x2 | formation.dot2x2 | 1000 | true | false | 1 | 单点阵 |
| formation_line_3x3 | formation.line3x3 | 111000000 | true | false | 1 | 3×3直线阵 |
| formation_square_3x3 | formation.square3x3 | 110110000 | false | false | 1 | 3×3方阵 |
| formation_t_shape | formation.tShape | 010111000 | true | false | 1 | T型队形 |
| formation_l_shape | formation.lShape | 100110000 | true | false | 1 | L型队形 |
| formation_l_reverse | formation.lReverse | 001110000 | true | false | 1 | 反L型队形 |
| formation_s_shape | formation.sShape | 011110000 | true | false | 1 | S型队形 |
| formation_z_shape | formation.zShape | 110011000 | true | false | 1 | Z型队形 |
| formation_cross | formation.cross | 010111010 | false | false | 1 | 十字队形 |
| formation_diagonal | formation.diagonal | 100010001 | true | false | 1 | 对角线队形 |
| formation_cavalry_line | formation.cavalryLine | 11 | false | false | 1 | 骑兵直线阵 |
| formation_cavalry_single | formation.cavalrySingle | 10 | false | false | 1 | 骑兵单点阵 |

## 队形字符串详细说明

### 2×2网格队形
```
"1100" = 1 1    (直线阵)
         0 0

"1111" = 1 1    (方阵)
         1 1

"1101" = 1 1    (角落阵)
         0 1

"1000" = 1 0    (单点阵)
         0 0
```

### 3×3网格队形
```
"111000000" = 1 1 1    (直线阵)
              0 0 0
              0 0 0

"110110000" = 1 1 0    (方阵)
              1 1 0
              0 0 0

"010111000" = 0 1 0    (T型)
              1 1 1
              0 0 0

"100110000" = 1 0 0    (L型)
              1 1 0
              0 0 0

"001110000" = 0 0 1    (反L型)
              1 1 1
              0 0 0

"011110000" = 0 1 1    (S型)
              1 1 0
              0 0 0

"110011000" = 1 1 0    (Z型)
              0 1 1
              0 0 0

"010111010" = 0 1 0    (十字型)
              1 1 1
              0 1 0

"100010001" = 1 0 0    (对角线)
              0 1 0
              0 0 1
```

### 骑兵专用队形
```
"11" = 1 1    (骑兵直线阵)
"10" = 1 0    (骑兵单点阵)
```

## 队形属性说明

### canRotate 字段
- **true**: 队形可以旋转（0°, 90°, 180°, 270°）
- **false**: 队形不可旋转（骑兵队形或方阵等）

### canMirror 字段
- **true**: 队形可以镜像翻转
- **false**: 队形不可镜像翻转（当前所有队形都设为false）

### 队形选择建议

#### 新手推荐队形
1. **formation_line_2x2** - 简单直线阵，易理解
2. **formation_square_2x2** - 稳定方阵，适合防守
3. **formation_line_3x3** - 长直线阵，适合进攻

#### 进阶队形
1. **formation_t_shape** - T型队形，战术性强
2. **formation_l_shape** - L型队形，灵活多变
3. **formation_cross** - 十字队形，中心控制

#### 骑兵专用
1. **formation_cavalry_line** - 骑兵基础队形
2. **formation_cavalry_single** - 骑兵单点队形

## 实际使用示例

### 在Cards.xlsx中引用
```csv
id,nameKey,formationId,unitId
card_swordsman_line,card.swordsmanLine,formation_line_2x2,unit_swordsman
card_archer_square,card.archerSquare,formation_square_2x2,unit_archer
card_cavalry_line,card.cavalryLine,formation_cavalry_line,unit_cavalry
```

### 在Texts.xlsx中添加名称
```csv
id,key,zh,en
formation.line2x2,formation.line2x2,直线阵,Line Formation
formation.square2x2,formation.square2x2,方阵,Square Formation
formation.tShape,formation.tShape,T型阵,T-Shape Formation
formation.lShape,formation.lShape,L型阵,L-Shape Formation
formation.cavalryLine,formation.cavalryLine,骑兵阵,Cavalry Formation
```

这些队形配置提供了丰富的战术选择，从简单的直线阵到复杂的T型、L型队形，满足不同玩家的策略需求！




