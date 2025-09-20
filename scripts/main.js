/**
 * 调兵遣将 - 主入口文件
 * 游戏启动和初始化的主要逻辑
 */

// 游戏全局变量
let gameEngine = null;
let gameStarted = false;

// 页面加载完成后初始化游戏
document.addEventListener('DOMContentLoaded', function() {
    console.log('页面加载完成，开始初始化游戏...');
    
    try {
        // 初始化游戏引擎
        initGame();
        
        // 绑定游戏控制事件
        bindGameEvents();
        
        // 显示游戏状态
        updateGameStatus('游戏初始化完成');
        
        console.log('游戏初始化成功！');
        
    } catch (error) {
        console.error('游戏初始化失败:', error);
        updateGameStatus('游戏初始化失败: ' + error.message);
    }
});

/**
 * 初始化游戏引擎
 */
function initGame() {
    // 检查必要的DOM元素
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) {
        throw new Error('找不到游戏画布元素');
    }
    
    // 创建游戏引擎实例
    gameEngine = new GameEngine('gameCanvas');
    
    // 设置游戏状态
    gameEngine.setGameState('gameStatus', '准备中...');
    
    // 解析URL参数 ?level=level_001
    const params = new URLSearchParams(window.location.search);
    const levelParam = params.get('level');
    if (levelParam) {
        gameEngine.setGameState('levelId', levelParam);
    }

    // 启动游戏循环
    gameEngine.start();
    
    gameStarted = true;
}

/**
 * 绑定游戏控制事件
 */
function bindGameEvents() {
    // 兵种选择按钮事件
    document.querySelectorAll('.unit-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const unitType = this.dataset.unit;
            selectUnitType(unitType);
        });
    });
    
    // 战术按钮事件
    document.querySelectorAll('.tactic-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const tactic = this.dataset.tactic;
            executeTactic(tactic);
        });
    });
    
    // 游戏状态变化事件
    if (gameEngine) {
        gameEngine.on('stateChanged', function(data) {
            console.log('游戏状态变化:', data);
            updateGameStatus(`状态更新: ${data.key} = ${data.value}`);
        });
    }
    
    // 键盘快捷键
    document.addEventListener('keydown', function(e) {
        handleKeyboardShortcuts(e);
    });
    
    // 窗口大小改变事件
    window.addEventListener('resize', function() {
        if (gameEngine) {
            gameEngine.resizeCanvas();
        }
    });
}

/**
 * 选择兵种类型
 */
function selectUnitType(unitType) {
    if (!gameStarted) return;
    
    console.log(`选择兵种: ${unitType}`);
    
    // 更新按钮状态
    document.querySelectorAll('.unit-btn').forEach(btn => {
        btn.classList.remove('selected');
    });
    
    // 高亮选中的按钮
    const selectedBtn = document.querySelector(`[data-unit="${unitType}"]`);
    if (selectedBtn) {
        selectedBtn.classList.add('selected');
    }
    
    // 获取兵种信息
    const unitInfo = UnitFactory.getUnitInfo(unitType);
    if (unitInfo) {
        updateGameStatus(`选择兵种: ${unitInfo.name}`);
    }
}

/**
 * 执行战术指令
 */
function executeTactic(tactic) {
    if (!gameStarted) return;
    
    console.log(`执行战术: ${tactic}`);
    
    // 更新按钮状态
    document.querySelectorAll('.tactic-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // 高亮激活的按钮
    const activeBtn = document.querySelector(`[data-tactic="${tactic}"]`);
    if (activeBtn) {
        activeBtn.classList.add('active');
        setTimeout(() => {
            activeBtn.classList.remove('active');
        }, 1000);
    }
    
    // 根据当前场景执行相应战术
    if (gameEngine && gameEngine.currentScene) {
        const scene = gameEngine.currentScene;
        if (scene.executeTactic) {
            scene.executeTactic(tactic);
        }
    }
    
    updateGameStatus(`执行战术: ${getTacticName(tactic)}`);
}

/**
 * 获取战术名称
 */
function getTacticName(tactic) {
    const tacticNames = {
        'attack': '攻击',
        'defend': '防守',
        'retreat': '撤退'
    };
    return tacticNames[tactic] || tactic;
}

/**
 * 处理键盘快捷键
 */
function handleKeyboardShortcuts(e) {
    switch (e.key) {
        case '1':
        case '2':
        case '3':
            // 快速选择兵种
            const unitTypes = ['infantry', 'cavalry', 'archer'];
            const index = parseInt(e.key) - 1;
            if (index >= 0 && index < unitTypes.length) {
                selectUnitType(unitTypes[index]);
            }
            break;
            
        case 'a':
        case 'A':
            // 快速攻击
            executeTactic('attack');
            break;
            
        case 'd':
        case 'D':
            // 快速防守
            executeTactic('defend');
            break;
            
        case 'r':
        case 'R':
            // 快速撤退
            executeTactic('retreat');
            break;
            
        case 'Escape':
            // 返回菜单
            if (gameEngine) {
                gameEngine.switchScene('menu');
            }
            break;
            
        case 'F11':
            // 全屏切换
            toggleFullscreen();
            break;
    }
}

/**
 * 切换全屏模式
 */
function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.log('全屏模式切换失败:', err);
        });
    } else {
        document.exitFullscreen();
    }
}

