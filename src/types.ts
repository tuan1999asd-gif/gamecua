export type Difficulty = 'easy' | 'hard' | 'super-hard';

export interface Bird {
  x: number;
  y: number;
  velocity: number;
  width: number;
  height: number;
}

export interface Pipe {
  x: number;
  topHeight: number;
  bottomY: number;
  width: number;
  passed: boolean;
}

export interface GameState {
  bird: Bird;
  pipes: Pipe[];
  score: number;
  isGameOver: boolean;
  isStarted: boolean;
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  timestamp: number;
  difficulty?: Difficulty;
}

export interface PlayerPresence {
  id: string;
  name: string;
  y: number;
  timestamp: number;
  difficulty: Difficulty;
}
