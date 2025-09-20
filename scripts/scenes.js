/**
 * 调兵遣将 - 场景系统
 * 管理游戏中的不同场景和状态
 */

// 基础场景类
class Scene {
    constructor(gameEngine) {
        this.gameEngine = gameEngine;
        this.entities = [];
        this.ui = [];
        this.background = null;
    }
    
    enter() {
        console.log(`进入场景: ${this.constructor.name}`);
        this.init();
    }
    
    exit() {
        console.log(`退出场景: ${this.constructor.name}`);
        this.cleanup();
    }
    
    init() {
        // 子类实现具体初始化逻辑
    }
    
    cleanup() {
        // 清理资源
        this.entities = [];
        this.ui = [];
    }
    
    update(deltaTime) {
        // 更新所有实体
        this.entities.forEach(entity => {
            if (entity.update) {
                entity.update(deltaTime);
            }
        });
        
        // 更新UI
        this.ui.forEach(ui => {
            if (ui.update) {
                ui.update(deltaTime);
            }
        });
    }
    
    render(ctx) {
        // 绘制背景
        if (this.background) {
            this.renderBackground(ctx);
        }
        
        // 绘制所有实体
        this.entities.forEach(entity => {
            if (entity.render) {
                entity.render(ctx);
            }
        });
        
        // 绘制UI
        this.ui.forEach(ui => {
            if (ui.render) {
                ui.render(ctx);
            }
        });
    }
    
    renderBackground(ctx) {
        // 默认背景绘制
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    
    handleClick(x, y) {
        // 处理点击事件
        this.entities.forEach(entity => {
            if (entity.handleClick) {
                entity.handleClick(x, y);
            }
        });
    }
    
    handleMouseMove(x, y) {
        // 处理鼠标移动事件
        this.entities.forEach(entity => {
            if (entity.handleMouseMove) {
                entity.handleMouseMove(x, y);
            }
        });
    }
}

// 菜单场景
class MenuScene extends Scene {
    constructor(gameEngine) {
        super(gameEngine);
        this.menuItems = [
            { text: '开始游戏', action: () => this.startGame() },
            { text: '游戏设置', action: () => this.openSettings() },
            { text: '游戏帮助', action: () => this.openHelp() },
            { text: '退出游戏', action: () => this.exitGame() }
        ];
        this.selectedItem = 0;
    }
    
    init() {
        super.init();
        this.setupMenuUI();
    }
    
    setupMenuUI() {
        // 创建菜单按钮
        this.menuItems.forEach((item, index) => {
            const button = {
                text: item.text,
                x: this.gameEngine.canvas.width / 2,
                y: 300 + index * 60,
                width: 200,
                height: 50,
                action: item.action,
                selected: index === 0,
                render: (ctx) => this.renderMenuButton(ctx, button),
                handleClick: (x, y) => this.handleMenuClick(x, y, button)
            };
            this.ui.push(button);
        });
    }
    
    renderMenuButton(ctx, button) {
        const isSelected = button.selected;
        
        // 按钮背景
        ctx.fillStyle = isSelected ? '#ffd700' : 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(button.x - button.width / 2, button.y - button.height / 2, button.width, button.height);
        
        // 按钮边框
        ctx.strokeStyle = isSelected ? '#ffed4e' : 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(button.x - button.width / 2, button.y - button.height / 2, button.width, button.height);
        
        // 按钮文字
        ctx.fillStyle = isSelected ? '#1e3c72' : '#ffffff';
        ctx.font = 'bold 18px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(button.text, button.x, button.y);
    }
    
    handleMenuClick(x, y, button) {
        const buttonX = button.x - button.width / 2;
        const buttonY = button.y - button.height / 2;
        
        if (x >= buttonX && x <= buttonX + button.width &&
            y >= buttonY && y <= buttonY + button.height) {
            button.action();
        }
    }
    
    startGame() {
        (async () => {
            try {
                await LevelManager.initialize();
                const id = LevelManager.getFirstLevelId();
                if (id) {
                    this.gameEngine.setGameState('levelId', id);
                }
            } catch (e) {
                console.warn('关卡管理初始化失败', e);
            } finally {
                this.gameEngine.switchScene('battle');
            }
        })();
    }
    
    openSettings() {
        console.log('打开设置');
    }
    
    openHelp() {
        console.log('打开帮助');
    }
    