/**
 * 更新游戏状态显示
 */
function updateGameStatus(message) {
    const statusElement = document.getElementById('game-status');
    if (statusElement) {
        statusElement.textContent = message;
        
        // 添加状态更新动画
        statusElement.style.opacity = '0.7';
        setTimeout(() => {
            statusElement.style.opacity = '1';
        }, 200);
    }
    
    console.log('状态更新:', message);
}

/**
 * 游戏暂停/恢复
 */
function toggleGamePause() {
    if (!gameEngine) return;
    
    if (gameEngine.isRunning) {
        gameEngine.stop();
        updateGameStatus('游戏已暂停');
    } else {
        gameEngine.start();
        updateGameStatus('游戏已恢复');
    }
}

/**
 * 重新开始游戏
 */
function restartGame() {
    if (!gameEngine) return;
    
    if (confirm('确定要重新开始游戏吗？')) {
        // 重置游戏状态
        gameEngine.setGameState('turn', 1);
        gameEngine.setGameState('armyStrength', 100);
        gameEngine.setGameState('morale', 80);
        gameEngine.setGameState('gameTime', 0);
        
        // 切换到战斗场景
        gameEngine.switchScene('battle');
        
        updateGameStatus('游戏已重新开始');
    }
}

/**
 * 显示游戏帮助
 */
function showGameHelp() {
    const helpText = `
调兵遣将 - 游戏帮助

基本操作:
- 鼠标点击: 选择单位、移动单位
- 1-3键: 快速选择兵种
- A键: 攻击指令
- D键: 防守指令
- R键: 撤退指令
- ESC键: 返回菜单
- F11键: 全屏切换

兵种介绍:
- 步兵: 基础单位
- 骑兵: 机动单位
- 弓箭手: 远程单位
- 长枪兵: 防御单位
- 重装步兵: 重型单位

战术指令:
- 攻击: 攻击敌人
- 防守: 提升防御
- 撤退: 移动到安全位置

胜利条件: 消灭所有敌方单位
失败条件: 我方单位全部阵亡

注意: 游戏战斗系统正在重新设计中...
    `;
    
    alert(helpText);
}

/**
 * 游戏性能监控
 */
function startPerformanceMonitoring() {
    if (!gameEngine) return;
    
    let frameCount = 0;
    let lastTime = performance.now();
    
    function monitorPerformance() {
        frameCount++;
        const currentTime = performance.now();
        
        if (currentTime - lastTime >= 1000) {
            const fps = Math.round((frameCount * 1000) / (currentTime - lastTime));
            console.log(`游戏FPS: ${fps}`);
            
            // 如果FPS过低，给出警告
            if (fps < 30) {
                console.warn('游戏性能较低，FPS:', fps);
            }
            
            frameCount = 0;
            lastTime = currentTime;
        }
        
        requestAnimationFrame(monitorPerformance);
    }
    
    requestAnimationFrame(monitorPerformance);
}

/**
 * 错误处理和日志记录
 */
window.addEventListener('error', function(e) {
    console.error('游戏运行时错误:', e.error);
    updateGameStatus('游戏出现错误，请刷新页面');
});

// 在控制台输出游戏信息
console.log(`
╔══════════════════════════════════════════════════════════════╗
║                    调兵遣将 (DBQJ)                          ║
║                    战争策略游戏                              ║
║                                                              ║
║  游戏已成功启动！                                            ║
║  使用 showGameHelp() 查看游戏帮助                           ║
║  使用 startPerformanceMonitoring() 启动性能监控             ║
║                                                              ║
║  注意: 战斗系统已清理，等待重新设计...                      ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
`);

// 将一些有用的函数暴露到全局作用域
window.showGameHelp = showGameHelp;
window.startPerformanceMonitoring = startPerformanceMonitoring;
window.toggleGamePause = toggleGamePause;
window.restartGame = restartGame; 