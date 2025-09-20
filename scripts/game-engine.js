/**
 * 调兵遣将 - 游戏引擎
 * 负责游戏的核心逻辑、渲染循环和状态管理
 */

class GameEngine {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.isRunning = false;
        this.lastTime = 0;
        this.deltaTime = 0;
        
        // 游戏状态
        this.gameState = {
            currentScene: 'menu',
            turn: 1,
            armyStrength: 100,
            morale: 80,
            gameTime: 0
        };
        
        // 场景管理
        this.scenes = {};
        this.currentScene = null;
        
        // 事件系统
        this.eventListeners = {};
        
        // 初始化
        this.init();
    }
    
    init() {
        // 设置画布尺寸
        this.resizeCanvas();
        
        // 绑定事件
        this.bindEvents();
        
        // 初始化场景
        this.initScenes();
        
        console.log('游戏引擎初始化完成');
    }
    
    resizeCanvas() {
        const container = this.canvas.parentElement;
        const rect = container.getBoundingClientRect();
        
        this.canvas.width = Math.min(800, rect.width - 40);
        this.canvas.height = Math.min(600, rect.height - 40);
    }
    
    bindEvents() {
        // 窗口大小改变事件
        window.addEventListener('resize', () => {
            this.resizeCanvas();
        });
        
        // 画布点击事件
        this.canvas.addEventListener('click', (e) => {
            this.handleCanvasClick(e);
        });
        
        // 画布鼠标移动事件
        this.canvas.addEventListener('mousemove', (e) => {
            this.handleMouseMove(e);
        });
    }
    
    initScenes() {
        // 初始化各个游戏场景
        this.scenes = {
            menu: new MenuScene(this),
            battle: new BattleScene(this),
            map: new MapScene(this)
        };
        
        // 设置默认场景
        this.switchScene('menu');
    }
    
    switchScene(sceneName) {
        if (this.scenes[sceneName]) {
            if (this.currentScene) {
                this.currentScene.exit();
            }
            
            this.currentScene = this.scenes[sceneName];
            this.currentScene.enter();
            this.gameState.currentScene = sceneName;
            
            console.log(`切换到场景: ${sceneName}`);
        }
    }
    
    start() {
        if (!this.isRunning) {
            this.isRunning = true;
            this.gameLoop();
            console.log('游戏开始运行');
        }
    }
    
    stop() {
        this.isRunning = false;
        console.log('游戏停止运行');
    }
    
    gameLoop(currentTime = 0) {
        if (!this.isRunning) return;
        
        // 计算时间差
        this.deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;
        
        // 更新游戏状态
        this.update();
        
        // 渲染画面
        this.render();
        
        // 继续循环
        requestAnimationFrame((time) => this.gameLoop(time));
    }
    
    update() {
        // 更新当前场景
        if (this.currentScene && this.currentScene.update) {
            this.currentScene.update(this.deltaTime);
        }
        
        // 更新游戏时间
        this.gameState.gameTime += this.deltaTime;
        
        // 更新UI显示
        this.updateUI();
    }
    
    render() {
        // 清空画布
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 渲染当前场景
        if (this.currentScene && this.currentScene.render) {
            this.currentScene.render(this.ctx);
        }
    }
    
    updateUI() {
        // 更新回合数
        const turnCounter = document.getElementById('turn-counter');
        if (turnCounter) {
            turnCounter.textContent = this.gameState.turn;
        }
        
        // 更新兵力
        const armyStrength = document.getElementById('army-strength');
        if (armyStrength) {
            armyStrength.textContent = this.gameState.armyStrength;
        }
        
        // 更新士气
        const morale = document.getElementById('morale');
        if (morale) {
            morale.textContent = this.gameState.morale;
        }
        
        // 更新游戏时间
        const gameTime = document.getElementById('game-time');
        if (gameTime) {
            const minutes = Math.floor(this.gameState.gameTime / 60000);
            const seconds = Math.floor((this.gameState.gameTime % 60000) / 1000);
            gameTime.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
    }
    
    handleCanvasClick(e) {
        if (this.currentScene && this.currentScene.handleClick) {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.currentScene.handleClick(x, y);
        }
    }
    
    handleMouseMove(e) {
        if (this.currentScene && this.currentScene.handleMouseMove) {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.currentScene.handleMouseMove(x, y);
        }
    }
    
    // 事件系统
    on(eventName, callback) {
        if (!this.eventListeners[eventName]) {
            this.eventListeners[eventName] = [];
        }
        this.eventListeners[eventName].push(callback);
    }
    
    emit(eventName, data) {
        if (this.eventListeners[eventName]) {
            this.eventListeners[eventName].forEach(callback => {
                callback(data);
            });
        }
    }
    
    // 游戏状态管理
    setGameState(key, value) {
        this.gameState[key] = value;
        this.emit('stateChanged', { key, value });
    }
    
    getGameState(key) {
        return this.gameState[key];
    }
    
    // 工具方法
    getRandomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
    
    getDistance(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    }
}

// 导出游戏引擎类
window.GameEngine = GameEngine; 