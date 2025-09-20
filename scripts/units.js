/**
 * 调兵遣将 - 兵种系统
 * 定义游戏中的各种军事单位类型和基础属性
 */

class Unit {
    constructor(type, x, y, team) {
        this.type = type;
        this.x = x;
        this.y = y;
        this.team = team; // 'player' 或 'enemy'
        this.selected = false;
        this.moving = false;
        this.targetX = x;
        this.targetY = y;
        
        // 从兵种配置中获取基础属性
        const config = UnitTypes[type];
        this.name = config.name;
        this.health = config.health;
        this.maxHealth = config.health;
        this.icon = config.icon;
        
        // 基础状态
        this.attacking = false;
        this.target = null;
        
        // 动画状态
        this.animationFrame = 0;
        this.animationSpeed = 0.1;
    }
    
    update(deltaTime) {
        // 移动逻辑
        if (this.moving) {
            this.moveTowardsTarget(deltaTime);
        }
        
        // 更新动画
        this.animationFrame += this.animationSpeed * deltaTime;
        if (this.animationFrame >= 4) {
            this.animationFrame = 0;
        }
    }
    
    render(ctx) {
        const size = 20;
        const halfSize = size / 2;
        
        // 绘制选择框
        if (this.selected) {
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 2;
            ctx.strokeRect(this.x - halfSize - 2, this.y - halfSize - 2, size + 4, size + 4);
        }
        
        // 绘制单位图标
        ctx.fillStyle = this.team === 'player' ? '#4a90e2' : '#e74c3c';
        ctx.fillRect(this.x - halfSize, this.y - halfSize, size, size);
        
        // 绘制单位类型图标
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.icon, this.x, this.y);
        
        // 绘制血条
        this.renderHealthBar(ctx, size);
        
        // 绘制移动路径
        if (this.moving) {
            this.renderMovementPath(ctx);
        }
    }
    
    renderHealthBar(ctx, size) {
        const barWidth = size;
        const barHeight = 4;
        const barY = this.y - size / 2 - 8;
        
        // 血条背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(this.x - barWidth / 2, barY, barWidth, barHeight);
        
        // 血条
        const healthPercent = this.health / this.maxHealth;
        ctx.fillStyle = healthPercent > 0.5 ? '#2ecc71' : healthPercent > 0.25 ? '#f39c12' : '#e74c3c';
        ctx.fillRect(this.x - barWidth / 2, barY, barWidth * healthPercent, barHeight);
    }
    
    renderMovementPath(ctx) {
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.targetX, this.targetY);
        ctx.stroke();
        ctx.setLineDash([]);
    }
    
    moveTowardsTarget(deltaTime) {
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < 2) {
            // 到达目标位置
            this.x = this.targetX;
            this.y = this.targetY;
            this.moving = false;
            return;
        }
        
        // 基础移动逻辑（待完善）
        const moveSpeed = 50 * deltaTime / 1000; // 基础移动速度
        const moveX = (dx / distance) * moveSpeed;
        const moveY = (dy / distance) * moveSpeed;
        
        this.x += moveX;
        this.y += moveY;
    }
    
    moveTo(x, y) {
        this.targetX = x;
        this.targetY = y;
        this.moving = true;
    }
    
    select() {
        this.selected = true;
    }
    
    deselect() {
        this.selected = false;
    }
    
    takeDamage(damage) {
        this.health = Math.max(0, this.health - damage);
        return this.health <= 0;
    }
    
    heal(amount) {
        this.health = Math.min(this.maxHealth, this.health + amount);
    }
    
    isDead() {
        return this.health <= 0;
    }
}

// 兵种类型配置（基础属性，待完善）
const UnitTypes = {
    infantry: {
        name: '步兵',
        health: 100,
        icon: '步'
    },
    
    cavalry: {
        name: '骑兵',
        health: 80,
        icon: '骑'
    },
    
    archer: {
        name: '弓箭手',
        health: 60,
        icon: '弓'
    },
    
    spearman: {
        name: '长枪兵',
        health: 90,
        icon: '枪'
    },
    
    heavyInfantry: {
        name: '重装步兵',
        health: 150,
        icon: '重'
    }
};

// 兵种工厂类
class UnitFactory {
    static createUnit(type, x, y, team) {
        if (UnitTypes[type]) {
            return new Unit(type, x, y, team);
        }
        throw new Error(`未知的兵种类型: ${type}`);
    }
    
    static getAvailableUnits() {
        return Object.keys(UnitTypes);
    }
    
    static getUnitInfo(type) {
        return UnitTypes[type] || null;
    }
}

// 导出类
window.Unit = Unit;
window.UnitTypes = UnitTypes;
window.UnitFactory = UnitFactory; 