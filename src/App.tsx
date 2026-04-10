/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameCanvas } from './components/GameCanvas';
import { Leaderboard } from './components/Leaderboard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LeaderboardEntry, Difficulty, PlayerPresence } from './types';
import { Bird, Play, RotateCcw, User, LogIn, LogOut, Zap, Users } from 'lucide-react';
import { auth, db, signInWithGoogle } from './lib/firebase';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { collection, addDoc, query, orderBy, limit, onSnapshot, setDoc, doc, deleteDoc, where } from 'firebase/firestore';

const SESSION_ID = Math.random().toString(36).substring(2, 15);

export default function App() {
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [playerName, setPlayerName] = useState(localStorage.getItem('playerName') || '');
  const [currentScore, setCurrentScore] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [otherPlayers, setOtherPlayers] = useState<PlayerPresence[]>([]);
  const [isAuthReady, setIsAuthReady] = useState(false);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      if (user && !playerName) {
        setPlayerName(user.displayName || '');
      }
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Real-time leaderboard listener
  useEffect(() => {
    if (!isAuthReady) return;

    const q = query(
      collection(db, 'leaderboard'),
      orderBy('score', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const entries: LeaderboardEntry[] = [];
      snapshot.forEach((doc) => {
        entries.push(doc.data() as LeaderboardEntry);
      });
      setLeaderboard(entries);
    }, (error) => {
      console.error("Firestore Error:", error);
    });

    return () => unsubscribe();
  }, [isAuthReady]);

  // Presence listener
  useEffect(() => {
    if (!isAuthReady) return;

    // Listen for players who updated in the last 10 seconds
    const q = query(
      collection(db, 'presence'),
      where('timestamp', '>', Date.now() - 10000)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const players: PlayerPresence[] = [];
      snapshot.forEach((doc) => {
        if (doc.id !== SESSION_ID) {
          players.push({ id: doc.id, ...doc.data() } as PlayerPresence);
        }
      });
      setOtherPlayers(players);
    });

    // Cleanup presence on unmount/close
    const cleanup = () => {
      deleteDoc(doc(db, 'presence', SESSION_ID)).catch(() => {});
    };
    window.addEventListener('beforeunload', cleanup);

    return () => {
      unsubscribe();
      window.removeEventListener('beforeunload', cleanup);
      cleanup();
    };
  }, [isAuthReady]);

  const lastUpdateRef = useRef(0);
  const handlePositionUpdate = async (y: number) => {
    const now = Date.now();
    if (now - lastUpdateRef.current < 100) return; // Throttle to 10fps
    lastUpdateRef.current = now;

    try {
      await setDoc(doc(db, 'presence', SESSION_ID), {
        name: playerName || (user?.displayName) || 'Guest',
        y,
        timestamp: now,
        difficulty
      });
    } catch (error) {
      // Ignore presence errors to keep game smooth
    }
  };

  const saveScore = async (score: number) => {
    if (score <= 0) return; // Don't save 0 scores

    if (playerName) {
      localStorage.setItem('playerName', playerName);
    }

    // Save to Firebase
    try {
      console.log("Saving score to global leaderboard...");
      await addDoc(collection(db, 'leaderboard'), {
        name: playerName.trim() || (user?.displayName) || 'Guest',
        score,
        timestamp: Date.now(),
        uid: user?.uid || 'anonymous',
        difficulty
      });
      console.log("Score saved successfully!");
    } catch (error) {
      console.error("Error saving to Firebase:", error);
    }
  };

  const handleGameOver = (score: number) => {
    setCurrentScore(score);
    saveScore(score);
    setGameState('gameover');
  };

  const startGame = () => {
    setGameState('playing');
  };

  const handleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] text-zinc-100 flex flex-col items-center justify-center p-4 font-sans selection:bg-yellow-500/30">
      {/* Top Bar */}
      <div className="fixed top-0 left-0 right-0 p-4 flex justify-between items-center z-50">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Live Server</span>
        </div>
        {user ? (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <img src={user.photoURL || ''} className="w-8 h-8 rounded-full border border-zinc-700" referrerPolicy="no-referrer" />
              <span className="text-sm font-bold text-zinc-300">{user.displayName}</span>
            </div>
            <Button variant="ghost" size="sm" onClick={handleLogout} className="text-zinc-500 hover:text-red-400">
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={handleLogin} className="border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-zinc-100">
            <LogIn className="w-4 h-4 mr-2" />
            Sign In to Save Scores
          </Button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {gameState === 'menu' && (
          <motion.div
            key="menu"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8 items-start mt-12"
          >
            <div className="space-y-8">
              <div className="space-y-2">
                <motion.div 
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                  className="inline-block p-3 bg-yellow-500 rounded-2xl shadow-lg shadow-yellow-500/20"
                >
                  <Bird className="w-12 h-12 text-zinc-900" />
                </motion.div>
                <h1 className="text-6xl font-black tracking-tighter italic uppercase">
                  Flappy <span className="text-yellow-500">AI</span>
                </h1>
                <p className="text-zinc-500 text-lg max-w-md">
                  The ultimate test of reflexes. Fly through the pipes, claim your spot on the global leaderboard.
                </p>
              </div>

              <Card className="bg-zinc-900 border-zinc-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-zinc-100">
                    <User className="w-5 h-5 text-yellow-500" />
                    Game Setup
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Player Name</label>
                    <Input
                      placeholder="Enter your name..."
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      className="bg-zinc-800 border-zinc-700 text-zinc-100 focus:ring-yellow-500"
                    />
                  </div>

                  <div className="space-y-3">
                    <label className="text-xs font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-2">
                      <Zap className="w-3 h-3 text-yellow-500" />
                      Difficulty
                    </label>
                    <Tabs value={difficulty} onValueChange={(v) => setDifficulty(v as Difficulty)} className="w-full">
                      <TabsList className="grid w-full grid-cols-3 bg-zinc-800">
                        <TabsTrigger value="easy" className="data-[state=active]:bg-green-500 data-[state=active]:text-zinc-900 font-bold">EASY</TabsTrigger>
                        <TabsTrigger value="hard" className="data-[state=active]:bg-yellow-500 data-[state=active]:text-zinc-900 font-bold">HARD</TabsTrigger>
                        <TabsTrigger value="super-hard" className="data-[state=active]:bg-red-500 data-[state=active]:text-zinc-900 font-bold">SUPER</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  <Button 
                    onClick={startGame}
                    disabled={!playerName.trim()}
                    className="w-full bg-yellow-500 hover:bg-yellow-400 text-zinc-900 font-bold h-12 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Play className="w-5 h-5 mr-2 fill-current" />
                    {playerName.trim() ? 'START MISSION' : 'ENTER NAME TO PLAY'}
                  </Button>
                </CardContent>
              </Card>
            </div>

            <Leaderboard entries={leaderboard} />
          </motion.div>
        )}

        {gameState === 'playing' && (
          <motion.div
            key="playing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="flex flex-col items-center gap-4"
          >
            <div className="flex items-center gap-2 bg-zinc-900/80 backdrop-blur px-3 py-1 rounded-full border border-zinc-800">
              <Users className="w-3 h-3 text-green-500" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                {otherPlayers.filter(p => p.difficulty === difficulty).length + 1} Players Online
              </span>
            </div>
            <GameCanvas 
              onGameOver={handleGameOver} 
              onPositionUpdate={handlePositionUpdate}
              isPaused={false} 
              difficulty={difficulty} 
              otherPlayers={otherPlayers}
            />
            <Button 
              variant="ghost" 
              onClick={() => setGameState('menu')}
              className="text-zinc-500 hover:text-zinc-100"
            >
              Quit to Menu
            </Button>
          </motion.div>
        )}

        {gameState === 'gameover' && (
          <motion.div
            key="gameover"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-8 mt-12"
          >
            <div className="space-y-2">
              <h2 className="text-8xl font-black text-red-500 tracking-tighter italic uppercase">
                Game Over
              </h2>
              <p className="text-2xl text-zinc-400">
                You scored <span className="text-yellow-500 font-bold">{currentScore}</span> points
              </p>
              {!user && (
                <p className="text-sm text-zinc-500 italic">Sign in to save this score to the global leaderboard!</p>
              )}
            </div>

            <div className="flex flex-col md:flex-row gap-4 justify-center items-center">
              <Button 
                onClick={startGame}
                className="bg-yellow-500 hover:bg-yellow-400 text-zinc-900 font-bold h-14 px-8 text-xl"
              >
                <RotateCcw className="w-6 h-6 mr-2" />
                TRY AGAIN
              </Button>
              <Button 
                variant="outline"
                onClick={() => setGameState('menu')}
                className="border-zinc-700 text-zinc-100 hover:bg-zinc-800 h-14 px-8 text-xl"
              >
                MAIN MENU
              </Button>
            </div>

            <div className="mt-12">
              <Leaderboard entries={leaderboard} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


