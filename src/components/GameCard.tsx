import React from 'react';
import { Card, Rate } from 'antd';
import { Game } from '../types/game';

interface GameCardProps {
  game?: Game;
}

export const GameCard: React.FC<GameCardProps> = ({ game }) => {
  const defaultGame = {
    title: '示例游戏',
    cover: '/images/game-cover.jpg',
    rating: 4.5,
    releaseDate: '2024-03-20',
    genre: '动作冒险'
  };

  const gameData = game || defaultGame;

  return (
    <Card
      hoverable
      cover={<img alt={gameData.title} src={gameData.cover} />}
    >
      <Card.Meta
        title={gameData.title}
        description={
          <div>
            <Rate disabled defaultValue={gameData.rating} />
            <p>类型：{gameData.genre}</p>
            <p>发布日期：{gameData.releaseDate}</p>
          </div>
        }
      />
    </Card>
  );
}; 