import React, { useEffect, useRef, useState } from 'react';
import { Bird, Pipe, GameState, Difficulty, PlayerPresence } from '../types';

interface GameCanvasProps {
  onGameOver: (score: number) => void;
  onPositionUpdate: (y: number) => void;
  isPaused: boolean;
  difficulty: Difficulty;
  otherPlayers: PlayerPresence[];
}

const CANVAS_WIDTH = 400;
const CANVAS_HEIGHT = 600;
const BIRD_SIZE = 34;

const DIFFICULTY_SETTINGS = {
  easy: {
    baseSpeed: 0.5, // Extremely slow, almost static
    gap: 320,       // Massive gap, definitely > 3cm
    gravity: 0.1,   // Very light gravity
    jump: -3.5,     // Gentle jump
    spawnRate: 400  // Very far apart
  },
  hard: {
    baseSpeed: 1.5, 
    gap: 220,       // Approx 3cm
    gravity: 0.22,
    jump: -5.0,
    spawnRate: 200
  },
  'super-hard': {
    baseSpeed: 2.8, 
    gap: 160,       // Approx 2cm
    gravity: 0.35,
    jump: -6.0,
    spawnRate: 120
  }
};

export const GameCanvas: React.FC<GameCanvasProps> = ({ onGameOver, onPositionUpdate, isPaused, difficulty, otherPlayers }) => {
  const settings = DIFFICULTY_SETTINGS[difficulty];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>({
    bird: { x: 50, y: CANVAS_HEIGHT / 2, velocity: 0, width: BIRD_SIZE, height: BIRD_SIZE },
    pipes: [],
    score: 0,
    isGameOver: false,
    isStarted: false,
  });

  const frameCountRef = useRef(0);
  const requestRef = useRef<number>(null);

  const jump = () => {
    setGameState(prev => {
      if (prev.isGameOver) return prev;
      return {
        ...prev,
        bird: { ...prev.bird, velocity: settings.jump },
        isStarted: true
      };
    });
  };

  useEffect(() => {
    let isKeyDown = false;
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent default behavior for Space and Arrow keys to stop page scrolling
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }

      if ((e.code === 'Space' || e.code === 'ArrowUp') && !isKeyDown) {
        isKeyDown = true;
        jump();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        isKeyDown = false;
      }
    };
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [difficulty]); // Re-bind if difficulty changes

  const [highScore, setHighScore] = useState(Number(localStorage.getItem(`highScore_${difficulty}`) || 0));
  const [shake, setShake] = useState(0);

  const update = () => {
    if (isPaused || gameState.isGameOver || !gameState.isStarted) return;

    if (shake > 0) setShake(prev => prev - 1);

    setGameState(prev => {
      // Dynamic speed scaling: +1% for every 10 points
      const speedMultiplier = 1 + Math.floor(prev.score / 10) * 0.01;
      const currentSpeed = settings.baseSpeed * speedMultiplier;

      const newBird = { ...prev.bird };
      newBird.velocity += settings.gravity;
      newBird.y += newBird.velocity;

      // Check ground/ceiling collision
      if (newBird.y + newBird.height > CANVAS_HEIGHT || newBird.y < 0) {
        setShake(10);
        onGameOver(prev.score);
        if (prev.score > highScore) {
          setHighScore(prev.score);
          localStorage.setItem(`highScore_${difficulty}`, prev.score.toString());
        }
        return { ...prev, isGameOver: true };
      }

      // Update pipes
      let newPipes = prev.pipes.map(pipe => ({ ...pipe, x: pipe.x - currentSpeed }));
      
      // Report position to parent for multiplayer
      if (prev.isStarted && !prev.isGameOver) {
        onPositionUpdate(newBird.y);
      }
      
      // Remove off-screen pipes
      newPipes = newPipes.filter(pipe => pipe.x + pipe.width > 0);

      // Spawn new pipes
      frameCountRef.current++;
      if (frameCountRef.current % settings.spawnRate === 0) {
        const topHeight = Math.random() * (CANVAS_HEIGHT - settings.gap - 100) + 50;
        newPipes.push({
          x: CANVAS_WIDTH,
          topHeight,
          bottomY: topHeight + settings.gap,
          width: 50,
          passed: false
        });
      }

      // Collision detection and scoring
      let newScore = prev.score;
      let collision = false;

      for (const pipe of newPipes) {
        if (
          newBird.x < pipe.x + pipe.width &&
          newBird.x + newBird.width > pipe.x &&
          (newBird.y < pipe.topHeight || newBird.y + newBird.height > pipe.bottomY)
        ) {
          collision = true;
          break;
        }

        if (!pipe.passed && newBird.x > pipe.x + pipe.width) {
          pipe.passed = true;
          newScore++;
        }
      }

      if (collision) {
        setShake(10);
        onGameOver(prev.score);
        if (newScore > highScore) {
          setHighScore(newScore);
          localStorage.setItem(`highScore_${difficulty}`, newScore.toString());
        }
        return { ...prev, isGameOver: true };
      }

      return {
        ...prev,
        bird: newBird,
        pipes: newPipes,
        score: newScore
      };
    });
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.save();
    if (shake > 0) {
      ctx.translate(Math.random() * shake - shake / 2, Math.random() * shake - shake / 2);
    }
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw background (sky)
    ctx.fillStyle = '#70c5ce';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw pipes
    gameState.pipes.forEach(pipe => {
      // Top pipe
      ctx.fillStyle = '#2ecc71';
      ctx.fillRect(pipe.x, 0, pipe.width, pipe.topHeight);
      // Pipe cap
      ctx.fillStyle = '#27ae60';
      ctx.fillRect(pipe.x - 2, pipe.topHeight - 20, pipe.width + 4, 20);

      // Bottom pipe
      ctx.fillStyle = '#2ecc71';
      ctx.fillRect(pipe.x, pipe.bottomY, pipe.width, CANVAS_HEIGHT - pipe.bottomY);
      // Pipe cap
      ctx.fillStyle = '#27ae60';
      ctx.fillRect(pipe.x - 2, pipe.bottomY, pipe.width + 4, 20);
    });

    // Draw other players (ghosts)
    otherPlayers.forEach(player => {
      if (player.difficulty !== difficulty) return; // Only show players on same difficulty
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.translate(50 + BIRD_SIZE / 2, player.y + BIRD_SIZE / 2);
      
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-BIRD_SIZE / 2, -BIRD_SIZE / 2, BIRD_SIZE, BIRD_SIZE, 8);
      ctx.fill();
      
      // Name tag
      ctx.fillStyle = 'white';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(player.name, 0, -BIRD_SIZE / 2 - 5);
      
      ctx.restore();
    });

    // Draw bird
    ctx.save();
    ctx.translate(gameState.bird.x + gameState.bird.width / 2, gameState.bird.y + gameState.bird.height / 2);
    const rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (gameState.bird.velocity * 0.1)));
    ctx.rotate(rotation);
    
    // Bird body
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.roundRect(-gameState.bird.width / 2, -gameState.bird.height / 2, gameState.bird.width, gameState.bird.height, 8);
    ctx.fill();
    
    // Eye
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(8, -6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'black';
    ctx.beginPath();
    ctx.arc(10, -6, 2, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = '#e67e22';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(22, 4);
    ctx.lineTo(12, 8);
    ctx.fill();

    ctx.restore();

    // Draw score
    ctx.fillStyle = 'white';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 4;
    ctx.fillText(gameState.score.toString(), CANVAS_WIDTH / 2, 80);
    
    // Draw high score
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`BEST: ${highScore}`, CANVAS_WIDTH / 2, 110);
    ctx.shadowBlur = 0;

    if (!gameState.isStarted && !gameState.isGameOver) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = 'white';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('PRESS SPACE TO JUMP', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
    }
    ctx.restore();
  };


  const loop = () => {
    update();
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d', { alpha: false });
      if (ctx) draw(ctx);
    }
    requestRef.current = requestAnimationFrame(loop);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(loop);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState, isPaused, difficulty]); // Added gameState back to dependencies to ensure loop sees fresh state

  return (
    <div className="relative flex justify-center items-center bg-zinc-900 p-4 rounded-xl shadow-2xl border-4 border-zinc-800" onClick={jump}>
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="rounded-lg cursor-pointer"
      />
    </div>
  );
};
