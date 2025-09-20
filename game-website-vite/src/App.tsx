import { useState, useEffect, useRef } from 'react'
import './App.css'
import playerImage from './assets/images/player.png'  // 玩家图片
import aiImage from './assets/images/ai.png'         // AI图片
import foodImage from './assets/images/food.png'     // 食物图片

// 定义游戏中的实体类型（玩家和AI）
interface Entity {
  x: number          // 实体X坐标
  y: number          // 实体Y坐标
  mass: number       // 实体质量
  radius: number     // 实体半径
  color: string      // 实体颜色
  vx: number         // X方向速度
  vy: number         // Y方向速度
  isPlayer: boolean  // 是否为玩家
  isAI: boolean      // 是否为AI
  id: string         // 实体唯一标识
  splitTime?: number // 分身时间记录
  parentId?: string  // 父分身ID
  image?: HTMLImageElement  // 实体图片
  angle: number      // 当前角度
  angularVelocity: number  // 角速度
  lastDirection: { x: number, y: number }  // 上一次的移动方向
}

// 定义食物类型
interface Food {
  x: number          // 食物X坐标
  y: number          // 食物Y坐标
  mass: number       // 食物质量
  radius: number     // 食物半径
  color: string      // 食物颜色
  image?: HTMLImageElement  // 食物图片
  angle: number      // 当前角度
  angularVelocity: number  // 角速度
}

