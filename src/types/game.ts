export type Choice = 'rock' | 'paper' | 'scissors';

export interface GameState {
  playerScore: number;
  aiScore: number;
  currentRound: number;
  playerChoice: Choice | null;
  aiChoice: Choice | null;
  roundResult: string | null;
  gameResult: string | null;
}

export interface GameResult {
  winner: 'player' | 'ai' | 'draw';
  message: string;
} 