    exitGame() {
        if (confirm('确定要退出游戏吗？')) {
            window.close();
        }
    }
    
    render(ctx) {
        super.render(ctx);
        
        // 绘制游戏标题
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 48px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('调兵遣将', ctx.canvas.width / 2, 150);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '24px Microsoft YaHei';
        ctx.fillText('DBQJ - 战争策略游戏', ctx.canvas.width / 2, 200);
        
        // 绘制副标题
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '16px Microsoft YaHei';
        ctx.fillText('点击菜单项开始游戏', ctx.canvas.width / 2, 500);
    }
}

// 战斗场景（已清理战斗逻辑）
class BattleScene extends Scene {
    constructor(gameEngine) {
        super(gameEngine);
        this.playerUnits = [];
        this.enemyUnits = [];
        this.selectedUnit = null;
        this.gamePhase = 'deployment'; // deployment, battle, victory, defeat
        this.turnCounter = 1;
        this.levelId = null;
        this.levelData = null;
        this.mapData = null;
    }
    
    init() {
        super.init();
        this.setupBattlefield();
        this.bindBattleEvents();
        this.initFromConfig();
    }
    
    async initFromConfig() {
        try {
            await LevelManager.initialize();
            const fromState = this.gameEngine.getGameState('levelId');
            const levelId = fromState || LevelManager.getFirstLevelId();
            if (!levelId) {
                console.warn('未找到可用关卡配置');
                return;
            }
            await this.loadLevel(levelId);
        } catch (e) {
            console.error('初始化关卡失败:', e);
        }
    }
    
    async loadLevel(levelId) {
        this.levelId = levelId;
        // 重置单位与实体
        this.entities = [];
        this.playerUnits = [];
        this.enemyUnits = [];
        this.selectedUnit = null;
        
        const level = LevelManager.getLevelById(levelId);
        if (!level) {
            console.warn('关卡不存在:', levelId);
            return;
        }
        this.levelData = level;
        this.mapData = MapManager.getMap(level.mapId);
        
        // 依据配置生成单位
        (level.player && level.player.units ? level.player.units : []).forEach(u => {
            const unit = UnitFactory.createUnit(u.type, u.x, u.y, 'player');
            this.playerUnits.push(unit);
            this.entities.push(unit);
        });
        (level.enemies || []).forEach(u => {
            const unit = UnitFactory.createUnit(u.type, u.x, u.y, 'enemy');
            this.enemyUnits.push(unit);
            this.entities.push(unit);
        });
        
        console.log(`关卡已加载: ${levelId} - ${level.name}`);
    }
    
    setupBattlefield() {
        // 创建战场背景
        this.background = {
            render: (ctx) => this.renderBattlefield(ctx)
        };
    }
    
    renderBattlefield(ctx) {
        // 背景色
        const bg = (this.mapData && this.mapData.backgroundColor) ? this.mapData.backgroundColor : '#2c3e50';
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        
        // 绘制战场网格（来自地图配置）
        const gridSize = (this.mapData && this.mapData.gridSize) ? this.mapData.gridSize : 40;
        const gridColor = (this.mapData && this.mapData.gridColor) ? this.mapData.gridColor : 'rgba(255,255,255,0.1)';
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        
        for (let x = 0; x <= ctx.canvas.width; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, ctx.canvas.height);
            ctx.stroke();
        }
        for (let y = 0; y <= ctx.canvas.height; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(ctx.canvas.width, y);
            ctx.stroke();
        }
        
        // 装饰
        this.renderTerrain(ctx);
    }
    
    renderTerrain(ctx) {
        if (!this.mapData || !Array.isArray(this.mapData.decor)) return;
        this.mapData.decor.forEach(d => {
            switch (d.type) {
                case 'rock':
                    ctx.fillStyle = 'rgba(139, 69, 19, 0.35)';
                    break;
                case 'forest':
                    ctx.fillStyle = 'rgba(34, 139, 34, 0.35)';
                    break;
                case 'dune':
                    ctx.fillStyle = 'rgba(218, 165, 32, 0.35)';
                    break;
                default:
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            }
            ctx.fillRect(d.x || 0, d.y || 0, d.w || 40, d.h || 30);
        });
    }
    
