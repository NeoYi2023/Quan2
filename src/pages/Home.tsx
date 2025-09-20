import React from 'react';
import { Typography } from 'antd';
import { RockPaperScissors } from '../components/RockPaperScissors';

const { Title } = Typography;

const Home: React.FC = () => {
  return (
    <div className="home-container">
      <section className="hero-section">
        <Title level={1}>在线小游戏</Title>
        <p>来玩一局剪刀石头布吧！</p>
      </section>

      <section className="game-section">
        <RockPaperScissors />
      </section>
    </div>
  );
};

export default Home; 