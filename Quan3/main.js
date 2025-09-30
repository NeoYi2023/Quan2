(() => {
  let canvas, ctx;
  let running = true;
  // 最近一次解析到的配置快照（用于掉落表）
  let lastParsedConfig = null;
  let lastTime = 0;
  let fpsEl;
  let frames = 0;
  let fps = 0;
  let fpsTimer = 0;

  const Mode = {
    MAP: 'MAP',
    BATTLE: 'BATTLE',
  };

  // 战斗系统数据结构
  const Card = {
    id: '',
    formation: null, // Formation 对象
    unit: null, // Unit 对象
  };

  const Formation = {
    id: '',
    name: '',
    shape: [], // 二维数组表示形状，1表示有格子，0表示空
    canRotate: true, // 骑兵为false
    canMirror: false, // 所有牌都为false
  };

  const Battlefield = {
    id: '',
    name: '',
    width: 20,
    height: 8,
    maxCardsPerRound: 3,
    playerArea: { x: 0, y: 0, width: 5, height: 8 }, // 玩家可放置区域
    enemyArea: { x: 15, y: 0, width: 5, height: 8 }, // 敌人可放置区域
    enemyRules: {
      totalPower: 100,
      formationCount: 3,
      maxPowerDiff: 10,
      minSinglePower: 5
    }
  };

  const battleState = {
    battlefield: null,
    playerDeck: [], // 玩家牌库
    playerHand: [], // 玩家手牌
    playerField: [], // 玩家战场上的牌
    enemyField: [], // 敌人战场上的牌
    currentRound: 1,
    phase: 'PLACEMENT', // PLACEMENT, BATTLE, ROUND_END
    battleResult: null, // 'WIN', 'LOSE', null
    prisoners: [], // 俘虏列表
  };

  const camera = {
    x: 0,
    y: 0,
    scale: 1,
    minScale: 0.6,
    maxScale: 2.0,
  };

  const world = {
    width: 3000,
    height: 2000,
    sackCooldownSec: 60,
    productionTickSec: 2,
    locations: [],
    patrols: [], // 巡逻配置
    patrolUnits: [], // 当前存活的巡逻单位
  };

  const player = {
    x: 400,
    y: 400,
    speed: 200, // 世界单位/秒
    targetX: null,
    targetY: null,
    radius: 18,
    level: 1,
    exp: 0,
    expToNext: 100,
    resources: { gold: 0, wood: 0 },
  };

  const state = {
    t: 0,
    mode: Mode.MAP,
    battle: {
      active: false,
      startedAt: 0,
      durationSec: 3,
      result: null, // 'win' | 'lose'
      pendingLocation: null,
    },
    prodAccum: 0,
    messages: [],
    autosaveAccum: 0,
  };

  // 迷雾与可视
  const visibility = {
    tileUnit: 100, // 把“1 单位”近似为 100 世界像素
    radius: 300, // 默认 3 单位 ≈ 300
    lastRevealX: null,
    lastRevealY: null,
    fogCanvas: null,
    fogCtx: null,
  };

  // 选中/拖拽手牌状态（战斗放置用）
  let selectedHandCardId = null; // 兼容旧的“点选”逻辑
  let selectedHandRotation = 0; // 兼容旧的“点选”逻辑：0/1/2/3 -> 0/90/180/270
  let draggingCardId = null;
  let draggingRotation = 0; // 0/1/2/3
  let draggingGrid = null; // {x,y}

  let startBattleBtn = null;
  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    fpsEl = document.getElementById('fps');
    const toggleBtn = document.getElementById('toggle');
    toggleBtn.addEventListener('click', () => {
      running = !running;
      toggleBtn.textContent = running ? '暂停' : '继续';
    });

    // 输入：点击
    canvas.addEventListener('click', (e) => {
      if (state.mode === Mode.MAP) {
        const worldPos = screenToWorld(e.offsetX, e.offsetY);
        setPlayerTarget(worldPos.x, worldPos.y);
        return;
      }
      if (state.mode === Mode.BATTLE && battleState.battlefield) {
        // battle 模式下点击不做放置（改为拖拽放置）
        return;
      }
    });

    // 鼠标按下：开始拖拽手牌
    canvas.addEventListener('mousedown', (e) => {
      if (state.mode !== Mode.BATTLE || !battleState.battlefield) return;
      const handY = canvas.height - 120;
      const mx = e.offsetX, my = e.offsetY;
      if (my >= handY) {
        let hitIndex = -1;
        for (let index = 0; index < battleState.playerHand.length; index++) {
          const cardX = 10 + index * 80;
          const cardY = handY + 30;
          if (mx >= cardX && mx <= cardX + 70 && my >= cardY && my <= cardY + 80) {
            hitIndex = index;
            break;
          }
        }
        if (hitIndex !== -1) {
          const card = battleState.playerHand[hitIndex];
          draggingCardId = card.id;
          draggingRotation = 0;
          selectedHandCardId = null; // 关闭旧的选中模式
          selectedHandRotation = 0;
          draggingGrid = screenToBattleGrid(mx, my);
          pushMessage('拖动到战场放置 | R旋转');
        }
      }
    });

    // 鼠标移动：更新拖拽预览位置
    canvas.addEventListener('mousemove', (e) => {
      if (state.mode !== Mode.BATTLE || !battleState.battlefield) return;
      if (!draggingCardId) return;
      draggingGrid = screenToBattleGrid(e.offsetX, e.offsetY);
    });

    // 鼠标抬起：尝试放置或返回手牌
    canvas.addEventListener('mouseup', (e) => {
      if (state.mode !== Mode.BATTLE || !battleState.battlefield) return;
      if (!draggingCardId) return;
      const grid = screenToBattleGrid(e.offsetX, e.offsetY);
      let placed = false;
      if (grid && battleState.phase === 'PLACEMENT') {
        placed = placeCardOnField(draggingCardId, grid.x, grid.y, (draggingRotation % 4) * 90);
      }
      if (!placed) {
        pushMessage('位置无效，已返回手牌');
      }
      draggingCardId = null;
      draggingRotation = 0;
      draggingGrid = null;
    });

    // 缩放：滚轮
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const scaleBefore = camera.scale;
      const zoomFactor = Math.exp(-e.deltaY * 0.001);
      camera.scale = clamp(camera.scale * zoomFactor, camera.minScale, camera.maxScale);
      // 以鼠标点为锚点缩放，调整相机位置
      const mx = e.offsetX;
      const my = e.offsetY;
      const wxBefore = (mx - canvas.width / 2) / scaleBefore + camera.x;
      const wyBefore = (my - canvas.height / 2) / scaleBefore + camera.y;
      const wxAfter = (mx - canvas.width / 2) / camera.scale + camera.x;
      const wyAfter = (my - canvas.height / 2) / camera.scale + camera.y;
      camera.x += wxBefore - wxAfter;
      camera.y += wyBefore - wyAfter;
      clampCameraToWorld();
    }, { passive: false });

    // 全局键盘事件处理（避免重复监听）
    window.addEventListener('keydown', (e) => {
      if (popupVisible) {
        if (e.key === 'Escape') {
          e.preventDefault();
          hidePopup();
          return;
        }
        if (e.key.toLowerCase() === 'c') {
          e.preventDefault();
          decideAction('capture');
          return;
        }
        if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          decideAction('sack');
          return;
        }
        if (e.key.toLowerCase() === 'd') {
          e.preventDefault();
          decideAction('destroy');
          return;
        }
        return;
      }
      // 非弹窗状态的键盘事件
      if (e.code === 'Space') {
        // 空格键：战斗控制
        if (state.mode === Mode.BATTLE && battleState.battlefield) {
          if (battleState.phase === 'PLACEMENT') {
            startBattleRound();
          }
        } else if (state.mode === Mode.MAP) {
          state.mode = Mode.BATTLE;
          pushMessage('切换到战斗模式');
        } else {
          state.mode = Mode.MAP;
          pushMessage('切换到地图模式');
        }
      }
      // 清除存档快捷键：Shift+R（避免与刷新冲突）
      if (e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        clearSave();
      }
      // R 键：旋转（拖拽中优先，其次选中）
      if (e.key.toLowerCase() === 'r') {
        if (state.mode === Mode.BATTLE && battleState.phase === 'PLACEMENT') {
          if (draggingCardId) {
            draggingRotation = (draggingRotation + 1) % 4;
            pushMessage(`旋转: ${draggingRotation * 90}°`);
          } else if (selectedHandCardId) {
            selectedHandRotation = (selectedHandRotation + 1) % 4;
            pushMessage(`旋转: ${selectedHandRotation * 90}°`);
          }
        }
      }
    });

    centerCameraOn(player.x, player.y);
    lastTime = performance.now();
    requestAnimationFrame(loop);

    // 弹窗元素
    popup = setupPopup();
    // 确保弹窗初始状态是隐藏的
    hidePopup();

    // 初始化迷雾
    setupFog();
    revealAt(player.x, player.y, visibility.radius);

    // 读取存档
    loadGame();
    // 尝试加载配置（占位，如不存在则忽略）
    tryLoadConfigs();

    // 战斗开始按钮（DOM 叠加）
    startBattleBtn = document.createElement('button');
    startBattleBtn.id = 'btn-start-battle';
    startBattleBtn.textContent = '开始战斗';
    Object.assign(startBattleBtn.style, {
      position: 'fixed',
      right: '20px',
      bottom: '140px',
      padding: '8px 12px',
      background: '#22c55e',
      color: '#fff',
      border: 'none',
      borderRadius: '6px',
      fontFamily: 'system-ui, Arial',
      fontSize: '14px',
      cursor: 'pointer',
      zIndex: '9999',
      display: 'none',
      boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
    });
    startBattleBtn.addEventListener('click', () => {
      if (state.mode === Mode.BATTLE && battleState.battlefield && battleState.phase === 'PLACEMENT') {
        startBattleRound();
      }
    });
    document.body.appendChild(startBattleBtn);
  }

  function loop(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    // FPS 统计
    frames += 1;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      fps = Math.round(frames / fpsTimer);
      frames = 0;
      fpsTimer = 0;
      if (fpsEl) fpsEl.textContent = `FPS: ${fps}`;
    }

    if (running) {
      update(dt);
      render();
    } else {
      render(true);
    }

    requestAnimationFrame(loop);
  }

  function update(dt) {
    state.t += dt;
    if (state.mode === Mode.MAP) {
      updateMap(dt);
    } else if (state.mode === Mode.BATTLE) {
      updateBattle(dt);
    }
    // 资源产出（仅地图模式）
    if (state.mode === Mode.MAP) {
      state.prodAccum += dt;
      if (state.prodAccum >= world.productionTickSec) {
        doProductionTick(state.prodAccum);
        state.prodAccum = 0;
      }
    }
    // 自动存档（每30秒）
    state.autosaveAccum += dt;
    if (state.autosaveAccum >= 30) {
      saveGame();
      state.autosaveAccum = 0;
    }
  }

  function updateMap(dt) {
    // 更新巡逻系统
    updatePatrols(dt);
    
    // 直线匀速移动
    if (player.targetX != null && player.targetY != null) {
      const dx = player.targetX - player.x;
      const dy = player.targetY - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) {
        player.x = player.targetX;
        player.y = player.targetY;
        player.targetX = player.targetY = null;
      } else {
        const step = player.speed * dt;
        const nx = dx / dist;
        const ny = dy / dist;
        const move = Math.min(step, dist);
        player.x += nx * move;
        player.y += ny * move;
      }
      // 边界
      player.x = clamp(player.x, 0, world.width);
      player.y = clamp(player.y, 0, world.height);
      // 相机跟随（平滑）
      smoothCenterCameraOn(player.x, player.y, 0.12);
      clampCameraToWorld();
    }

    // 迷雾：按位移阈值揭开
    const needInit = visibility.lastRevealX == null;
    const movedDist = needInit ? Infinity : Math.hypot(player.x - visibility.lastRevealX, player.y - visibility.lastRevealY);
    if (needInit || movedDist > visibility.radius * 0.5) {
      revealAt(player.x, player.y, visibility.radius);
    }
  }

  function render(paused = false) {
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    if (state.mode === Mode.MAP) {
      renderMap();
    } else if (state.mode === Mode.BATTLE) {
      renderBattle();
    }

    // 顶部 HUD
    ctx.fillStyle = '#e6e8f2';
    ctx.font = '16px system-ui, Arial';
    ctx.fillText(`模式: ${state.mode}  缩放: ${camera.scale.toFixed(2)}x`, 20, 24);
    ctx.fillText('提示：点击移动；滚轮缩放；空格切换模式', 20, 44);
    // HUD 资源与经验
    ctx.fillText(`Lv.${player.level}  EXP: ${player.exp}/${player.expToNext}  Gold: ${player.resources.gold}  Wood: ${player.resources.wood}`, 20, 64);
    
    // 右上角显示主角坐标和相机信息
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e6e8f2';
    ctx.font = '14px system-ui, Arial';
    ctx.fillText(`主角世界坐标: (${Math.round(player.x)}, ${Math.round(player.y)})`, width - 20, 30);
    ctx.fillText(`主角屏幕坐标: (${Math.round(player.x - camera.x)}, ${Math.round(player.y - camera.y)})`, width - 20, 50);
    ctx.fillText(`相机位置: (${Math.round(camera.x)}, ${Math.round(camera.y)})`, width - 20, 70);
    ctx.fillText(`缩放级别: ${camera.scale.toFixed(2)}x`, width - 20, 90);
    ctx.textAlign = 'left'; // 重置对齐方式

    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#e6e8f2';
      ctx.font = '28px system-ui, Arial';
      ctx.fillText('暂停中', width / 2 - 50, height / 2);
    }

    // HUD 消息提示（右下角）
    renderMessages();
  }

  function renderMap() {
    const { width, height } = canvas;
    // 背景
    ctx.fillStyle = '#0f1220';
    ctx.fillRect(0, 0, width, height);

    // 相机变换
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);

    // 世界边框
    ctx.strokeStyle = '#39415e';
    ctx.lineWidth = 2 / camera.scale;
    ctx.strokeRect(0, 0, world.width, world.height);

    // 网格（稀疏）
    const grid = 200;
    ctx.strokeStyle = 'rgba(100,120,160,0.2)';
    ctx.lineWidth = 1 / camera.scale;
    for (let gx = 0; gx <= world.width; gx += grid) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, world.height);
      ctx.stroke();
    }
    for (let gy = 0; gy <= world.height; gy += grid) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(world.width, gy);
      ctx.stroke();
    }

    // 地点
    world.locations.forEach((loc) => {
      const destroyed = !!loc.destroyed;
      const onCd = isLocationOnCooldown(loc);
      const color = destroyed ? '#6b7280' : (loc.type === 'Castle' ? '#d46a6a' : '#69c48a');
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(loc.x, loc.y, 18, 0, Math.PI * 2);
      ctx.fill();
      if (onCd) {
        // 冷却描边
        ctx.strokeStyle = '#ffd36e';
        ctx.lineWidth = 3 / camera.scale;
        ctx.beginPath();
        ctx.arc(loc.x, loc.y, 22, 0, Math.PI * 2);
        ctx.stroke();
        // 剩余秒数
        ctx.fillStyle = '#ffd36e';
        ctx.font = `${12 / camera.scale}px system-ui, Arial`;
        ctx.fillText(`${Math.ceil(getCooldownRemaining(loc))}s`, loc.x - 12 / camera.scale, loc.y - 24 / camera.scale);
      }
      if (destroyed) {
        // 画 X 标记
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3 / camera.scale;
        ctx.beginPath();
        ctx.moveTo(loc.x - 16, loc.y - 16);
        ctx.lineTo(loc.x + 16, loc.y + 16);
        ctx.moveTo(loc.x + 16, loc.y - 16);
        ctx.lineTo(loc.x - 16, loc.y + 16);
        ctx.stroke();
      }
      ctx.fillStyle = '#e6e8f2';
      ctx.font = `${14 / camera.scale}px system-ui, Arial`;
      ctx.fillText(loc.name, loc.x + 22, loc.y + 5);
    });

    // 巡逻单位
    world.patrolUnits.forEach((unit) => {
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.arc(unit.x, unit.y, 8, 0, Math.PI * 2);
      ctx.fill();
      
      // 巡逻单位名称
      ctx.fillStyle = '#ffd36e';
      ctx.font = `${10 / camera.scale}px system-ui, Arial`;
      ctx.fillText(unit.name || '巡逻兵', unit.x + 12, unit.y - 5);
    });

    // 玩家
    ctx.fillStyle = '#49b66e';
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();

    // 目标点
    if (player.targetX != null && player.targetY != null) {
      ctx.strokeStyle = '#ffd36e';
      ctx.lineWidth = 2 / camera.scale;
      ctx.beginPath();
      ctx.arc(player.targetX, player.targetY, 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 迷雾覆盖（永久去雾：已走区域透明，未走为黑幕）
    if (visibility.fogCanvas) {
      ctx.drawImage(visibility.fogCanvas, 0, 0);
    }

    ctx.restore();

    // 近距离地点交互提示与弹窗
    const near = findNearestLocation(player.x, player.y, 48);
    if (near) {
      const status = near.destroyed ? '（已摧毁）' : (isLocationOnCooldown(near) ? `（冷却中 ${Math.ceil(getCooldownRemaining(near))}s）` : '');
      showPopup(`发现地点：${near.name}（${near.type}）${status}\n关系：${near.relation}\nC占领 / S洗劫 / D摧毁，敌对将进入战斗`);
    } else {
      hidePopup();
    }
  }

  function renderBattle() {
    const { width, height } = canvas;
    ctx.fillStyle = '#1b233a';
    ctx.fillRect(0, 0, width, height);
    
    if (battleState.battlefield) {
      renderBattlefield();
    } else {
      // 占位战斗：简单进度条
      const elapsed = (performance.now() - state.battle.startedAt) / 1000;
      const ratio = Math.min(1, elapsed / state.battle.durationSec);
      const w = 400;
      ctx.fillStyle = '#c879ff';
      ctx.fillRect(width / 2 - w / 2, height / 2 - 20, w * ratio, 40);
      ctx.fillStyle = '#e6e8f2';
      ctx.font = '24px system-ui, Arial';
      ctx.fillText('BATTLE（占位）', width / 2 - 80, height / 2 - 40);
      if (state.battle.result) {
        ctx.fillText(`结果：${state.battle.result === 'win' ? '胜利' : '失败'}（Enter 返回）`, width / 2 - 160, height / 2 + 70);
      }
    }

    // 更新“开始战斗”按钮可见性
    if (startBattleBtn) {
      const show = state.mode === Mode.BATTLE && battleState.battlefield && battleState.phase === 'PLACEMENT';
      startBattleBtn.style.display = show ? 'block' : 'none';
    }
  }

  function renderBattlefield() {
    const battlefield = battleState.battlefield;
    if (!battlefield) return;
    
    const { width, height } = canvas;
    
    // 计算战场在屏幕上的位置和大小
    const cellSize = 40;
    const battlefieldWidth = battlefield.width * cellSize;
    const battlefieldHeight = battlefield.height * cellSize;
    const startX = (width - battlefieldWidth) / 2;
    const startY = (height - battlefieldHeight) / 2;
    
    // 绘制战场背景
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(startX, startY, battlefieldWidth, battlefieldHeight);
    
    // 绘制网格
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    for (let x = 0; x <= battlefield.width; x++) {
      const lineX = startX + x * cellSize;
      ctx.beginPath();
      ctx.moveTo(lineX, startY);
      ctx.lineTo(lineX, startY + battlefieldHeight);
      ctx.stroke();
    }
    for (let y = 0; y <= battlefield.height; y++) {
      const lineY = startY + y * cellSize;
      ctx.beginPath();
      ctx.moveTo(startX, lineY);
      ctx.lineTo(startX + battlefieldWidth, lineY);
      ctx.stroke();
    }
    
    // 绘制玩家区域
    ctx.fillStyle = 'rgba(0, 255, 0, 0.1)';
    ctx.fillRect(
      startX + battlefield.playerArea.x * cellSize,
      startY + battlefield.playerArea.y * cellSize,
      battlefield.playerArea.width * cellSize,
      battlefield.playerArea.height * cellSize
    );
    
    // 绘制敌人区域
    ctx.fillStyle = 'rgba(255, 0, 0, 0.1)';
    ctx.fillRect(
      startX + battlefield.enemyArea.x * cellSize,
      startY + battlefield.enemyArea.y * cellSize,
      battlefield.enemyArea.width * cellSize,
      battlefield.enemyArea.height * cellSize
    );
    
    // 绘制玩家单位
    battleState.playerField.forEach(card => {
      renderCard(card, startX, startY, cellSize, '#4CAF50');
    });
    
    // 绘制敌人单位
    battleState.enemyField.forEach(card => {
      renderCard(card, startX, startY, cellSize, '#F44336');
    });
    
    // 绘制UI信息
    renderBattleUI();

    // 拖拽预览（覆盖在最上层）
    if (state.mode === Mode.BATTLE && battleState.phase === 'PLACEMENT' && draggingCardId && draggingGrid) {
      const card = battleState.playerHand.find(c => c.id === draggingCardId);
      const formation = card ? getFormationById(card.formationId) : null;
      if (formation) {
        const rotDeg = (draggingRotation % 4) * 90;
        const shape2d = getRotatedShape(formation.shape, rotDeg);
        // 合法性检测
        let valid = true;
        outer: for (let dy = 0; dy < shape2d.length; dy++) {
          for (let dx = 0; dx < shape2d[dy].length; dx++) {
            if (shape2d[dy][dx] !== 1) continue;
            const gx = draggingGrid.x + dx;
            const gy = draggingGrid.y + dy;
            // 检查区域
            if (gx < battlefield.playerArea.x || gx >= battlefield.playerArea.x + battlefield.playerArea.width ||
                gy < battlefield.playerArea.y || gy >= battlefield.playerArea.y + battlefield.playerArea.height) {
              valid = false; break outer;
            }
            // 重叠检测
            if (isPositionOccupied(gx, gy)) { valid = false; break outer; }
          }
        }
        // 颜色：合法绿色，非法红色
        const fillColor = valid ? 'rgba(76, 175, 80, 0.6)' : 'rgba(244, 67, 54, 0.6)';
        const strokeColor = valid ? '#b7f5b3' : '#ffb3b3';
        for (let dy = 0; dy < shape2d.length; dy++) {
          for (let dx = 0; dx < shape2d[dy].length; dx++) {
            if (shape2d[dy][dx] !== 1) continue;
            const x = startX + (draggingGrid.x + dx) * cellSize;
            const y = startY + (draggingGrid.y + dy) * cellSize;
            ctx.fillStyle = fillColor;
            ctx.fillRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
          }
        }
      }
    }
  }

  function renderCard(card, startX, startY, cellSize, color) {
    const formation = card.formation;
    const shape = getRotatedShape(formation.shape, card.rotation || 0);
    
    ctx.fillStyle = color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    
    for (let dy = 0; dy < shape.length; dy++) {
      for (let dx = 0; dx < shape[dy].length; dx++) {
        if (shape[dy][dx] === 1) {
          const x = startX + (card.x + dx) * cellSize;
          const y = startY + (card.y + dy) * cellSize;
          
          ctx.fillRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
          ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
          
          // 血条
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(x + 3, y + 3, cellSize - 6, 6);
          const hpRatio = Math.max(0, Math.min(1, (card.hp || 0) / (card.maxHp || 1)));
          ctx.fillStyle = '#67e8f9';
          ctx.fillRect(x + 3, y + 3, (cellSize - 6) * hpRatio, 6);
          ctx.strokeStyle = '#e5e7eb';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 3, y + 3, cellSize - 6, 6);
          
          // 战力数值
          ctx.fillStyle = '#fff';
          ctx.font = '12px system-ui, Arial';
          ctx.textAlign = 'center';
          ctx.fillText(Math.round(card.power).toString(), x + cellSize / 2, y + cellSize - 6);
          ctx.fillStyle = color;
        }
      }
    }
  }

  function renderBattleUI() {
    const { width, height } = canvas;
    // 顶部信息区（统一在左上角，避免重叠）
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(10, 10, 280, 74);
    ctx.fillStyle = '#e6e8f2';
    ctx.font = '14px system-ui, Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`第 ${battleState.currentRound} 轮`, 20, 30);
    ctx.fillText(`阶段: ${battleState.phase}`, 20, 50);
    if (battleState.phase === 'PLACEMENT') {
      const limit = 5;
      const used = battleState.playerPlacedThisRound || 0;
      ctx.fillText(`布置：${used}/${limit}（拖拽放置，R旋转）`, 20, 70);
    } else if (battleState.phase === 'BATTLE') {
      ctx.fillText('战斗中…', 20, 70);
    }
    ctx.restore();

    // 底部手牌栏
    const handY = height - 120;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(0, handY, width, 120);
    ctx.fillStyle = '#fff';
    ctx.font = '14px system-ui, Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`手牌 (${battleState.playerHand.length}/8):`, 10, handY + 20);
    
    battleState.playerHand.forEach((card, index) => {
      const cardX = 10 + index * 80;
      const cardY = handY + 30;
      
      ctx.fillStyle = '#4CAF50';
      ctx.fillRect(cardX, cardY, 70, 80);
      // 选中高亮
      if (card.id === selectedHandCardId) {
        ctx.strokeStyle = '#ffd36e';
        ctx.lineWidth = 3;
        ctx.strokeRect(cardX - 2, cardY - 2, 74, 84);
      }

      // 在卡牌内绘制队形预览（俄罗斯方块形状）
      try {
        const formation = getFormationById(card.formationId);
        if (formation) {
          const previewPad = 6;
          const nameAreaH = 26; // 留给文字
          const previewX = cardX + previewPad;
          const previewY = cardY + previewPad;
          const previewW = 70 - previewPad * 2;
          const previewH = 80 - previewPad * 2 - nameAreaH;
          // 选中时使用当前旋转角度预览
          const rotDeg = (card.id === selectedHandCardId) ? selectedHandCardRotationDeg() : 0;
          const shape2d = getRotatedShape(formation.shape, rotDeg);
          const rows = shape2d.length;
          const cols = shape2d[0].length;
          const cell = Math.max(6, Math.min(previewW / cols, previewH / rows));
          const offX = previewX + (previewW - cols * cell) / 2;
          const offY = previewY + (previewH - rows * cell) / 2;
          for (let ry = 0; ry < rows; ry++) {
            for (let rx = 0; rx < cols; rx++) {
              if (shape2d[ry][rx] === 1) {
                const px = offX + rx * cell;
                const py = offY + ry * cell;
                ctx.fillStyle = '#73d13d';
                ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1;
                ctx.strokeRect(px + 1, py + 1, cell - 2, cell - 2);
              }
            }
          }
        }
      } catch (e) {
        // 忽略预览错误，继续绘制文字
      }
      
      ctx.fillStyle = '#fff';
      ctx.font = '10px system-ui, Arial';
      ctx.textAlign = 'center';
      ctx.fillText(card.unitId || 'Unknown', cardX + 35, cardY + 62);
      ctx.fillText(card.formationId || 'Unknown', cardX + 35, cardY + 76);
    });
    
    // 右上角去除重叠信息，改在左上角统一显示
  }

  // 屏幕坐标 -> 战场网格坐标
  function screenToBattleGrid(sx, sy) {
    const battlefield = battleState.battlefield;
    if (!battlefield) return null;
    const cellSize = 40;
    const battlefieldWidth = battlefield.width * cellSize;
    const battlefieldHeight = battlefield.height * cellSize;
    const startX = (canvas.width - battlefieldWidth) / 2;
    const startY = (canvas.height - battlefieldHeight) / 2;
    const gx = Math.floor((sx - startX) / cellSize);
    const gy = Math.floor((sy - startY) / cellSize);
    if (gx < 0 || gy < 0 || gx >= battlefield.width || gy >= battlefield.height) return null;
    return { x: gx, y: gy };
  }

  function selectedHandCardRotationDeg() {
    // 0->0, 1->90, 2->180, 3->270
    return (selectedHandRotation % 4) * 90;
  }

  // 交互与弹窗
  let popup;
  let popupVisible = false;
  function setupPopup() {
    const el = document.getElementById('popup');
    const title = document.getElementById('popup-title');
    const content = document.getElementById('popup-content');
    const btnClose = document.getElementById('popup-close');
    const btnCap = document.getElementById('popup-action-capture');
    const btnSack = document.getElementById('popup-action-sack');
    const btnDestroy = document.getElementById('popup-action-destroy');
    
    btnClose.addEventListener('click', () => hidePopup());
    btnCap.addEventListener('click', () => decideAction('capture'));
    btnSack.addEventListener('click', () => decideAction('sack'));
    btnDestroy.addEventListener('click', () => decideAction('destroy'));
    return { el, title, content };
  }

  // 迷雾实现
  function setupFog() {
    const fc = document.createElement('canvas');
    fc.width = world.width;
    fc.height = world.height;
    const fctx = fc.getContext('2d');
    fctx.fillStyle = '#000000';
    fctx.fillRect(0, 0, fc.width, fc.height);
    visibility.fogCanvas = fc;
    visibility.fogCtx = fctx;
  }
  function revealAt(x, y, r) {
    if (!visibility.fogCtx) return;
    const fctx = visibility.fogCtx;
    fctx.save();
    fctx.globalCompositeOperation = 'destination-out';
    const grad = fctx.createRadialGradient(x, y, r * 0.6, x, y, r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = grad;
    fctx.beginPath();
    fctx.arc(x, y, r, 0, Math.PI * 2);
    fctx.fill();
    fctx.restore();
    visibility.lastRevealX = x;
    visibility.lastRevealY = y;
  }

  function showPopup(text) {
    if (!popup) return;
    popup.content.textContent = text;
    popup.el.classList.remove('hidden');
    popupVisible = true;
    // 确保显示
    popup.el.style.display = 'grid';
    popup.el.style.visibility = 'visible';
    popup.el.style.opacity = '1';
  }
  function hidePopup() {
    if (!popup) return;
    popup.el.classList.add('hidden');
    popupVisible = false;
    
    // 多重隐藏方案
    popup.el.style.display = 'none';
    popup.el.style.visibility = 'hidden';
    popup.el.style.opacity = '0';
    popup.el.style.pointerEvents = 'none';
    popup.el.style.zIndex = '-1';
  }
  function findNearestLocation(x, y, maxDist) {
    let best = null;
    let bd = Infinity;
    for (const loc of world.locations) {
      const d = Math.hypot(loc.x - x, loc.y - y);
      if (d < maxDist && d < bd) { best = loc; bd = d; }
    }
    return best;
  }
  function decideAction(action) {
    const near = findNearestLocation(player.x, player.y, 60);
    if (!near) return;
    if (near.destroyed) { hidePopup(); return; }
    if (isLocationOnCooldown(near) && action !== 'destroy') { hidePopup(); return; }
    if (near.relation === 'Hostile' && action !== 'sack' && action !== 'destroy') {
      // 敌对默认进入战斗
      startBattle(near);
      hidePopup();
      return;
    }
    if (action === 'capture') {
      near.relation = 'Friendly';
      // 奖励：按 captureDropTableId 派发
      grantDropsFor(near.captureDropTableId);
    } else if (action === 'sack') {
      // 奖励：按 sackDropTableId 派发，并设置地点重生CD
      grantDropsFor(near.sackDropTableId);
      near.sackedAt = performance.now();
    } else if (action === 'destroy') {
      // 奖励：按 destroyDropTableId 派发
      grantDropsFor(near.destroyDropTableId);
      near.destroyed = true;
    }
    hidePopup();
    saveGame();
  }

  // 最小战斗流程占位
  function startBattle(location) {
    // 使用新的战斗系统
    if (initBattle('battle_1')) {
      hidePopup();
      state.battle.pendingLocation = location;
    } else {
      // 回退到简化战斗
      hidePopup();
      state.mode = Mode.BATTLE;
      state.battle.active = true;
      state.battle.startedAt = performance.now();
      state.battle.result = null;
      state.battle.pendingLocation = location;
    }
  }
  // 根据 dropTableId 发放奖励（示例：只处理 gold/wood 两种资源）
  function grantDropsFor(dropTableId) {
    if (!dropTableId || !state || !Array.isArray(state.messages)) return;
    const conf = lastParsedConfig;
    if (!conf || !conf.dropTables) return;
    const entries = conf.dropTables.get(dropTableId);
    if (!entries || !entries.length) return;
    let summary = [];
    for (const it of entries) {
      const qty = randInt(it.min || 0, it.max || 0);
      if (qty <= 0) continue;
      if (it.itemId === 'gold') {
        player.resources.gold += qty;
        summary.push(`金+${qty}`);
      } else if (it.itemId === 'wood') {
        player.resources.wood += qty;
        summary.push(`木+${qty}`);
      }
    }
    if (summary.length) pushMessage(`获得奖励：${summary.join('，')}`);
  }
  function randInt(a, b) {
    const min = Math.floor(Math.min(a, b));
    const max = Math.floor(Math.max(a, b));
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // ========== 战斗系统核心功能 ==========
  
  // 牌库管理
  function initPlayerDeck() {
    // 初始化玩家牌库：优先使用配置中的 Cards
    battleState.playerDeck = [];
    if (lastParsedConfig && Array.isArray(lastParsedConfig.cards) && lastParsedConfig.cards.length) {
      // 简单取前 8 张作为初始牌库
      const pool = lastParsedConfig.cards.slice(0, 12);
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        battleState.playerDeck.push({ id: `${c.id}_${i+1}`, formationId: c.formationId, unitId: c.unitId });
      }
    } else {
      // 兜底：两张剑士直线 + 两张弓手方阵
      battleState.playerDeck = [
        { id: 'card_swordsman_line_1', formationId: 'formation_line', unitId: 'unit_swordsman' },
        { id: 'card_swordsman_line_2', formationId: 'formation_line', unitId: 'unit_swordsman' },
        { id: 'card_archer_square_1', formationId: 'formation_square', unitId: 'unit_archer' },
        { id: 'card_archer_square_2', formationId: 'formation_square', unitId: 'unit_archer' },
      ];
    }
    shuffleDeck();
  }

  function shuffleDeck() {
    // Fisher-Yates 洗牌算法
    for (let i = battleState.playerDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [battleState.playerDeck[i], battleState.playerDeck[j]] = [battleState.playerDeck[j], battleState.playerDeck[i]];
    }
  }

  function drawCards(count = 8) {
    // 从牌库抽牌到手牌
    const drawn = [];
    const maxDraw = Math.min(count, battleState.playerDeck.length);
    
    for (let i = 0; i < maxDraw; i++) {
      drawn.push(battleState.playerDeck.pop());
    }
    
    battleState.playerHand.push(...drawn);
    return drawn.length;
  }

  function discardCards(cardIds) {
    // 弃牌：将指定牌从手牌移除，放回牌库
    const discarded = [];
    for (const cardId of cardIds) {
      const index = battleState.playerHand.findIndex(card => card.id === cardId);
      if (index !== -1) {
        discarded.push(battleState.playerHand.splice(index, 1)[0]);
      }
    }
    battleState.playerDeck.push(...discarded);
    shuffleDeck();
    return discarded.length;
  }

  function placeCardOnField(cardId, x, y, rotation = 0) {
    // 将手牌放置到战场上
    // 放置上限：每轮最多 5 张
    if (battleState && battleState.phase === 'PLACEMENT') {
      const limit = 5;
      if ((battleState.playerPlacedThisRound || 0) >= limit) {
        pushMessage(`本轮放置已达上限（${limit}）`);
        return false;
      }
    }
    const cardIndex = battleState.playerHand.findIndex(card => card.id === cardId);
    if (cardIndex === -1) return false;
    
    const card = battleState.playerHand[cardIndex];
    const formation = getFormationById(card.formationId);
    const unit = getUnitById(card.unitId);
    
    if (!formation || !unit) return false;
    
    // 检查放置位置是否合法
    if (!canPlaceCard(formation, x, y, rotation)) return false;
    
    // 创建战场上的牌对象
    const fieldCard = {
      id: card.id,
      formation: formation,
      unit: unit,
      x: x,
      y: y,
      rotation: rotation,
      power: unit.attack || 10, // 基础战斗力
      maxPower: unit.attack || 10, // 最大战斗力（用于计算加成）
      atk: Number(unit.attack || 10),
      hp: Number(unit.hp || 40),
      maxHp: Number(unit.hp || 40),
      moveAccumSec: 0,
    };
    
    battleState.playerField.push(fieldCard);
    battleState.playerHand.splice(cardIndex, 1);
    if (battleState && battleState.phase === 'PLACEMENT') {
      battleState.playerPlacedThisRound = (battleState.playerPlacedThisRound || 0) + 1;
    }
    
    return true;
  }

  function canPlaceCard(formation, x, y, rotation) {
    // 检查牌是否可以放置在指定位置
    const battlefield = battleState.battlefield;
    if (!battlefield) return false;
    
    // 获取旋转后的形状
    const rotatedShape = getRotatedShape(formation.shape, rotation);
    
    // 检查是否在玩家区域内
    for (let dy = 0; dy < rotatedShape.length; dy++) {
      for (let dx = 0; dx < rotatedShape[dy].length; dx++) {
        if (rotatedShape[dy][dx] === 1) {
          const checkX = x + dx;
          const checkY = y + dy;
          
          // 检查是否在玩家区域内
          if (checkX < battlefield.playerArea.x || 
              checkX >= battlefield.playerArea.x + battlefield.playerArea.width ||
              checkY < battlefield.playerArea.y || 
              checkY >= battlefield.playerArea.y + battlefield.playerArea.height) {
            return false;
          }
          
          // 检查是否与现有单位重叠
          if (isPositionOccupied(checkX, checkY)) {
            return false;
          }
        }
      }
    }
    
    return true;
  }

  function getRotatedShape(shape, rotation) {
    // 获取旋转后的形状（0度、90度、180度、270度）
    // 兼容字符串输入
    if (typeof shape === 'string') {
      shape = parseFormationShape(shape);
    }
    if (rotation === 0) return shape;
    
    const rows = shape.length;
    const cols = shape[0].length;
    let rotated;
    
    switch (rotation) {
      case 90:
        rotated = Array(cols).fill().map(() => Array(rows).fill(0));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            rotated[c][rows - 1 - r] = shape[r][c];
          }
        }
        break;
      case 180:
        rotated = Array(rows).fill().map(() => Array(cols).fill(0));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            rotated[rows - 1 - r][cols - 1 - c] = shape[r][c];
          }
        }
        break;
      case 270:
        rotated = Array(cols).fill().map(() => Array(rows).fill(0));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            rotated[cols - 1 - c][r] = shape[r][c];
          }
        }
        break;
      default:
        return shape;
    }
    
    return rotated;
  }

  function isPositionOccupied(x, y) {
    // 检查位置是否被占用
    // 检查玩家单位
    for (const card of battleState.playerField) {
      const rotatedShape = getRotatedShape(card.formation.shape, card.rotation);
      for (let dy = 0; dy < rotatedShape.length; dy++) {
        for (let dx = 0; dx < rotatedShape[dy].length; dx++) {
          if (rotatedShape[dy][dx] === 1 && card.x + dx === x && card.y + dy === y) {
            return true;
          }
        }
      }
    }
    
    // 检查敌人单位
    for (const card of battleState.enemyField) {
      const rotatedShape = getRotatedShape(card.formation.shape, card.rotation);
      for (let dy = 0; dy < rotatedShape.length; dy++) {
        for (let dx = 0; dx < rotatedShape[dy].length; dx++) {
          if (rotatedShape[dy][dx] === 1 && card.x + dx === x && card.y + dy === y) {
            return true;
          }
        }
      }
    }
    
    return false;
  }

  function getFormationById(id) {
    // 从配置中获取队形
    if (!lastParsedConfig || !lastParsedConfig.formations) return null;
    return lastParsedConfig.formations.get(id);
  }

  function getUnitById(id) {
    // 从配置中获取单位
    if (!lastParsedConfig || !lastParsedConfig.units) return null;
    return lastParsedConfig.units.get(id);
  }

  // ========== 战斗核心逻辑 ==========
  
  function startBattleRound() {
    // 开始战斗轮次
    battleState.phase = 'BATTLE';
    calculateBattlefieldPower();
    pushMessage(`第 ${battleState.currentRound} 轮战斗开始！`);
  }

  function calculateBattlefieldPower() {
    // 计算所有单位的战斗力（包括加成）
    [...battleState.playerField, ...battleState.enemyField].forEach(card => {
      calculateCardPower(card);
    });
  }

  function calculateCardPower(card) {
    // 计算单张牌的战斗力（包括相邻加成）
    let basePower = card.maxPower;
    let finalPower = basePower;
    
    // 获取该牌占据的所有位置
    const positions = getCardPositions(card);
    
    // 计算相邻加成
    let adjacentBonus = 0;
    let raceMultiplier = 1;
    
    for (const pos of positions) {
      const adjacentCards = getAdjacentCards(pos.x, pos.y, card === battleState.playerField.find(c => c.id === card.id) ? 'player' : 'enemy');
      
      for (const adjacentCard of adjacentCards) {
        // 相邻友军 +2
        adjacentBonus += 2;
        
        // 同种族 ×2
        if (card.unit.race === adjacentCard.unit.race) {
          raceMultiplier *= 2;
        }
      }
    }
    
    // 应用加成：先加后乘
    finalPower = (basePower + adjacentBonus) * raceMultiplier;
    card.power = Math.max(0, finalPower);
  }

  function getCardPositions(card) {
    // 获取牌占据的所有位置
    const positions = [];
    const rotatedShape = getRotatedShape(card.formation.shape, card.rotation);
    
    for (let dy = 0; dy < rotatedShape.length; dy++) {
      for (let dx = 0; dx < rotatedShape[dy].length; dx++) {
        if (rotatedShape[dy][dx] === 1) {
          positions.push({
            x: card.x + dx,
            y: card.y + dy,
            power: card.power
          });
        }
      }
    }
    
    return positions;
  }

  function getAdjacentCards(x, y, side) {
    // 获取4向相邻的友军单位
    const adjacent = [];
    const field = side === 'player' ? battleState.playerField : battleState.enemyField;
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]]; // 4向
    
    for (const [dx, dy] of directions) {
      const checkX = x + dx;
      const checkY = y + dy;
      
      // 查找占据该位置的牌
      for (const card of field) {
        const positions = getCardPositions(card);
        if (positions.some(pos => pos.x === checkX && pos.y === checkY)) {
          adjacent.push(card);
          break;
        }
      }
    }
    
    return adjacent;
  }

  function updateBattleMovement(dt) {
    // 更新战斗中的移动
    if (battleState.phase !== 'BATTLE') return;
    
    // 所有单位同时向对方底线移动
    const battlefield = battleState.battlefield;
    if (!battlefield) return;
    
    // 检查胜利条件
    if (checkVictoryConditions()) {
      endBattleRound();
      return;
    }
    
    // 先进行战斗（相邻伤害），再推进
    resolveCombat(dt);

    // 推进：每秒移动1格；若前方紧邻是敌人则暂停推进
    function tryAdvance(card, dir) {
      if (!card) return;
      card.moveAccumSec = (card.moveAccumSec || 0) + dt;
      if (card.moveAccumSec < 1.0) return; // 1秒一格
      // 前方是否有敌人占据？若有则不移动
      const shape = getRotatedShape(card.formation.shape, card.rotation);
      const edgeCells = [];
      for (let dy = 0; dy < shape.length; dy++) {
        for (let dx = 0; dx < shape[dy].length; dx++) {
          if (shape[dy][dx] !== 1) continue;
          // 取最前沿的格（朝向 dir）
          const gx = card.x + dx;
          const gy = card.y + dy;
          edgeCells.push({ x: gx, y: gy });
        }
      }
      // 检测紧邻前方是否有敌格
      const nextHasEnemy = edgeCells.some(c => isEnemyAt(c.x + dir, c.y, card.isEnemy === true ? 'enemy' : 'player'));
      if (!nextHasEnemy) {
        card.x += dir;
        card.moveAccumSec = 0;
      }
    }
    
    function isEnemyAt(x, y, side) {
      const field = side === 'player' ? battleState.enemyField : battleState.playerField;
      for (const e of field) {
        const pos = getCardPositions(e);
        if (pos.some(p => p.x === x && p.y === y)) return true;
      }
      return false;
    }
    
    battleState.playerField.forEach(card => tryAdvance(card, +1));
    battleState.enemyField.forEach(card => tryAdvance(card, -1));
    
  }

  function checkVictoryConditions() {
    // 检查胜利条件
    const battlefield = battleState.battlefield;
    if (!battlefield) return false;
    
    // 检查是否有单位到达底线
    for (const card of battleState.playerField) {
      const positions = getCardPositions(card);
      if (positions.some(pos => pos.x >= battlefield.width - 1)) {
        battleState.battleResult = 'WIN';
        return true;
      }
    }
    
    for (const card of battleState.enemyField) {
      const positions = getCardPositions(card);
      if (positions.some(pos => pos.x <= 0)) {
        battleState.battleResult = 'LOSE';
        return true;
      }
    }
    
    // 检查是否有一方全灭
    if (battleState.playerField.length === 0) {
      battleState.battleResult = 'LOSE';
      return true;
    }
    
    if (battleState.enemyField.length === 0) {
      battleState.battleResult = 'WIN';
      return true;
    }
    
    return false;
  }

  function resolveCombat() {
    // 解决战斗：相邻敌对格基于 atk 对 hp 造成伤害（同时结算）
    const battlefield = battleState.battlefield;
    if (!battlefield) return;
    const tick = 0.2; // 每帧等效时间（秒）
    
    // 构建占用网格（只保留首个占据者）
    const grid = Array(battlefield.height).fill().map(() => Array(battlefield.width).fill(null));
    function fill(field, side) {
      field.forEach(card => {
        const posList = getCardPositions(card);
        posList.forEach(pos => {
          if (pos.x >= 0 && pos.x < battlefield.width && pos.y >= 0 && pos.y < battlefield.height) {
            if (!grid[pos.y][pos.x]) grid[pos.y][pos.x] = { card, side };
          }
        });
      });
    }
    fill(battleState.playerField, 'player');
    fill(battleState.enemyField, 'enemy');
    
    // 统计伤害（避免顺序影响）
    const pending = new Map(); // id -> damage
    function addDmg(card, dmg) {
      if (!card) return;
      pending.set(card.id, (pending.get(card.id) || 0) + dmg);
    }
    // 只检查右、下两个方向，避免重复
    const dirs = [[1, 0], [0, 1]];
    for (let y = 0; y < battlefield.height; y++) {
      for (let x = 0; x < battlefield.width; x++) {
        const a = grid[y][x];
        if (!a) continue;
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= battlefield.width || ny >= battlefield.height) continue;
          const b = grid[ny][nx];
          if (!b || a.side === b.side) continue;
          // 相邻敌对：互相伤害
          addDmg(a.card, (b.card.atk || 10) * tick);
          addDmg(b.card, (a.card.atk || 10) * tick);
        }
      }
    }
    
    // 应用伤害与清理死亡
    function apply(field) {
      for (let i = field.length - 1; i >= 0; i--) {
        const c = field[i];
        const dmg = pending.get(c.id) || 0;
        if (dmg > 0) c.hp = Math.max(0, (c.hp || 0) - dmg);
        if ((c.hp || 0) <= 0) field.splice(i, 1);
      }
    }
    apply(battleState.playerField);
    apply(battleState.enemyField);
  }

  function endBattleRound() {
    // 结束战斗轮次
    battleState.phase = 'ROUND_END';
    
    if (battleState.battleResult === 'WIN') {
      pushMessage(`第 ${battleState.currentRound} 轮胜利！`);
      // 处理俘虏
      processPrisoners();
      // 检查是否继续下一轮
      if (battleState.enemyField.length === 0) {
        endBattle();
      } else {
        prepareNextRound();
      }
    } else if (battleState.battleResult === 'LOSE') {
      pushMessage(`第 ${battleState.currentRound} 轮失败！`);
      endBattle();
    }
  }

  function processPrisoners() {
    // 处理俘虏
    const captureRate = getCaptureRate();
    
    battleState.enemyField.forEach(enemyCard => {
      if (Math.random() < captureRate) {
        battleState.prisoners.push({
          id: enemyCard.id,
          formationId: enemyCard.formation.id,
          unitId: enemyCard.unit.id,
          capturedAt: performance.now()
        });
        pushMessage(`俘虏了 ${enemyCard.unit.name || '敌人'}！`);
      }
    });
  }

  function getCaptureRate() {
    // 获取俘虏概率（基础概率 + 技能加成）
    let baseRate = 0.3; // 30% 基础概率
    
    // 应用全局技能加成
    if (lastParsedConfig && lastParsedConfig.globalSkills) {
      for (const skill of lastParsedConfig.globalSkills.values()) {
        if (skill.effectType === 'capture_boost') {
          baseRate += parseFloat(skill.captureRateBoost || 0);
        }
      }
    }
    
    return Math.min(1.0, baseRate);
  }

  function prepareNextRound() {
    // 准备下一轮
    battleState.currentRound++;
    battleState.phase = 'PLACEMENT';
    battleState.battleResult = null;
    battleState.playerPlacedThisRound = 0;
    
    // 补牌
    const needCards = 8 - battleState.playerHand.length;
    if (needCards > 0) {
      drawCards(needCards);
    }
    
    // 生成新的敌人
    generateEnemyFormations();
    
    pushMessage(`准备第 ${battleState.currentRound} 轮，请放置手牌`);
  }

  function endBattle() {
    // 结束战斗，返回地图
    state.mode = Mode.MAP;
    state.battle.active = false;
    state.battle.result = null;
    state.battle.pendingLocation = null;
    
    // 清理战斗状态
    battleState.playerField = [];
    battleState.enemyField = [];
    battleState.currentRound = 1;
    battleState.phase = 'PLACEMENT';
    battleState.battleResult = null;
    
    pushMessage('战斗结束，返回地图');
  }

  // ========== AI敌方生成系统 ==========
  
  function generateEnemyFormations() {
    // 根据战场规则生成敌方队形
    const battlefield = battleState.battlefield;
    if (!battlefield || !battlefield.enemyRules) return;
    
    const rules = battlefield.enemyRules;
    battleState.enemyField = [];
    
    // 生成指定数量的队形
    for (let i = 0; i < rules.formationCount; i++) {
      const formation = generateSingleEnemyFormation(rules);
      if (formation) {
        battleState.enemyField.push(formation);
      }
    }
    
    pushMessage(`生成了 ${battleState.enemyField.length} 个敌方队形`);
  }

  function generateSingleEnemyFormation(rules) {
    // 生成单个敌方队形
    const availableFormations = getAvailableFormations();
    if (availableFormations.length === 0) return null;
    
    // 随机选择队形
    const formationTemplate = availableFormations[Math.floor(Math.random() * availableFormations.length)];
    const unitTemplate = getRandomEnemyUnit();
    
    if (!formationTemplate || !unitTemplate) return null;
    
    // 计算战斗力
    const basePower = unitTemplate.attack || 10;
    const powerVariation = Math.floor(Math.random() * (rules.maxPowerDiff + 1)) - Math.floor(rules.maxPowerDiff / 2);
    const finalPower = Math.max(rules.minSinglePower, basePower + powerVariation);
    
    // 随机选择位置（在敌人区域内）
    const battlefield = battleState.battlefield;
    const x = battlefield.enemyArea.x + Math.floor(Math.random() * battlefield.enemyArea.width);
    const y = battlefield.enemyArea.y + Math.floor(Math.random() * battlefield.enemyArea.height);
    
    // 检查位置是否可用
    if (!canPlaceEnemyCard(formationTemplate, x, y)) {
      // 如果位置不可用，尝试其他位置
      for (let attempts = 0; attempts < 10; attempts++) {
        const newX = battlefield.enemyArea.x + Math.floor(Math.random() * battlefield.enemyArea.width);
        const newY = battlefield.enemyArea.y + Math.floor(Math.random() * battlefield.enemyArea.height);
        if (canPlaceEnemyCard(formationTemplate, newX, newY)) {
          return createEnemyCard(formationTemplate, unitTemplate, newX, newY, finalPower);
        }
      }
      return null; // 无法找到合适位置
    }
    
    return createEnemyCard(formationTemplate, unitTemplate, x, y, finalPower);
  }

  function getAvailableFormations() {
    // 获取可用的队形模板
    if (!lastParsedConfig || !lastParsedConfig.formations) return [];
    return Array.from(lastParsedConfig.formations.values());
  }

  function getRandomEnemyUnit() {
    // 获取随机敌人单位
    if (!lastParsedConfig || !lastParsedConfig.units) return null;
    const units = Array.from(lastParsedConfig.units.values());
    return units[Math.floor(Math.random() * units.length)];
  }

  function canPlaceEnemyCard(formation, x, y) {
    // 检查敌人牌是否可以放置在指定位置
    const battlefield = battleState.battlefield;
    if (!battlefield) return false;
    
    // 获取队形形状
    const shape = parseFormationShape(formation.shape);
    
    // 检查是否在敌人区域内
    for (let dy = 0; dy < shape.length; dy++) {
      for (let dx = 0; dx < shape[dy].length; dx++) {
        if (shape[dy][dx] === 1) {
          const checkX = x + dx;
          const checkY = y + dy;
          
          // 检查是否在敌人区域内
          if (checkX < battlefield.enemyArea.x || 
              checkX >= battlefield.enemyArea.x + battlefield.enemyArea.width ||
              checkY < battlefield.enemyArea.y || 
              checkY >= battlefield.enemyArea.y + battlefield.enemyArea.height) {
            return false;
          }
          
          // 检查是否与现有单位重叠
          if (isPositionOccupied(checkX, checkY)) {
            return false;
          }
        }
      }
    }
    
    return true;
  }

  function parseFormationShape(shapeStr) {
    // 解析队形字符串为二维数组
    // 例如 "1100" -> [[1,1,0,0]]
    // 例如 "1111" -> [[1,1,1,1]]
    const size = Math.sqrt(shapeStr.length);
    if (size !== Math.floor(size)) return [[1]]; // 如果不是完全平方数，返回默认形状
    
    const shape = [];
    for (let i = 0; i < size; i++) {
      const row = [];
      for (let j = 0; j < size; j++) {
        row.push(parseInt(shapeStr[i * size + j]) || 0);
      }
      shape.push(row);
    }
    
    return shape;
  }

  function createEnemyCard(formation, unit, x, y, power) {
    // 创建敌人卡牌
    return {
      id: `enemy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      formation: formation,
      unit: unit,
      x: x,
      y: y,
      rotation: 0,
      power: power,
      maxPower: power,
      atk: Number(unit.attack || 10),
      hp: Number(unit.hp || 40),
      maxHp: Number(unit.hp || 40),
      isEnemy: true,
      moveAccumSec: 0
    };
  }

  // ========== 战斗初始化 ==========
  
  function initBattle(battlefieldId) {
    // 初始化战斗
    const battlefield = getBattlefieldById(battlefieldId);
    if (!battlefield) {
      pushMessage('错误：找不到战场配置');
      return false;
    }
    
    // 关闭可能打开的地点交互弹窗
    hidePopup();

    battleState.battlefield = battlefield;
    battleState.currentRound = 1;
    battleState.phase = 'PLACEMENT';
    battleState.battleResult = null;
    battleState.playerField = [];
    battleState.enemyField = [];
    battleState.prisoners = [];
    battleState.playerPlacedThisRound = 0; // 本轮已放置数量
    
    // 初始化玩家牌库
    initPlayerDeck();
    
    // 抽初始手牌
    drawCards(8);
    
    // 生成敌方队形
    generateEnemyFormations();
    
    // 切换到战斗模式
    state.mode = Mode.BATTLE;
    state.battle.active = true;
    state.battle.startedAt = performance.now();
    
    pushMessage(`进入战斗：${battlefield.name || '未知战场'}`);
    pushMessage('请放置手牌，按空格键开始战斗');
    
    return true;
  }

  function getBattlefieldById(id) {
    // 从配置中获取战场
    if (!lastParsedConfig || !lastParsedConfig.battles) return null;
    return lastParsedConfig.battles.get(id);
  }
  function updateBattle(dt) {
    if (battleState.phase === 'BATTLE') {
      updateBattleMovement(dt);
    }
    
    // 保持原有的简化战斗逻辑作为备用
    if (state.battle.active && !battleState.battlefield) {
      const elapsed = (performance.now() - state.battle.startedAt) / 1000;
      if (!state.battle.result && elapsed >= state.battle.durationSec) {
        // 简化：胜负随机
        state.battle.result = Math.random() < 0.7 ? 'win' : 'lose';
        // 结算返写（占位）
        const loc = state.battle.pendingLocation;
        if (loc) {
          if (state.battle.result === 'win') {
            loc.relation = 'Friendly';
            // 掉落与经验（占位）
            grantDropsForLocation(loc);
            grantExperience(20);
          } else {
            // 失败：传送回"最近城镇"，占位为地图中心
            player.x = world.width * 0.5;
            player.y = world.height * 0.5;
            centerCameraOn(player.x, player.y);
          }
        }
        // 按 Enter 返回地图
        window.addEventListener('keydown', onBattleReturnOnce, { once: true });
      }
    }
  }
  function onBattleReturnOnce(e) {
    if (e.key !== 'Enter') return;
    state.mode = Mode.MAP;
    state.battle.active = false;
    state.battle.pendingLocation = null;
    saveGame();
  }

  // 地点状态：冷却工具
  function isLocationOnCooldown(loc) {
    if (!loc.sackedAt) return false;
    return (performance.now() - loc.sackedAt) / 1000 < world.sackCooldownSec;
  }
  function getCooldownRemaining(loc) {
    if (!loc.sackedAt) return 0;
    const remain = world.sackCooldownSec - (performance.now() - loc.sackedAt) / 1000;
    return Math.max(0, remain);
  }

  // 占领产出：按分钟速率转为秒产出累加
  function doProductionTick(elapsedSec) {
    const factor = elapsedSec / 60;
    for (const loc of world.locations) {
      if (loc.relation !== 'Friendly') continue;
      if (!Array.isArray(loc.production)) continue;
      for (const p of loc.production) {
        const amt = (p.perMinute || 0) * factor;
        if (p.resource === 'gold') player.resources.gold += Math.floor(amt);
        else if (p.resource === 'wood') player.resources.wood += Math.floor(amt);
      }
    }
  }

  // 简易掉落与经验
  function grantDropsForLocation(loc) {
    // 根据地点类型给基础掉落
    if (loc.type === 'Village' || loc.type === 'Town') {
      player.resources.gold += randInt(10, 30);
      player.resources.wood += randInt(0, 2);
    } else if (loc.type === 'Castle') {
      player.resources.gold += randInt(30, 60);
      player.resources.wood += randInt(1, 3);
    } else if (loc.type === 'Mill') {
      player.resources.gold += randInt(8, 16);
    } else {
      player.resources.gold += randInt(5, 12);
    }
    pushMessage(`获得战利品：Gold=${player.resources.gold} Wood=${player.resources.wood}`);
  }
  function grantExperience(amount) {
    player.exp += amount;
    while (player.exp >= player.expToNext) {
      player.exp -= player.expToNext;
      player.level += 1;
      // 简单的线性增长：下一等级需求 +20%
      player.expToNext = Math.round(player.expToNext * 1.2);
      // 等级奖励（占位）：移动速度小幅提升
      player.speed = Math.min(350, player.speed + 10);
      pushMessage(`升级！达到 Lv.${player.level}`);
    }
    saveGame();
  }
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // HUD 消息
  function pushMessage(text, ttl = 3) {
    state.messages.push({ text, until: performance.now() + ttl * 1000 });
    if (state.messages.length > 6) state.messages.shift();
  }
  function renderMessages() {
    const now = performance.now();
    state.messages = state.messages.filter(m => m.until > now);
    if (!state.messages.length) return;
    const { width, height } = canvas;
    const pad = 10;
    const lineH = 18;
    ctx.save();
    ctx.font = '14px system-ui, Arial';
    for (let i = 0; i < state.messages.length; i++) {
      const m = state.messages[i];
      const y = height - 20 - (state.messages.length - 1 - i) * lineH;
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(width - 420, y - 14, 410, 18);
      ctx.fillStyle = '#d7dbef';
      ctx.fillText(m.text, width - 410, y);
    }
    ctx.restore();
  }

  // 存档/读档（localStorage）
  const SAVE_KEY = 'quan3_save_v1';
  function saveGame() {
    try {
      const data = {
        player,
        world: { locations: world.locations },
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {
      // ignore
    }
  }
  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && data.player) Object.assign(player, data.player);
      if (data && data.world && Array.isArray(data.world.locations)) {
        const byId = new Map(world.locations.map(l => [l.id, l]));
        for (const saved of data.world.locations) {
          const ref = byId.get(saved.id);
          if (ref) {
            // 仅合并“动态/运行期”字段，避免覆盖CSV中的坐标与静态配置
            const allowedKeys = ['relation', 'owner', 'sackedAt', 'destroyed', 'explored'];
            for (const k of allowedKeys) {
              if (Object.prototype.hasOwnProperty.call(saved, k)) {
                ref[k] = saved[k];
              }
            }
          }
        }
      }
    } catch (e) {
      // ignore
    }
  }
  function clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
      // 强制隐藏弹窗
      hidePopup();
      // 重置玩家数据到初始状态
      player.x = 400;
      player.y = 400;
      player.level = 1;
      player.exp = 0;
      player.expToNext = 100;
      player.resources = { gold: 0, wood: 0 };
      player.speed = 200;
      // 重置地点状态
      world.locations.forEach(loc => {
        loc.relation = loc.type === 'Castle' ? 'Hostile' : 'Neutral';
        delete loc.sackedAt;
        delete loc.destroyed;
      });
      // 重置迷雾
      if (visibility.fogCtx) {
        visibility.fogCtx.fillStyle = '#000000';
        visibility.fogCtx.fillRect(0, 0, world.width, world.height);
      }
      revealAt(player.x, player.y, visibility.radius);
      centerCameraOn(player.x, player.y);
      pushMessage('存档已清除，游戏重置');
    } catch (e) {
      console.error('[ERROR] 清除存档失败:', e);
    }
  }

  // 配置加载（新）：仅加载 JSON，不再读取 CSV 或硬编码
  async function tryLoadConfigs() {
    try {
      const res = await fetch(`./configs/config.json?v=${Date.now()}`);
      if (!res.ok) throw new Error('config.json 不存在');
      const json = await res.json();
      const parsed = parseJsonConfig(json);
      const errors = validateParsed(parsed);
      if (errors.length) console.warn('[config-validate]', errors);
      world.locations = parsed.locations;
      world.patrols = parsed.patrols;
      lastParsedConfig = parsed;
      pushMessage(`已加载JSON配置：地点 ${parsed.locations.length} 个，巡逻 ${parsed.patrols.length} 个`);
      console.log('[config] JSON配置加载成功:', parsed.locations);
      console.log('[config] 巡逻配置:', parsed.patrols);
    } catch (e) {
      console.error('[config] 加载JSON失败:', e);
      pushMessage('配置加载失败：请提供 configs/config.json');
    }
  }

  // JSON -> 内部结构
  function parseJsonConfig(json) {
    const texts = new Map(Object.entries(json.texts || {}));
    const locations = Array.isArray(json.locations) ? json.locations.map((l) => ({
      id: l.id,
      name: texts.get(l.nameKey) || l.name || l.id || '未命名',
      x: Number(l.x || 0),
      y: Number(l.y || 0),
      type: String(l.type || 'Village'),
      relation: String(l.relation || 'Neutral'),
      production: Array.isArray(l.production)
        ? l.production.map(p => ({ resource: String(p.resource || 'gold'), perMinute: Number(p.perMinute || 0) }))
        : [],
      captureDropTableId: l.captureDropTableId || '',
      sackDropTableId: l.sackDropTableId || '',
      destroyDropTableId: l.destroyDropTableId || ''
    })) : [];
    
    const patrols = Array.isArray(json.patrols) ? json.patrols.map((p) => ({
      id: p.id,
      locationId: p.locationId,
      unitId: p.unitId,
      count: Number(p.count || 1),
      maxAlive: Number(p.maxAlive || 1),
      spawnCdSec: Number(p.spawnCdSec || 120),
      spawnRadius: Number(p.spawnRadius || 6),
      aggroRadius: Number(p.aggroRadius || 5),
      leashRadius: Number(p.leashRadius || 12),
      lastSpawnTime: 0,
      aliveUnits: []
    })) : [];
    
    // battles
    const battles = new Map();
    if (Array.isArray(json.battles)) {
      for (const b of json.battles) {
        battles.set(b.id, {
          id: b.id,
          name: texts.get(b.nameKey) || b.name || b.id,
          width: Number(b.width || 20),
          height: Number(b.height || 8),
          maxCardsPerRound: Number(b.maxCardsPerRound || 3),
          playerArea: {
            x: Number(b.playerAreaX || 0),
            y: Number(b.playerAreaY || 0),
            width: Number(b.playerAreaWidth || 5),
            height: Number(b.playerAreaHeight || 8),
          },
          enemyArea: {
            x: Number(b.enemyAreaX || 15),
            y: Number(b.enemyAreaY || 0),
            width: Number(b.enemyAreaWidth || 5),
            height: Number(b.enemyAreaHeight || 8),
          },
          enemyRules: {
            totalPower: Number(b.enemyTotalPower || 100),
            formationCount: Number(b.enemyFormationCount || 3),
            maxPowerDiff: Number(b.enemyMaxPowerDiff || 10),
            minSinglePower: Number(b.enemyMinSinglePower || b.minSinglePower || 5),
          }
        });
      }
    }
    
    // formations
    const formations = new Map();
    if (Array.isArray(json.formations)) {
      for (const f of json.formations) {
        formations.set(f.id, {
          id: f.id,
          name: texts.get(f.nameKey) || f.name || f.id,
          shape: String(f.shape || '1'),
          canRotate: !!f.canRotate,
          canMirror: !!f.canMirror,
        });
      }
    }
    
    // units
    const units = new Map();
    if (Array.isArray(json.units)) {
      for (const u of json.units) {
        units.set(u.id, {
          id: u.id,
          name: texts.get(u.nameKey) || u.name || u.id,
          attack: Number(u.attack || 10),
          hp: Number(u.hp || 40),
          speed: Number(u.speed || 1),
          race: String(u.race || 'human'),
          type: String(u.type || 'swordsman'),
        });
      }
    }
    
    // cards
    const cards = Array.isArray(json.cards) ? json.cards.map(c => ({
      id: c.id,
      name: texts.get(c.nameKey) || c.name || c.id,
      formationId: c.formationId,
      unitId: c.unitId,
    })) : [];
    
    // dropTables
    const dropTables = new Map();
    if (json.drops || json.dropTables) {
      const raw = json.dropTables || json.drops;
      for (const key of Object.keys(raw)) {
        const arr = raw[key] || [];
        dropTables.set(key, arr.map(e => ({
          itemId: String(e.itemId || ''),
          min: Number(e.min || 0),
          max: Number(e.max || 0),
          weight: Number(e.weight || 1),
          sackMul: Number(e.sackMul || 1),
          destroyMul: Number(e.destroyMul || 1),
        })));
      }
    }
    
    // globalSkills
    const globalSkills = new Map();
    if (Array.isArray(json.globalSkills)) {
      for (const s of json.globalSkills) {
        globalSkills.set(s.id, {
          id: s.id,
          name: texts.get(s.nameKey) || s.name || s.id,
          targetType: String(s.targetType || 'all'),
          effectType: String(s.effectType || 'power_boost'),
          effectValue: Number(s.effectValue || 0),
          captureRateBoost: Number(s.captureRateBoost || 0),
        });
      }
    }
    
    return { locations, texts, patrols, battles, formations, units, cards, dropTables, globalSkills };
  }
  
  // 加载硬编码配置
  function loadHardcodedConfig() {
    const hardcodedConfig = getHardcodedConfig();
    const parsed = parseConfigData(hardcodedConfig);
    if (parsed && Array.isArray(parsed.locations) && parsed.locations.length) {
      world.locations = parsed.locations;
      lastParsedConfig = parsed;
      pushMessage(`已加载硬编码配置：地点 ${parsed.locations.length} 个`);
      console.log('[config] 硬编码配置加载成功:', parsed.locations);
      console.log('[config] 地点名称:', parsed.locations.map(loc => `${loc.id}: ${loc.name}`));
    }
  }

  // 获取硬编码的配置数据（用于 file:// 协议）
  function getHardcodedConfig() {
    return {
      rows: [
        // Texts 表
        { table: 'Texts', id: 'ui.startButton', field: 'key', value: 'ui.startButton', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'ui.startButton', field: 'value', value: '开始游戏', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'ui.startButton', field: 'value', value: 'Start Game', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village1', field: 'key', value: 'location.village1', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village1', field: 'value', value: '清泉村', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village1', field: 'value', value: 'Springwell Village', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village2', field: 'key', value: 'location.village2', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village2', field: 'value', value: '柳溪村', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village2', field: 'value', value: 'Willow Creek', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'location.castle1', field: 'key', value: 'location.castle1', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.castle1', field: 'value', value: '黑石城堡', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.castle1', field: 'value', value: 'Blackstone Castle', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'battle.field1', field: 'key', value: 'battle.field1', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'battle.field1', field: 'value', value: '平原战场', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'battle.field1', field: 'value', value: 'Plain Battlefield', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'formation.line', field: 'key', value: 'formation.line', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'formation.line', field: 'value', value: '直线阵', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'formation.line', field: 'value', value: 'Line Formation', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'formation.square', field: 'key', value: 'formation.square', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'formation.square', field: 'value', value: '方阵', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'formation.square', field: 'value', value: 'Square Formation', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'card.swordsmanLine', field: 'key', value: 'card.swordsmanLine', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'card.swordsmanLine', field: 'value', value: '剑士直线阵', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'card.swordsmanLine', field: 'value', value: 'Swordsman Line', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'card.archerSquare', field: 'key', value: 'card.archerSquare', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'card.archerSquare', field: 'value', value: '弓手方阵', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'card.archerSquare', field: 'value', value: 'Archer Square', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'skill.captureBoost', field: 'key', value: 'skill.captureBoost', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'skill.captureBoost', field: 'value', value: '俘虏加成', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'skill.captureBoost', field: 'value', value: 'Capture Boost', lang: 'en', version: '1', meta: '' },
        
        // 新增地点文本
        { table: 'Texts', id: 'location.village3', field: 'key', value: 'location.village3', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village3', field: 'value', value: '石桥村', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village3', field: 'value', value: 'Stonebridge Village', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village4', field: 'key', value: 'location.village4', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village4', field: 'value', value: '绿谷村', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.village4', field: 'value', value: 'Greenvalley Village', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'location.castle2', field: 'key', value: 'location.castle2', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.castle2', field: 'value', value: '铁血城堡', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.castle2', field: 'value', value: 'Ironblood Castle', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'location.mill1', field: 'key', value: 'location.mill1', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.mill1', field: 'value', value: '风车磨坊', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.mill1', field: 'value', value: 'Windmill', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'location.temple1', field: 'key', value: 'location.temple1', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.temple1', field: 'value', value: '光明神殿', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.temple1', field: 'value', value: 'Temple of Light', lang: 'en', version: '1', meta: '' },
        { table: 'Texts', id: 'location.ruins1', field: 'key', value: 'location.ruins1', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.ruins1', field: 'value', value: '古精灵遗迹', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'location.ruins1', field: 'value', value: 'Ancient Elven Ruins', lang: 'en', version: '1', meta: '' },
        
        // Locations 表
        { table: 'Locations', id: 'village_1', field: 'nameKey', value: 'location.village1', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'type', value: 'Village', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'x', value: '600', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'y', value: '600', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'relation', value: 'Neutral', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'owner', value: 'None', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'autoCapture', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'captureDropTableId', value: 'drop_village_basic_capture', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'sackDropTableId', value: 'drop_village_basic_sack', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'destroyDropTableId', value: 'drop_village_basic_destroy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'destroyable', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_1', field: 'explored', value: 'false', lang: '', version: '1', meta: '' },
        
        { table: 'Locations', id: 'village_2', field: 'nameKey', value: 'location.village2', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'type', value: 'Village', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'x', value: '1800', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'y', value: '1200', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'relation', value: 'Neutral', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'owner', value: 'None', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'autoCapture', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'captureDropTableId', value: 'drop_village_basic_capture', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'sackDropTableId', value: 'drop_village_basic_sack', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'destroyDropTableId', value: 'drop_village_basic_destroy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'destroyable', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_2', field: 'explored', value: 'false', lang: '', version: '1', meta: '' },
        
        { table: 'Locations', id: 'castle_1', field: 'nameKey', value: 'location.castle1', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'type', value: 'Castle', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'x', value: '2400', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'y', value: '500', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'relation', value: 'Hostile', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'owner', value: 'None', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'autoCapture', value: 'false', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'captureDropTableId', value: 'drop_castle_basic_capture', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'sackDropTableId', value: 'drop_castle_basic_sack', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'destroyDropTableId', value: 'drop_castle_basic_destroy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'destroyable', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_1', field: 'explored', value: 'false', lang: '', version: '1', meta: '' },
        
        { table: 'Locations', id: 'village_3', field: 'nameKey', value: 'location.village3', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'type', value: 'Village', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'x', value: '3000', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'y', value: '800', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'relation', value: 'Neutral', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'owner', value: 'None', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'autoCapture', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'captureDropTableId', value: 'drop_village_basic_capture', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'sackDropTableId', value: 'drop_village_basic_sack', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'destroyDropTableId', value: 'drop_village_basic_destroy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'destroyable', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_3', field: 'explored', value: 'false', lang: '', version: '1', meta: '' },
        
        { table: 'Locations', id: 'village_4', field: 'nameKey', value: 'location.village4', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'type', value: 'Village', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'x', value: '1200', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'y', value: '2000', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'relation', value: 'Friendly', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'owner', value: 'Player', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'autoCapture', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'captureDropTableId', value: 'drop_village_basic_capture', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'sackDropTableId', value: 'drop_village_basic_sack', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'destroyDropTableId', value: 'drop_village_basic_destroy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'destroyable', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'village_4', field: 'explored', value: 'true', lang: '', version: '1', meta: '' },
        
        { table: 'Locations', id: 'castle_2', field: 'nameKey', value: 'location.castle2', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'type', value: 'Castle', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'x', value: '4000', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'y', value: '1500', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'relation', value: 'Hostile', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'owner', value: 'Enemy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'autoCapture', value: 'false', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'captureDropTableId', value: 'drop_castle_basic_capture', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'sackDropTableId', value: 'drop_castle_basic_sack', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'destroyDropTableId', value: 'drop_castle_basic_destroy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'destroyable', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'castle_2', field: 'explored', value: 'false', lang: '', version: '1', meta: '' },
        
        { table: 'Locations', id: 'mill_1', field: 'nameKey', value: 'location.mill1', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'type', value: 'Mill', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'x', value: '800', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'y', value: '400', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'relation', value: 'Neutral', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'owner', value: 'None', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'autoCapture', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'captureDropTableId', value: 'drop_mill_basic_capture', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'sackDropTableId', value: 'drop_mill_basic_sack', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'destroyDropTableId', value: 'drop_mill_basic_destroy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'destroyable', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'mill_1', field: 'explored', value: 'false', lang: '', version: '1', meta: '' },
        
        { table: 'Locations', id: 'temple_1', field: 'nameKey', value: 'location.temple1', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'type', value: 'Temple', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'x', value: '2000', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'y', value: '2500', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'relation', value: 'Neutral', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'owner', value: 'None', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'autoCapture', value: 'false', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'captureDropTableId', value: 'drop_temple_basic_capture', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'sackDropTableId', value: 'drop_temple_basic_sack', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'destroyDropTableId', value: 'drop_temple_basic_destroy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'destroyable', value: 'false', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'temple_1', field: 'explored', value: 'false', lang: '', version: '1', meta: '' },
        
        { table: 'Locations', id: 'ruins_1', field: 'nameKey', value: 'location.ruins1', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'type', value: 'Ruins', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'x', value: '3500', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'y', value: '3000', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'relation', value: 'Neutral', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'owner', value: 'None', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'autoCapture', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'captureDropTableId', value: 'drop_ruins_basic_capture', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'sackDropTableId', value: 'drop_ruins_basic_sack', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'destroyDropTableId', value: 'drop_ruins_basic_destroy', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'destroyable', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Locations', id: 'ruins_1', field: 'explored', value: 'false', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'width', value: '20', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'height', value: '8', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'maxCardsPerRound', value: '3', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'playerAreaX', value: '0', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'playerAreaY', value: '0', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'playerAreaWidth', value: '5', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'playerAreaHeight', value: '8', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'enemyAreaX', value: '15', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'enemyAreaY', value: '0', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'enemyAreaWidth', value: '5', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'enemyAreaHeight', value: '8', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'enemyTotalPower', value: '100', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'enemyFormationCount', value: '3', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'enemyMaxPowerDiff', value: '10', lang: '', version: '1', meta: '' },
        { table: 'Battles', id: 'battle_1', field: 'enemyMinSinglePower', value: '5', lang: '', version: '1', meta: '' },
        
        // Formations 表
        { table: 'Formations', id: 'formation_line', field: 'nameKey', value: 'formation.line', lang: '', version: '1', meta: '' },
        { table: 'Formations', id: 'formation_line', field: 'shape', value: '1100', lang: '', version: '1', meta: '' },
        { table: 'Formations', id: 'formation_line', field: 'canRotate', value: 'true', lang: '', version: '1', meta: '' },
        { table: 'Formations', id: 'formation_line', field: 'canMirror', value: 'false', lang: '', version: '1', meta: '' },
        { table: 'Formations', id: 'formation_square', field: 'nameKey', value: 'formation.square', lang: '', version: '1', meta: '' },
        { table: 'Formations', id: 'formation_square', field: 'shape', value: '1111', lang: '', version: '1', meta: '' },
        { table: 'Formations', id: 'formation_square', field: 'canRotate', value: 'false', lang: '', version: '1', meta: '' },
        { table: 'Formations', id: 'formation_square', field: 'canMirror', value: 'false', lang: '', version: '1', meta: '' },
        
        // Cards 表
        { table: 'Cards', id: 'card_swordsman_line', field: 'nameKey', value: 'card.swordsmanLine', lang: '', version: '1', meta: '' },
        { table: 'Cards', id: 'card_swordsman_line', field: 'formationId', value: 'formation_line', lang: '', version: '1', meta: '' },
        { table: 'Cards', id: 'card_swordsman_line', field: 'unitId', value: 'unit_swordsman', lang: '', version: '1', meta: '' },
        { table: 'Cards', id: 'card_archer_square', field: 'nameKey', value: 'card.archerSquare', lang: '', version: '1', meta: '' },
        { table: 'Cards', id: 'card_archer_square', field: 'formationId', value: 'formation_square', lang: '', version: '1', meta: '' },
        { table: 'Cards', id: 'card_archer_square', field: 'unitId', value: 'unit_archer', lang: '', version: '1', meta: '' },
        
        // GlobalSkills 表
        { table: 'GlobalSkills', id: 'skill_capture_boost', field: 'nameKey', value: 'skill.captureBoost', lang: '', version: '1', meta: '' },
        { table: 'GlobalSkills', id: 'skill_capture_boost', field: 'targetType', value: 'all', lang: '', version: '1', meta: '' },
        { table: 'GlobalSkills', id: 'skill_capture_boost', field: 'effectType', value: 'power_boost', lang: '', version: '1', meta: '' },
        { table: 'GlobalSkills', id: 'skill_capture_boost', field: 'effectValue', value: '5', lang: '', version: '1', meta: '' },
        { table: 'GlobalSkills', id: 'skill_capture_boost', field: 'captureRateBoost', value: '0.1', lang: '', version: '1', meta: '' },
        
        // Units 表
        { table: 'Units', id: 'unit_swordsman', field: 'nameKey', value: 'unit.swordsman', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_swordsman', field: 'attack', value: '12', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_swordsman', field: 'hp', value: '50', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_swordsman', field: 'speed', value: '1.0', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_swordsman', field: 'race', value: 'human', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_swordsman', field: 'type', value: 'swordsman', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_archer', field: 'nameKey', value: 'unit.archer', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_archer', field: 'attack', value: '9', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_archer', field: 'hp', value: '40', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_archer', field: 'speed', value: '1.1', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_archer', field: 'race', value: 'human', lang: '', version: '1', meta: '' },
        { table: 'Units', id: 'unit_archer', field: 'type', value: 'archer', lang: '', version: '1', meta: '' },
        
        { table: 'Texts', id: 'unit.swordsman', field: 'key', value: 'unit.swordsman', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'unit.swordsman', field: 'value', value: '剑士', lang: 'zh', version: '1', meta: '' },
        { table: 'Texts', id: 'unit.swordsman', field: 'value', value: 'Swordsman', lang: 'en', version: '1', meta: '' }
      ]
    };
  }

  // 解析 CSV 为配置对象
  function parseCsvToConfig(csvText) {
    const lines = csvText.split('\n').filter(line => line.trim());
    if (lines.length < 2) return null;
    
    // 选择分隔符：优先检测制表符，其次逗号
    const delimiter = (lines[0].indexOf('\t') >= 0 && lines[0].indexOf(',') < 0) ? '\t' : ',';
    // 规范化表头：去除BOM、去空格、统一小写
    let headers = lines[0].split(delimiter);
    if (headers.length) {
      headers[0] = headers[0].replace(/^\uFEFF/, '');
    }
    headers = headers.map(h => (h || '').trim().toLowerCase());
    const rows = [];
    
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(delimiter);
      const row = {};
      headers.forEach((header, index) => {
        let v = values[index] || '';
        if (typeof v === 'string') v = v.replace(/^\s+|\s+$/g, '');
        row[header] = v;
      });
      rows.push(row);
    }
    
    return { rows };
  }

  // 将两种格式解析为内部结构：
  // 1) { locations: [...] }
  // 2) { rows: [{table,id,field,value,lang,...}, ...] }（单Sheet）
  function parseConfigData(conf) {
    if (!conf) return null;
    if (Array.isArray(conf.locations)) {
      return { locations: conf.locations };
    }
    if (Array.isArray(conf.rows)) {
      const originalRows = conf.rows;
      const textByKey = new Map();
      const locMap = new Map();
      const prodByLoc = new Map();
      const dropsByTableId = new Map();
      const battleMap = new Map();
      const formationMap = new Map();
      const cardMap = new Map();
      const unitMap = new Map();
      const skillMap = new Map();
      // 宽表占位列名（__EMPTY_n）到真实字段名的映射：按表独立维护
      const aliasByTable = new Map(); // Map<tableName, Map<alias, realFieldName>>
      
      // 第一遍：收集各表的列名映射（宽表表头行：id 为空，field 可能为 '' 或 __EMPTY_n，value=列名）
      for (const r of originalRows) {
        const table = r.table;
        const id = (r.id || '').trim();
        const field = r.field;
        const value = r.value;
        if (!table || id) continue;
        if ((field === '' || field == null || /^__EMPTY/i.test(String(field))) && value) {
          const m = aliasByTable.get(table) || new Map();
          const key = (field == null ? '' : String(field));
          m.set(key, String(value));
          aliasByTable.set(table, m);
        }
      }

      // 第二遍：将宽表行“组装”为长表行集合（支持 id 记录在 value 列）
      const rows = [];
      const currentIdByTable = new Map(); // Map<tableName, string>
      for (const r of originalRows) {
        const table = r.table;
        if (!table) continue;
        const lang = r.lang; const version = r.version; const meta = r.meta;
        const m = aliasByTable.get(table) || new Map();

        // 规范化字段名
        let f = r.field == null ? '' : String(r.field);
        if (m.has(f)) f = m.get(f);

        // 1) 识别“id 行”：field 规范化后为 'id'，则把 value 作为当前记录 id
        if (f.toLowerCase && f.toLowerCase() === 'id') {
          const logicalId = (r.value || '').trim();
          if (logicalId) currentIdByTable.set(table, logicalId);
          continue;
        }

        // 2) 其余字段：使用当前表的 logicalId 组装为标准行
        const logicalId = currentIdByTable.get(table);
        if (logicalId && f) {
          const cell = r.value;
          if (cell != null && cell !== '') {
            rows.push({ table, id: logicalId, field: f, value: cell, lang, version, meta });
          }
        }
      }

      for (const r of rows) {
        const table = r.table;
        const id = (r.id || '').trim();
        let field = r.field;
        const value = r.value;
        const lang = r.lang;
        // 兜底：直接按 __EMPTY 索引映射（兼容未能正确建立 alias 的宽表）
        if (table === 'Locations' && /^(__EMPTY|)$/.test(String(r.field || ''))) {
          const fixed = new Map([
            ['', 'id'],
            ['__EMPTY', 'nameKey'],
            ['__EMPTY_1', 'type'],
            ['__EMPTY_2', 'x'],
            ['__EMPTY_3', 'y'],
            ['__EMPTY_4', 'relation'],
            ['__EMPTY_5', 'owner'],
            ['__EMPTY_6', 'autoCapture'],
            ['__EMPTY_7', 'dropTableId'],
            ['__EMPTY_8', 'destroyable'],
            ['__EMPTY_9', 'explored'],
            ['__EMPTY_10', 'captureDropTableId'],
            ['__EMPTY_11', 'sackDropTableId'],
            ['__EMPTY_12', 'destroyDropTableId'],
            ['__EMPTY_13', 'lang'],
            ['__EMPTY_14', 'version'],
            ['__EMPTY_15', 'meta']
          ]);
          if (fixed.has(r.field || '')) field = fixed.get(r.field || '');
        }
        if (table === 'Texts') {
          if (field === 'value' && (lang === 'zh' || !lang)) {
            const keyRow = rows.find(rr => rr.table === 'Texts' && rr.id === id && rr.field === 'key');
            const key = keyRow ? keyRow.value : id;
            textByKey.set(key, value);
          }
        } else if (table === 'Locations') {
          if (!id) continue; // 跳过缺少 id 的行
          if (!locMap.has(id)) locMap.set(id, { id });
          locMap.get(id)[field] = value;
        } else if (table === 'Production') {
          if (!prodByLoc.has(id)) prodByLoc.set(id, {});
          prodByLoc.get(id)[field] = value;
        } else if (table === 'Drops') {
          // Drops: id 作为 tableId，这里聚合为 { tableId: [{ itemId, min, max }] }
          if (!dropsByTableId.has(id)) dropsByTableId.set(id, {});
          const rec = dropsByTableId.get(id);
          rec[field] = value;
        } else if (table === 'Battles') {
          if (!battleMap.has(id)) battleMap.set(id, { id });
          battleMap.get(id)[field] = value;
        } else if (table === 'Formations') {
          if (!formationMap.has(id)) formationMap.set(id, { id });
          formationMap.get(id)[field] = value;
        } else if (table === 'Cards') {
          if (!cardMap.has(id)) cardMap.set(id, { id });
          cardMap.get(id)[field] = value;
        } else if (table === 'Units') {
          if (!unitMap.has(id)) unitMap.set(id, { id });
          unitMap.get(id)[field] = value;
        } else if (table === 'GlobalSkills') {
          if (!skillMap.has(id)) skillMap.set(id, { id });
          skillMap.get(id)[field] = value;
        }
      }
      // 组装地点
      const locations = [];
      for (const [, raw] of locMap) {
        const nameKey = raw.nameKey || raw.NameKey || raw.name || '';
        const loc = {
          id: raw.id || raw.Id || raw.ID,
          name: textByKey.get(nameKey) || nameKey || '未命名',
          x: Number((raw.x ?? raw.X ?? raw.posX ?? raw.PosX ?? 0)),
          y: Number((raw.y ?? raw.Y ?? raw.posY ?? raw.PosY ?? 0)),
          type: String(raw.type ?? raw.Type ?? 'Village'),
          relation: String(raw.relation ?? raw.Relation ?? 'Neutral'),
          production: [],
          captureDropTableId: raw.captureDropTableId || raw.CaptureDropTableId || raw.dropTableId || raw.DropTableId || '',
          sackDropTableId: raw.sackDropTableId || raw.SackDropTableId || '',
          destroyDropTableId: raw.destroyDropTableId || raw.DestroyDropTableId || '',
        };
        if (raw.owner || raw.Owner) loc.owner = String(raw.owner ?? raw.Owner);
        if (raw.autoCapture || raw.AutoCapture) {
          const v = String(raw.autoCapture ?? raw.AutoCapture).toLowerCase();
          loc.autoCapture = (v === 'true' || v === '1' || v === 'yes');
        }
        // 关联产出：遍历 prodByLoc 中 locationId==raw.id 的记录
        for (const [, pr] of prodByLoc) {
          if (String(pr.locationId) === String(raw.id)) {
            const perMinute = Number(pr.perMinute || 0);
            const resource = String(pr.resource || 'gold');
            if (perMinute > 0) loc.production.push({ resource, perMinute });
          }
        }
        locations.push(loc);
      }
      // 规范化 Drops：将每个 id 聚合的字段拆分为条目数组（支持多条同 id）
      // 支持 CSV 行模型：同一个 tableId 多行；这里重扫 rows 生成数组
      const dropTables = new Map();
      for (const r of rows) {
        if (r.table !== 'Drops') continue;
        const tableId = r.id; // id 即 tableId
        if (!dropTables.has(tableId)) dropTables.set(tableId, []);
        // 需要 itemId,min,max 三个字段成组，这里采用逐行累积方式
        // 按行写入：当 field==itemId 时新开一条记录
        if (r.field === 'itemId') {
          dropTables.get(tableId).push({ itemId: r.value, min: 0, max: 0 });
        } else if (r.field === 'min') {
          const arr = dropTables.get(tableId);
          if (arr.length) arr[arr.length - 1].min = Number(r.value || 0);
        } else if (r.field === 'max') {
          const arr = dropTables.get(tableId);
          if (arr.length) arr[arr.length - 1].max = Number(r.value || 0);
        }
      }
      // 组装战斗相关数据
      const battles = new Map();
      for (const [, raw] of battleMap) {
        const nameKey = raw.nameKey || raw.name || '';
        const battle = {
          id: raw.id,
          name: textByKey.get(nameKey) || nameKey || '未知战场',
          width: Number(raw.width || 20),
          height: Number(raw.height || 8),
          maxCardsPerRound: Number(raw.maxCardsPerRound || 3),
          playerArea: {
            x: Number(raw.playerAreaX || 0),
            y: Number(raw.playerAreaY || 0),
            width: Number(raw.playerAreaWidth || 5),
            height: Number(raw.playerAreaHeight || 8)
          },
          enemyArea: {
            x: Number(raw.enemyAreaX || 15),
            y: Number(raw.enemyAreaY || 0),
            width: Number(raw.enemyAreaWidth || 5),
            height: Number(raw.enemyAreaHeight || 8)
          },
          enemyRules: {
            totalPower: Number(raw.enemyTotalPower || 100),
            formationCount: Number(raw.enemyFormationCount || 3),
            maxPowerDiff: Number(raw.enemyMaxPowerDiff || 10),
            minSinglePower: Number(raw.enemyMinSinglePower || 5)
          }
        };
        battles.set(battle.id, battle);
      }

      const formations = new Map();
      for (const [, raw] of formationMap) {
        const nameKey = raw.nameKey || raw.name || '';
        const formation = {
          id: raw.id,
          name: textByKey.get(nameKey) || nameKey || '未知队形',
          shape: raw.shape || '1100',
          canRotate: raw.canRotate === 'true',
          canMirror: raw.canMirror === 'true'
        };
        formations.set(formation.id, formation);
      }

      const units = new Map();
      for (const [, raw] of unitMap) {
        const nameKey = raw.nameKey || raw.name || '';
        const unit = {
          id: raw.id,
          name: textByKey.get(nameKey) || nameKey || '未知单位',
          attack: Number(raw.attack || 10),
          hp: Number(raw.hp || 40),
          speed: Number(raw.speed || 1.0),
          race: raw.race || 'human',
          type: raw.type || 'swordsman'
        };
        units.set(unit.id, unit);
      }

      const cards = new Map();
      for (const [, raw] of cardMap) {
        const nameKey = raw.nameKey || raw.name || '';
        const card = {
          id: raw.id,
          name: textByKey.get(nameKey) || nameKey || '未知卡牌',
          formationId: raw.formationId || '',
          unitId: raw.unitId || ''
        };
        cards.set(card.id, card);
      }

      const globalSkills = new Map();
      for (const [, raw] of skillMap) {
        const nameKey = raw.nameKey || raw.name || '';
        const skill = {
          id: raw.id,
          name: textByKey.get(nameKey) || nameKey || '未知技能',
          targetType: raw.targetType || 'all',
          effectType: raw.effectType || 'power_boost',
          effectValue: Number(raw.effectValue || 0),
          captureRateBoost: Number(raw.captureRateBoost || 0)
        };
        globalSkills.set(skill.id, skill);
      }

      return { 
        locations, 
        dropTables, 
        battles, 
        formations, 
        units, 
        cards, 
        globalSkills 
      };
    }
    return null;
  }

  function validateParsed(parsed) {
    const errors = [];
    if (!parsed || !Array.isArray(parsed.locations)) {
      errors.push('locations 缺失或类型错误');
      return errors;
    }
    for (const loc of parsed.locations) {
      if (!loc.id) errors.push('Location 缺少 id');
      if (typeof loc.x !== 'number' || typeof loc.y !== 'number') errors.push(`Location ${loc.id || '?'} 坐标非法`);
      const rel = loc.relation;
      if (!['Friendly', 'Neutral', 'Hostile'].includes(String(rel))) errors.push(`Location ${loc.id} relation 非法: ${rel}`);
      if (loc.production && !Array.isArray(loc.production)) errors.push(`Location ${loc.id} production 类型错误`);
      if (Array.isArray(loc.production)) {
        for (const p of loc.production) {
          if (!p.resource) errors.push(`Location ${loc.id} production 缺少 resource`);
          if (typeof p.perMinute !== 'number') errors.push(`Location ${loc.id} production.perMinute 类型错误`);
        }
      }
    }
    return errors;
  }

  // 工具函数
  function screenToWorld(sx, sy) {
    const cx = (sx - canvas.width / 2) / camera.scale + camera.x;
    const cy = (sy - canvas.height / 2) / camera.scale + camera.y;
    return { x: cx, y: cy };
  }

  function centerCameraOn(wx, wy) {
    camera.x = wx;
    camera.y = wy;
    clampCameraToWorld();
  }

  function smoothCenterCameraOn(wx, wy, lerp) {
    camera.x += (wx - camera.x) * lerp;
    camera.y += (wy - camera.y) * lerp;
  }

  function clampCameraToWorld() {
    // 保证相机中心在世界范围内，同时考虑缩放后的视口
    const halfW = (canvas.width / 2) / camera.scale;
    const halfH = (canvas.height / 2) / camera.scale;
    camera.x = clamp(camera.x, halfW, world.width - halfW);
    camera.y = clamp(camera.y, halfH, world.height - halfH);
  }

  function setPlayerTarget(wx, wy) {
    player.targetX = clamp(wx, 0, world.width);
    player.targetY = clamp(wy, 0, world.height);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // 巡逻系统更新
  function updatePatrols(dt) {
    const currentTime = Date.now();
    
    world.patrols.forEach((patrol) => {
      // 检查是否需要生成新的巡逻单位
      if (patrol.aliveUnits.length < patrol.maxAlive) {
        const timeSinceLastSpawn = currentTime - patrol.lastSpawnTime;
        if (timeSinceLastSpawn >= patrol.spawnCdSec * 1000) {
          spawnPatrolUnit(patrol);
          patrol.lastSpawnTime = currentTime;
        }
      }
      
      // 更新现有巡逻单位的移动
      patrol.aliveUnits.forEach((unit, index) => {
        updatePatrolUnit(unit, patrol, dt);
      });
    });
    
    // 清理已死亡的巡逻单位
    world.patrolUnits = world.patrolUnits.filter(unit => unit.hp > 0);
    world.patrols.forEach(patrol => {
      patrol.aliveUnits = patrol.aliveUnits.filter(unit => unit.hp > 0);
    });
  }

  // 生成巡逻单位
  function spawnPatrolUnit(patrol) {
    const location = world.locations.find(loc => loc.id === patrol.locationId);
    if (!location) return;
    
    // 在生成半径内随机位置
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * patrol.spawnRadius;
    const x = location.x + Math.cos(angle) * distance;
    const y = location.y + Math.sin(angle) * distance;
    
    const unit = {
      id: `patrol_${patrol.id}_${Date.now()}`,
      patrolId: patrol.id,
      unitId: patrol.unitId,
      name: getUnitName(patrol.unitId),
      x: x,
      y: y,
      targetX: x,
      targetY: y,
      hp: 50,
      maxHp: 50,
      speed: 50, // 世界单位/秒
      aggroRadius: patrol.aggroRadius,
      leashRadius: patrol.leashRadius,
      homeX: location.x,
      homeY: location.y,
      state: 'patrol', // patrol, chase, return
      lastStateChange: Date.now()
    };
    
    patrol.aliveUnits.push(unit);
    world.patrolUnits.push(unit);
    
    console.log(`[patrol] 生成巡逻单位: ${unit.name} 在 (${Math.round(x)}, ${Math.round(y)})`);
  }

  // 更新巡逻单位
  function updatePatrolUnit(unit, patrol, dt) {
    const distToPlayer = Math.hypot(player.x - unit.x, player.y - unit.y);
    const distToHome = Math.hypot(unit.homeX - unit.x, unit.homeY - unit.y);
    
    // 状态机
    if (unit.state === 'patrol') {
      // 巡逻状态：检测玩家
      if (distToPlayer <= unit.aggroRadius) {
        unit.state = 'chase';
        unit.lastStateChange = Date.now();
        console.log(`[patrol] ${unit.name} 开始追击玩家`);
      } else {
        // 随机巡逻移动
        if (Math.random() < 0.01) { // 1% 概率改变目标
          const angle = Math.random() * Math.PI * 2;
          const distance = Math.random() * patrol.spawnRadius;
          unit.targetX = unit.homeX + Math.cos(angle) * distance;
          unit.targetY = unit.homeY + Math.sin(angle) * distance;
        }
      }
    } else if (unit.state === 'chase') {
      // 追击状态：追击玩家
      unit.targetX = player.x;
      unit.targetY = player.y;
      
      // 检查是否超出牵引范围
      if (distToHome > unit.leashRadius) {
        unit.state = 'return';
        unit.lastStateChange = Date.now();
        console.log(`[patrol] ${unit.name} 超出范围，返回基地`);
      }
    } else if (unit.state === 'return') {
      // 返回状态：返回基地
      unit.targetX = unit.homeX;
      unit.targetY = unit.homeY;
      
      // 检查是否回到基地附近
      if (distToHome <= patrol.spawnRadius) {
        unit.state = 'patrol';
        unit.lastStateChange = Date.now();
        console.log(`[patrol] ${unit.name} 返回基地，继续巡逻`);
      }
    }
    
    // 移动逻辑
    const dx = unit.targetX - unit.x;
    const dy = unit.targetY - unit.y;
    const dist = Math.hypot(dx, dy);
    
    if (dist > 1) {
      const moveDist = unit.speed * dt;
      unit.x += (dx / dist) * moveDist;
      unit.y += (dy / dist) * moveDist;
    }

    // 交战触发：接触玩家则进入战斗
    const engageDist = 10;
    const distAfter = Math.hypot(player.x - unit.x, player.y - unit.y);
    if (state.mode === Mode.MAP && distAfter <= engageDist) {
      triggerBattleFromPatrol(patrol);
    }
  }

  // 获取单位名称
  function getUnitName(unitId) {
    if (!lastParsedConfig || !lastParsedConfig.texts) return '巡逻兵';
    return lastParsedConfig.texts.get(unitId) || '巡逻兵';
  }

  // 由巡逻触发战斗
  function triggerBattleFromPatrol(patrol) {
    if (state.mode !== Mode.MAP) return;
    hidePopup();
    const location = world.locations.find(loc => loc.id === patrol.locationId) || null;
    pushMessage('遭遇巡逻队，进入战斗');
    startBattle(location || { id: patrol.locationId, name: '巡逻遭遇战', type: 'Patrol', relation: 'Hostile' });
  }

  // 自启动
  window.addEventListener('DOMContentLoaded', init);
  
  // 将清除存档函数暴露到全局作用域，方便控制台调用
  window.clearSave = clearSave;
  
  // 暴露配置相关函数到全局作用域（用于测试）
  window.getHardcodedConfig = getHardcodedConfig;
  window.parseConfigData = parseConfigData;
})();