function App() {
  // 画布引用
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // 游戏状态
  const [gameStarted, setGameStarted] = useState(false)  // 游戏是否开始
  const [score, setScore] = useState(0)                  // 游戏得分
  const [gameOver, setGameOver] = useState(false)        // 游戏是否结束
  const [aiCount, setAiCount] = useState(10)            // AI数量
  const [isFullscreen, setIsFullscreen] = useState(false)  // 是否全屏

  // 游戏配置
  const GRID_SIZE = 1000        // 游戏地图大小
  const CELL_SIZE = 1           // 单元格大小
  const INITIAL_MASS = 100      // 初始质量
  const MIN_SPLIT_MASS = 20     // 最小分身质量
  const FOOD_MASS = 2           // 食物质量
  const FOOD_COUNT = 1000       // 食物数量
  const SPLIT_DISTANCE = 15     // 分身弹射距离
  const SPLIT_SPEED = 15        // 分身弹射速度
  const EAT_THRESHOLD = 1.3     // 吞噬阈值（30%质量差）
  const VIEW_WIDTH = 500        // 可视区域宽度
  const VIEW_HEIGHT = 350       // 可视区域高度
  const FOOD_SPAWN_INTERVAL = 5000  // 食物生成间隔（5秒）
  const FOOD_SPAWN_COUNT = 300      // 每次生成的食物数量
  const FOOD_MAX_COUNT = 3000       // 食物最大数量
  const FOOD_MIN_COUNT = 1000       // 食物最小数量
  const MINIMAP_SIZE = 150          // 缩略图大小
  const MINIMAP_SCALE = MINIMAP_SIZE / GRID_SIZE  // 缩略图缩放比例

  // 游戏状态引用
  const gameState = useRef({
    player: [] as Entity[],     // 玩家数组
    ai: [] as Entity[],         // AI数组
    food: [] as Food[],         // 食物数组
    mouseX: 0,                  // 鼠标X坐标
    mouseY: 0,                  // 鼠标Y坐标
    keys: new Set<string>(),    // 按下的按键集合
    cameraX: 0,                 // 镜头X坐标
    cameraY: 0,                 // 镜头Y坐标
    playerDirection: { x: 0, y: 0 },  // 玩家移动方向
    lastFoodSpawnTime: 0,       // 上次生成食物的时间
    isFoodSpawning: true,       // 是否正在生成食物
    foodEatenCount: 0           // 被吃掉的食物计数
  })

  // 生成新食物的函数
  const generateNewFood = (isInitial: boolean = false) => {
    // 始终在全地图范围内随机生成食物
    const x = Math.random() * GRID_SIZE
    const y = Math.random() * GRID_SIZE
    
    const food = {
      x: Math.max(FOOD_MASS, Math.min(GRID_SIZE - FOOD_MASS, x)),
      y: Math.max(FOOD_MASS, Math.min(GRID_SIZE - FOOD_MASS, y)),
      mass: FOOD_MASS,
      radius: Math.sqrt(FOOD_MASS / Math.PI),
      color: '#ff0000',
      image: new Image(),
      angle: 0,
      angularVelocity: 0
    }

    // 立即加载食物图片
    food.image.src = foodImage
    return food
  }

  // 初始化游戏
  const initGame = () => {
    // 初始化玩家
    gameState.current.player = [{
      x: GRID_SIZE / 2,
      y: GRID_SIZE / 2,
      mass: INITIAL_MASS,
      radius: Math.sqrt(INITIAL_MASS / Math.PI),
      color: '#ffffff',
      vx: 0,
      vy: 0,
      isPlayer: true,
      isAI: false,
      id: 'player-0',
      image: new Image(),
      angle: 0,
      angularVelocity: 0,
      lastDirection: { x: 0, y: 0 }
    }]

    // 初始化AI
    gameState.current.ai = Array.from({ length: aiCount }, (_, i) => ({
      x: Math.random() * GRID_SIZE,
      y: Math.random() * GRID_SIZE,
      mass: INITIAL_MASS,
      radius: Math.sqrt(INITIAL_MASS / Math.PI),
      color: `hsl(${Math.random() * 360}, 70%, 50%)`,
      vx: 0,
      vy: 0,
      isPlayer: false,
      isAI: true,
      id: `ai-${i}`,
      image: new Image(),
      angle: 0,
      angularVelocity: 0,
      lastDirection: { x: 0, y: 0 }
    }))

    // 初始化食物，确保均匀分布
    gameState.current.food = Array.from({ length: FOOD_COUNT }, () => generateNewFood(true))

    // 初始化食物生成时间
    gameState.current.lastFoodSpawnTime = Date.now()
    gameState.current.isFoodSpawning = true
    gameState.current.foodEatenCount = 0

    // 加载图片
    const playerImg = new Image()
    const aiImg = new Image()
    const foodImg = new Image()

    playerImg.src = playerImage
    aiImg.src = aiImage
    foodImg.src = foodImage

    // 等待所有图片加载完成
    Promise.all([
      new Promise(resolve => playerImg.onload = resolve),
      new Promise(resolve => aiImg.onload = resolve),
      new Promise(resolve => foodImg.onload = resolve)
    ]).then(() => {
      // 更新游戏状态中的图片
      gameState.current.player.forEach(ball => {
        ball.image = playerImg
      })
      gameState.current.ai.forEach(ball => {
        ball.image = aiImg
      })
      gameState.current.food.forEach(food => {
        food.image = foodImg
      })
    })

    setGameStarted(true)
    setGameOver(false)
    setScore(0)
  }

  // 处理键盘输入
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 防止方向键滚动页面
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault()
      }

      gameState.current.keys.add(e.key)
      if (e.key === ' ') {
        splitPlayer()  // 按空格键分身
      }

      // 更新玩家移动方向
      switch(e.key) {
        case 'ArrowUp':
          gameState.current.playerDirection.y = -1  // 向上移动
          break
        case 'ArrowDown':
          gameState.current.playerDirection.y = 1   // 向下移动
          break
        case 'ArrowLeft':
          gameState.current.playerDirection.x = -1  // 向左移动
          break
        case 'ArrowRight':
          gameState.current.playerDirection.x = 1   // 向右移动
          break
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      // 防止方向键滚动页面
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault()
      }

      gameState.current.keys.delete(e.key)

      // 重置对应方向的移动
      switch(e.key) {
        case 'ArrowUp':
        case 'ArrowDown':
          gameState.current.playerDirection.y = 0  // 停止垂直移动
          break
        case 'ArrowLeft':
        case 'ArrowRight':
          gameState.current.playerDirection.x = 0  // 停止水平移动
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  // 处理鼠标移动
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const canvas = canvasRef.current
      if (!canvas) return

      const rect = canvas.getBoundingClientRect()
      gameState.current.mouseX = e.clientX - rect.left
      gameState.current.mouseY = e.clientY - rect.top
    }

    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  // 分身功能
  const splitPlayer = () => {
    const newPlayerBalls: Entity[] = []
    const currentTime = Date.now()
    
    gameState.current.player.forEach(ball => {
      if (ball.mass >= MIN_SPLIT_MASS * 2) {  // 检查是否达到分身条件
        const newMass = ball.mass / 2  // 分身后的质量减半
        
        // 使用当前移动方向作为分身方向
        const dx = gameState.current.playerDirection.x
        const dy = gameState.current.playerDirection.y
        const distance = Math.sqrt(dx * dx + dy * dy)
        
        // 如果没有移动方向，则使用默认方向（向右）
        const angle = distance > 0 
          ? Math.atan2(dy, dx)
          : 0

        // 创建新球
        newPlayerBalls.push({
          ...ball,
          mass: newMass,
          radius: Math.sqrt(newMass / Math.PI),
          x: ball.x + Math.cos(angle) * SPLIT_DISTANCE,  // 设置分身位置
          y: ball.y + Math.sin(angle) * SPLIT_DISTANCE,
          // 添加初始速度
          vx: Math.cos(angle) * SPLIT_SPEED,
          vy: Math.sin(angle) * SPLIT_SPEED,
          id: `player-${Date.now()}-${Math.random()}`,
          splitTime: currentTime,  // 记录分身时间
          parentId: ball.id,       // 记录父分身ID
          image: ball.image,       // 复制图片引用
          angle: 0,                // 初始角度
          angularVelocity: 0,      // 初始角速度
          lastDirection: { x: dx, y: dy }  // 初始方向
        })

        // 更新原球
        ball.mass = newMass
        ball.radius = Math.sqrt(newMass / Math.PI)
        ball.splitTime = currentTime
        // 给原球添加反向速度
        ball.vx = -Math.cos(angle) * SPLIT_SPEED
        ball.vy = -Math.sin(angle) * SPLIT_SPEED
      }
    })

    gameState.current.player.push(...newPlayerBalls)
  }

  // 合并分身
  const mergeSplits = () => {
    const currentTime = Date.now()
    const mergedBalls = new Set<string>()
    
    // 按父ID分组
    const groups = new Map<string, Entity[]>()
    gameState.current.player.forEach(ball => {
      if (ball.parentId) {
        if (!groups.has(ball.parentId)) {
          groups.set(ball.parentId, [])
        }
        groups.get(ball.parentId)?.push(ball)
      }
    })

    // 处理每个分组
    groups.forEach((balls, parentId) => {
      // 检查是否有超过10秒的分身
      const oldBalls = balls.filter(ball => 
        ball.splitTime && currentTime - ball.splitTime >= 10000
      )

      if (oldBalls.length >= 2) {
        // 找到原始球
        const originalBall = gameState.current.player.find(b => b.id === parentId)
        if (originalBall) {
          // 计算总质量
          const totalMass = oldBalls.reduce((sum, ball) => sum + ball.mass, 0)
          // 更新原始球
          originalBall.mass = totalMass
          originalBall.radius = Math.sqrt(totalMass / Math.PI)
          // 保持原始球的图片
          originalBall.image = originalBall.image
          // 标记要删除的分身
          oldBalls.forEach(ball => mergedBalls.add(ball.id))
        }
      }
    })

    // 删除已合并的分身
    gameState.current.player = gameState.current.player.filter(ball => !mergedBalls.has(ball.id))
  }

  // 更新镜头位置
  const updateCamera = () => {
    if (gameState.current.player.length > 0) {
      const mainPlayer = gameState.current.player[0]
      // 计算镜头位置，使主玩家位于中心
      gameState.current.cameraX = mainPlayer.x - (VIEW_WIDTH * CELL_SIZE) / 2
      gameState.current.cameraY = mainPlayer.y - (VIEW_HEIGHT * CELL_SIZE) / 2

      // 限制镜头不超出地图边界
      gameState.current.cameraX = Math.max(0, Math.min(gameState.current.cameraX, GRID_SIZE - VIEW_WIDTH * CELL_SIZE))
      gameState.current.cameraY = Math.max(0, Math.min(gameState.current.cameraY, GRID_SIZE - VIEW_HEIGHT * CELL_SIZE))
    }
  }

  // 使用setInterval来处理食物生成
  useEffect(() => {
    let foodSpawnInterval: number | undefined

    if (gameStarted && !gameOver) {
      foodSpawnInterval = window.setInterval(() => {
        const currentFoodCount = gameState.current.food.length
        console.log('当前食物数量:', currentFoodCount, '被吃掉的食物:', gameState.current.foodEatenCount)

        // 检查是否需要暂停生成
        if (currentFoodCount >= FOOD_MAX_COUNT) {
          gameState.current.isFoodSpawning = false
          return
        }

        // 检查是否需要恢复生成
        if (!gameState.current.isFoodSpawning && currentFoodCount < FOOD_MIN_COUNT) {
          gameState.current.isFoodSpawning = true
        }

        // 如果正在生成，则生成新食物
        if (gameState.current.isFoodSpawning) {
          const newFoodCount = Math.min(FOOD_SPAWN_COUNT, FOOD_MAX_COUNT - currentFoodCount)
          console.log('生成新食物数量:', newFoodCount)
          
          // 生成新食物并立即添加到数组中
          const newFood = Array.from({ length: newFoodCount }, () => generateNewFood(false))
          gameState.current.food.push(...newFood)
          
          // 强制重绘游戏以显示新食物
          if (canvasRef.current) {
            const ctx = canvasRef.current.getContext('2d')
            if (ctx) {
              drawGame()
            }
          }
        }
      }, FOOD_SPAWN_INTERVAL)
    }

    return () => {
      if (foodSpawnInterval) {
        clearInterval(foodSpawnInterval)
      }
    }
  }, [gameStarted, gameOver])

  // 绘制缩略图
  const drawMinimap = (ctx: CanvasRenderingContext2D) => {
    const minimapX = ctx.canvas.width - MINIMAP_SIZE - 10
    const minimapY = 10

    // 绘制缩略图背景
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'
    ctx.fillRect(minimapX, minimapY, MINIMAP_SIZE, MINIMAP_SIZE)

    // 绘制食物
    ctx.fillStyle = 'rgba(255, 0, 0, 0.3)'
    gameState.current.food.forEach(food => {
      ctx.beginPath()
      ctx.arc(
        minimapX + food.x * MINIMAP_SCALE,
        minimapY + food.y * MINIMAP_SCALE,
        1,
        0,
        Math.PI * 2
      )
      ctx.fill()
    })

    // 绘制AI
    ctx.fillStyle = 'rgba(0, 255, 0, 0.5)'
    gameState.current.ai.forEach(ai => {
      ctx.beginPath()
      ctx.arc(
        minimapX + ai.x * MINIMAP_SCALE,
        minimapY + ai.y * MINIMAP_SCALE,
        Math.max(2, ai.radius * MINIMAP_SCALE),
        0,
        Math.PI * 2
      )
      ctx.fill()
    })

    // 绘制玩家
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
    gameState.current.player.forEach(player => {
      ctx.beginPath()
      ctx.arc(
        minimapX + player.x * MINIMAP_SCALE,
        minimapY + player.y * MINIMAP_SCALE,
        Math.max(2, player.radius * MINIMAP_SCALE),
        0,
        Math.PI * 2
      )
      ctx.fill()
    })

    // 绘制可视区域
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
    ctx.lineWidth = 1
    ctx.strokeRect(
      minimapX + gameState.current.cameraX * MINIMAP_SCALE,
      minimapY + gameState.current.cameraY * MINIMAP_SCALE,
      VIEW_WIDTH * CELL_SIZE * MINIMAP_SCALE,
      VIEW_HEIGHT * CELL_SIZE * MINIMAP_SCALE
    )
  }

  // 更新AI移动
  const updateAIMovement = (ai: Entity) => {
    // 寻找最近的食物或可食用的球
    let targetX = ai.x
    let targetY = ai.y
    let minDistance = Infinity
    let foundTarget = false

    // 检查可食用的球
    const allBalls = gameState.current.player.concat(gameState.current.ai)
    allBalls.forEach(ball => {
      if (ball.id !== ai.id && ai.mass > ball.mass * EAT_THRESHOLD) {
        const dx = ball.x - ai.x
        const dy = ball.y - ai.y
        const distance = Math.sqrt(dx * dx + dy * dy)
        if (distance < minDistance) {
          minDistance = distance
          targetX = ball.x
          targetY = ball.y
          foundTarget = true
        }
      }
    })

    // 如果没有找到可食用的球，则寻找食物
    if (!foundTarget) {
      gameState.current.food.forEach(food => {
        const dx = food.x - ai.x
        const dy = food.y - ai.y
        const distance = Math.sqrt(dx * dx + dy * dy)
        if (distance < minDistance) {
          minDistance = distance
          targetX = food.x
          targetY = food.y
        }
      })
    }

    // 移动AI
    const dx = targetX - ai.x
    const dy = targetY - ai.y
    const distance = Math.sqrt(dx * dx + dy * dy)
    
    const speed = 10 / Math.sqrt(ai.mass)
    
    if (distance > 0) {
      // 计算当前方向与上一次方向的夹角
      const currentAngle = Math.atan2(dy, dx)
      const lastAngle = Math.atan2(ai.lastDirection.y, ai.lastDirection.x)
      let angleDiff = currentAngle - lastAngle

      // 标准化角度差到 [-PI, PI]
      if (angleDiff > Math.PI) angleDiff -= 2 * Math.PI
      if (angleDiff < -Math.PI) angleDiff += 2 * Math.PI

      // 如果角度变化大于等于180度，添加角速度
      if (Math.abs(angleDiff) >= Math.PI) {
        ai.angularVelocity = angleDiff * 0.1
      }

      // 更新角速度（添加阻尼）
      ai.angularVelocity *= 0.95

      // 更新角度
      ai.angle += ai.angularVelocity

      // 更新速度
      ai.vx = (dx / distance) * speed
      ai.vy = (dy / distance) * speed

      // 保存当前方向
      ai.lastDirection = { x: ai.vx, y: ai.vy }
    }

    ai.x += ai.vx
    ai.y += ai.vy

    // 边界检查
    ai.x = Math.max(ai.radius, Math.min(GRID_SIZE - ai.radius, ai.x))
    ai.y = Math.max(ai.radius, Math.min(GRID_SIZE - ai.radius, ai.y))
  }

  // 更新游戏状态
  const updateGame = () => {
    if (!gameStarted || gameOver) return

    // 更新镜头位置
    updateCamera()

    // 合并分身
    mergeSplits()

    // 更新玩家移动
    gameState.current.player.forEach(ball => {
      // 根据键盘输入计算移动方向
      const dx = gameState.current.playerDirection.x
      const dy = gameState.current.playerDirection.y
      const distance = Math.sqrt(dx * dx + dy * dy)
      
      // 根据质量计算速度（质量越大，速度越慢）
      const speed = 10 / Math.sqrt(ball.mass)
      
      if (distance > 0) {
        // 计算当前方向与上一次方向的夹角
        const currentAngle = Math.atan2(dy, dx)
        const lastAngle = Math.atan2(ball.lastDirection.y, ball.lastDirection.x)
        let angleDiff = currentAngle - lastAngle

        // 标准化角度差到 [-PI, PI]
        if (angleDiff > Math.PI) angleDiff -= 2 * Math.PI
        if (angleDiff < -Math.PI) angleDiff += 2 * Math.PI

        // 如果角度变化大于等于180度，添加角速度
        if (Math.abs(angleDiff) >= Math.PI) {
          ball.angularVelocity = angleDiff * 0.1  // 设置角速度
        }

        // 更新角速度（添加阻尼）
        ball.angularVelocity *= 0.95

        // 更新角度
        ball.angle += ball.angularVelocity

        // 更新速度
        ball.vx = (dx / distance) * speed
        ball.vy = (dy / distance) * speed

        // 保存当前方向
        ball.lastDirection = { x: dx, y: dy }
      } else {
        ball.vx = 0
        ball.vy = 0
      }

      // 更新位置
      ball.x += ball.vx
      ball.y += ball.vy

      // 边界检查，防止超出地图
      ball.x = Math.max(ball.radius, Math.min(GRID_SIZE - ball.radius, ball.x))
      ball.y = Math.max(ball.radius, Math.min(GRID_SIZE - ball.radius, ball.y))
    })

    // 更新AI移动
    gameState.current.ai.forEach(ai => {
      updateAIMovement(ai)
    })

    // 检查碰撞
    // 玩家吃食物
    gameState.current.player.forEach(player => {
      const eatenFood = gameState.current.food.filter(food => {
        const dx = food.x - player.x
        const dy = food.y - player.y
        const distance = Math.sqrt(dx * dx + dy * dy)
        
        if (distance < player.radius + food.radius) {
          player.mass += food.mass
          player.radius = Math.sqrt(player.mass / Math.PI)
          setScore(prev => prev + food.mass)
          gameState.current.foodEatenCount++
          return false
        }
        return true
      })
      gameState.current.food = eatenFood
    })

    // AI吃食物
    gameState.current.ai.forEach(ai => {
      const eatenFood = gameState.current.food.filter(food => {
        const dx = food.x - ai.x
        const dy = food.y - ai.y
        const distance = Math.sqrt(dx * dx + dy * dy)
        
        if (distance < ai.radius + food.radius) {
          ai.mass += food.mass
          ai.radius = Math.sqrt(ai.mass / Math.PI)
          gameState.current.foodEatenCount++
          return false
        }
        return true
      })
      gameState.current.food = eatenFood
    })

    // 检查游戏结束条件
    if (gameState.current.player.length === 0) {
      setGameOver(true)
    }
  }

  // 游戏循环
  useEffect(() => {
    let animationFrameId: number
    let lastUpdateTime = Date.now()

    const gameLoop = () => {
      const currentTime = Date.now()
      const deltaTime = currentTime - lastUpdateTime
      lastUpdateTime = currentTime

      updateGame()
      drawGame()
      
      animationFrameId = requestAnimationFrame(gameLoop)
    }

    if (gameStarted && !gameOver) {
      gameLoop()
    }

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId)
      }
    }
  }, [gameStarted, gameOver])

  // 绘制游戏
  const drawGame = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // 设置画布大小为可视区域大小
    if (isFullscreen) {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    } else {
      canvas.width = VIEW_WIDTH * CELL_SIZE
      canvas.height = VIEW_HEIGHT * CELL_SIZE
    }

    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // 计算缩放比例
    const scaleX = canvas.width / (VIEW_WIDTH * CELL_SIZE)
    const scaleY = canvas.height / (VIEW_HEIGHT * CELL_SIZE)
    const scale = Math.min(scaleX, scaleY)

    // 计算居中偏移
    const offsetX = (canvas.width - VIEW_WIDTH * CELL_SIZE * scale) / 2
    const offsetY = (canvas.height - VIEW_HEIGHT * CELL_SIZE * scale) / 2

    // 保存当前上下文状态
    ctx.save()
    
    // 应用缩放和偏移
    ctx.translate(offsetX, offsetY)
    ctx.scale(scale, scale)

    // 绘制食物
    gameState.current.food.forEach(food => {
      // 检查食物是否在可视区域内
      const foodScreenX = food.x - gameState.current.cameraX
      const foodScreenY = food.y - gameState.current.cameraY
      
      if (foodScreenX >= -food.radius && 
          foodScreenX <= VIEW_WIDTH * CELL_SIZE + food.radius &&
          foodScreenY >= -food.radius && 
          foodScreenY <= VIEW_HEIGHT * CELL_SIZE + food.radius) {
        
        if (food.image) {
          const size = food.radius * 2
          ctx.save()
          ctx.translate(foodScreenX, foodScreenY)
          ctx.rotate(food.angle || 0)
          ctx.drawImage(
            food.image,
            -size/2,
            -size/2,
            size,
            size
          )
          ctx.restore()
        } else {
          ctx.beginPath()
          ctx.arc(
            foodScreenX,
            foodScreenY,
            food.radius,
            0,
            Math.PI * 2
          )
          ctx.fillStyle = food.color
          ctx.fill()
        }
      }
    })

    // 绘制AI
    gameState.current.ai.forEach(ai => {
      const aiScreenX = ai.x - gameState.current.cameraX
      const aiScreenY = ai.y - gameState.current.cameraY
      
      if (aiScreenX >= -ai.radius && 
          aiScreenX <= VIEW_WIDTH * CELL_SIZE + ai.radius &&
          aiScreenY >= -ai.radius && 
          aiScreenY <= VIEW_HEIGHT * CELL_SIZE + ai.radius) {
        
        if (ai.image) {
          const size = ai.radius * 2
          ctx.save()
          ctx.translate(aiScreenX, aiScreenY)
          ctx.rotate(ai.angle)
          ctx.drawImage(
            ai.image,
            -size/2,
            -size/2,
            size,
            size
          )
          ctx.restore()
        } else {
          ctx.beginPath()
          ctx.arc(
            aiScreenX,
            aiScreenY,
            ai.radius,
            0,
            Math.PI * 2
          )
          ctx.fillStyle = ai.color
          ctx.fill()
        }
      }
    })

    // 绘制玩家
    gameState.current.player.forEach(player => {
      const playerScreenX = player.x - gameState.current.cameraX
      const playerScreenY = player.y - gameState.current.cameraY
      
      if (playerScreenX >= -player.radius && 
          playerScreenX <= VIEW_WIDTH * CELL_SIZE + player.radius &&
          playerScreenY >= -player.radius && 
          playerScreenY <= VIEW_HEIGHT * CELL_SIZE + player.radius) {
        
        if (player.image) {
          const size = player.radius * 2
          ctx.save()
          ctx.translate(playerScreenX, playerScreenY)
          ctx.rotate(player.angle)
          ctx.drawImage(
            player.image,
            -size/2,
            -size/2,
            size,
            size
          )
          ctx.restore()
        } else {
          ctx.beginPath()
          ctx.arc(
            playerScreenX,
            playerScreenY,
            player.radius,
            0,
            Math.PI * 2
          )
          ctx.fillStyle = player.color
          ctx.fill()
        }

        // 在玩家球体中心显示质量
        ctx.save()
        ctx.fillStyle = '#ffffff'
        ctx.font = `${Math.max(12, player.radius / 2)}px Arial`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(
          Math.round(player.mass).toString(),
          playerScreenX,
          playerScreenY
        )
        ctx.restore()
      }
    })

    // 恢复上下文状态
    ctx.restore()

    // 绘制缩略图
    drawMinimap(ctx)
  }

  // 处理全屏切换
  const toggleFullscreen = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    if (!document.fullscreenElement) {
      canvas.requestFullscreen()  // 进入全屏
      setIsFullscreen(true)
    } else {
      document.exitFullscreen()   // 退出全屏
      setIsFullscreen(false)
    }
  }

  // 监听全屏变化
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  return (
    <div className={`game-container ${isFullscreen ? 'fullscreen' : ''}`}>
      <h1>吞噬游戏</h1>
      <div className="game-info">
        <p>得分: {score}</p>
        {gameOver && <p className="game-over">游戏结束!</p>}
      </div>
      <canvas
        ref={canvasRef}
        width={GRID_SIZE}
        height={GRID_SIZE}
        className="game-board"
      />
      {!gameStarted && (
        <div className="game-settings">
          <div className="setting-item">
            <label htmlFor="aiCount">AI数量: {aiCount}</label>
            <input
              type="range"
              id="aiCount"
              min="1"
              max="50"
              value={aiCount}
              onChange={(e) => setAiCount(parseInt(e.target.value))}
            />
          </div>
          <button className="start-button" onClick={initGame}>
            开始游戏
          </button>
        </div>
      )}
      {gameOver && (
        <button className="start-button" onClick={initGame}>
          重新开始
        </button>
      )}
      <div className="instructions">
        <h2>操作说明</h2>
        <p>使用方向键控制球的移动</p>
        <p>按空格键进行分身</p>
        <p>吃掉红色豆子增加质量</p>
        <p>吃掉比自己小的球</p>
        <p>注意躲避比自己大的球</p>
      </div>
      <button className="fullscreen-button" onClick={toggleFullscreen}>
        {isFullscreen ? '退出全屏' : '全屏模式'}
      </button>
    </div>
  )
}

export default App
