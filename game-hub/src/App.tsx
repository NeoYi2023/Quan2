import { useState } from 'react'
import { Routes, Route, Link, useNavigate } from 'react-router-dom'
import './App.css'

interface Game {
  id: string
  title: string
  description: string
  image: string
  path: string
  status: 'completed' | 'in-progress' | 'planned'
}

// 游戏列表组件
function GameList() {
  const [games] = useState<Game[]>([
    {
      id: '1',
      title: '吞噬游戏',
      description: '一个基于吞噬机制的休闲游戏，玩家控制一个可以吞噬其他小球和食物的球体，通过不断成长来获得更高的分数。',
      image: '/games/agario-preview.png',
      path: '/games/agario',
      status: 'completed'
    },
    {
      id: '2',
      title: '贪吃蛇',
      description: '经典的贪吃蛇游戏，控制蛇吃食物并不断成长，但要小心不要撞到墙壁或自己的身体。',
      image: '/games/snake-preview.png',
      path: '/games/snake',
      status: 'planned'
    },
    {
      id: '3',
      title: '俄罗斯方块',
      description: '经典的俄罗斯方块游戏，通过旋转和移动下落的方块，尽可能多地消除完整的行。',
      image: '/games/tetris-preview.png',
      path: '/games/tetris',
      status: 'planned'
    }
  ])

  return (
    <div className="app">
      <header className="header">
        <h1>游戏中心</h1>
        <p>欢迎来到我的游戏集合！这里汇集了我开发的所有游戏。</p>
      </header>

      <main className="game-grid">
        {games.map(game => (
          <div key={game.id} className="game-card">
            <div className="game-image">
              <img src={game.image} alt={game.title} />
              <div className={`status-badge ${game.status}`}>
                {game.status === 'completed' ? '已完成' : 
                 game.status === 'in-progress' ? '开发中' : '计划中'}
              </div>
            </div>
            <div className="game-info">
              <h2>{game.title}</h2>
              <p>{game.description}</p>
              <Link to={game.path} className="play-button">
                开始游戏
              </Link>
            </div>
          </div>
        ))}
      </main>

      <footer className="footer">
        <p>© 2024 游戏中心 - 所有游戏均由我开发</p>
      </footer>
    </div>
  )
}

// 游戏页面组件
function GamePage() {
  const navigate = useNavigate()

  return (
    <div className="game-page">
      <div className="game-header">
        <button className="back-button" onClick={() => navigate('/')}>
          返回游戏列表
        </button>
        <h1>吞噬游戏</h1>
      </div>
      <div className="game-container">
        <iframe 
          src="http://localhost:3001" 
          title="吞噬游戏"
          className="game-frame"
        />
      </div>
    </div>
  )
}

// 主应用组件
function App() {
  return (
    <Routes>
      <Route path="/" element={<GameList />} />
      <Route path="/games/agario" element={<GamePage />} />
      <Route path="*" element={<GameList />} />
    </Routes>
  )
}

export default App