    bindBattleEvents() {
        // 绑定兵种选择按钮
        document.querySelectorAll('.unit-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.selectUnitType(e.target.dataset.unit);
            });
        });
        
        // 绑定战术按钮
        document.querySelectorAll('.tactic-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.executeTactic(e.target.dataset.tactic);
            });
        });
    }
    
    selectUnitType(unitType) {
        console.log(`选择兵种: ${unitType}`);
        // 更新按钮状态
        document.querySelectorAll('.unit-btn').forEach(btn => {
            btn.classList.remove('selected');
        });
        event.target.classList.add('selected');
    }
    
    executeTactic(tactic) {
        console.log(`执行战术: ${tactic}`);
        // 战术执行逻辑待完善
        if (this.selectedUnit) {
            switch (tactic) {
                case 'attack':
                    console.log('攻击指令 - 待实现');
                    break;
                case 'defend':
                    console.log('防守指令 - 待实现');
                    break;
                case 'retreat':
                    console.log('撤退指令 - 待实现');
                    break;
            }
        }
    }
    
    handleClick(x, y) {
        // 处理单位选择
        this.entities.forEach(entity => {
            if (entity instanceof Unit) {
                const distance = this.gameEngine.getDistance(x, y, entity.x, entity.y);
                if (distance <= 15 && entity.team === 'player') {
                    this.selectUnit(entity);
                    return;
                }
            }
        });
        
        // 处理移动命令
        if (this.selectedUnit && this.selectedUnit.team === 'player') {
            this.selectedUnit.moveTo(x, y);
        }
    }
    
    selectUnit(unit) {
        // 取消之前的选择
        if (this.selectedUnit) {
            this.selectedUnit.deselect();
        }
        
        // 选择新单位
        this.selectedUnit = unit;
        unit.select();
        
        console.log(`选择单位: ${unit.name}`);
    }
    
    update(deltaTime) {
        super.update(deltaTime);
        
        // 清理死亡单位
        this.playerUnits = this.playerUnits.filter(unit => !unit.isDead());
        this.enemyUnits = this.enemyUnits.filter(unit => !unit.isDead());
        this.entities = this.entities.filter(unit => !unit.isDead());
        
        // 检查胜利条件（待完善）
        if (this.enemyUnits.length === 0) {
            this.gamePhase = 'victory';
        } else if (this.playerUnits.length === 0) {
            this.gamePhase = 'defeat';
        }
    }
    
    render(ctx) {
        super.render(ctx);
        
        // 绘制游戏阶段信息
        this.renderGamePhase(ctx);
        
        // 绘制胜利/失败信息
        if (this.gamePhase === 'victory') {
            this.renderVictory(ctx);
        } else if (this.gamePhase === 'defeat') {
            this.renderDefeat(ctx);
        }
    }
    
    renderGamePhase(ctx) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(10, 10, 200, 30);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '16px Microsoft YaHei';
        ctx.textAlign = 'left';
        ctx.fillText(`阶段: ${this.getPhaseText()}`, 20, 30);
    }
    
    getPhaseText() {
        switch (this.gamePhase) {
            case 'deployment': return '部署阶段';
            case 'battle': return '战斗阶段';
            case 'victory': return '胜利';
            case 'defeat': return '失败';
            default: return '未知';
        }
    }
    
    renderVictory(ctx) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 48px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('胜利！', ctx.canvas.width / 2, ctx.canvas.height / 2);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '24px Microsoft YaHei';
        ctx.fillText('点击任意位置返回菜单', ctx.canvas.width / 2, ctx.canvas.height / 2 + 60);
    }
    
    renderDefeat(ctx) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        
        ctx.fillStyle = '#e74c3c';
        ctx.font = 'bold 48px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('失败！', ctx.canvas.width / 2, ctx.canvas.height / 2);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '24px Microsoft YaHei';
        ctx.fillText('点击任意位置返回菜单', ctx.canvas.width / 2, ctx.canvas.height / 2 + 60);
    }
}

// 地图场景（占位符）
class MapScene extends Scene {
    constructor(gameEngine) {
        super(gameEngine);
    }
    
    init() {
        super.init();
        console.log('地图场景初始化');
    }
    
    render(ctx) {
        super.render(ctx);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '24px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('地图场景 - 开发中', ctx.canvas.width / 2, ctx.canvas.height / 2);
    }
}

// 导出场景类
window.Scene = Scene;
window.MenuScene = MenuScene;
window.BattleScene = BattleScene;
window.MapScene = MapScene; 