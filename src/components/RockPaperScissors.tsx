import React, { useState, useEffect } from 'react';
import { Button, Typography, Card, Space, Progress } from 'antd';
import { Choice, GameState, GameResult } from '../types/game';
import '../styles/RockPaperScissors.css';

const { Title, Text } = Typography;

const choices: Choice[] = ['rock', 'paper', 'scissors'];

const getRandomChoice = (): Choice => {
  return choices[Math.floor(Math.random() * choices.length)];
};

const getRoundResult = (playerChoice: Choice, aiChoice: Choice): GameResult => {
  if (playerChoice === aiChoice) {
    return {
      winner: 'draw',
      message: '平局！'
    };
  }

  const winConditions = {
    rock: 'scissors',
    paper: 'rock',
    scissors: 'paper'
  };

  if (winConditions[playerChoice] === aiChoice) {
    return {
      winner: 'player',
      message: '你赢了这一局！'
    };
  }

  return {
    winner: 'ai',
    message: 'AI赢了这一局！'
  };
};

export const RockPaperScissors: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>({
    playerScore: 0,
    aiScore: 0,
    currentRound: 1,
    playerChoice: null,
    aiChoice: null,
    roundResult: null,
    gameResult: null
  });

  const handleChoice = (choice: Choice) => {
    const aiChoice = getRandomChoice();
    const result = getRoundResult(choice, aiChoice);

    setGameState(prev => {
      const newState = {
        ...prev,
        playerChoice: choice,
        aiChoice,
        roundResult: result.message
      };

      if (result.winner === 'player') {
        newState.playerScore += 1;
      } else if (result.winner === 'ai') {
        newState.aiScore += 1;
      }

      // 检查是否达到胜利条件
      if (newState.playerScore >= 2 || newState.aiScore >= 2) {
        newState.gameResult = newState.playerScore >= 2 ? '恭喜你赢了！' : 'AI赢了！';
      } else {
        newState.currentRound += 1;
      }

      return newState;
    });
  };

  const resetGame = () => {
    setGameState({
      playerScore: 0,
      aiScore: 0,
      currentRound: 1,
      playerChoice: null,
      aiChoice: null,
      roundResult: null,
      gameResult: null
    });
  };

  const getChoiceEmoji = (choice: Choice | null): string => {
    switch (choice) {
      case 'rock': return '✊';
      case 'paper': return '✋';
      case 'scissors': return '✌️';
      default: return '❓';
    }
  };

  return (
    <div className="rock-paper-scissors">
      <Title level={2}>剪刀石头布</Title>
      
      <div className="game-info">
        <Text>第 {gameState.currentRound} 局</Text>
        <div className="scores">
          <Text>玩家: {gameState.playerScore}</Text>
          <Text>AI: {gameState.aiScore}</Text>
        </div>
      </div>

      <div className="choices-display">
        <Card className="choice-card">
          <Title level={4}>你的选择</Title>
          <Text className="choice-emoji">{getChoiceEmoji(gameState.playerChoice)}</Text>
        </Card>
        <Card className="choice-card">
          <Title level={4}>AI的选择</Title>
          <Text className="choice-emoji">{getChoiceEmoji(gameState.aiChoice)}</Text>
        </Card>
      </div>

      {gameState.roundResult && (
        <Text className="round-result">{gameState.roundResult}</Text>
      )}

      {gameState.gameResult ? (
        <div className="game-over">
          <Text className="game-result">{gameState.gameResult}</Text>
          <Button type="primary" onClick={resetGame}>
            再来一局
          </Button>
        </div>
      ) : (
        <Space className="choice-buttons">
          <Button onClick={() => handleChoice('rock')}>✊ 石头</Button>
          <Button onClick={() => handleChoice('paper')}>✋ 布</Button>
          <Button onClick={() => handleChoice('scissors')}>✌️ 剪刀</Button>
        </Space>
      )}
    </div>
  );
}; 