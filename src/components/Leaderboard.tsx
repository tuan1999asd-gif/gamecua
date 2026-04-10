import React from 'react';
import { LeaderboardEntry } from '../types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Trophy, Medal, Clock } from 'lucide-react';

interface LeaderboardProps {
  entries: LeaderboardEntry[];
}

export const Leaderboard: React.FC<LeaderboardProps> = ({ entries }) => {
  const sortedEntries = [...entries].sort((a, b) => b.score - a.score).slice(0, 15);

  return (
    <Card className="w-full max-w-md bg-zinc-900 border-zinc-800 text-zinc-100 shadow-2xl overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 bg-zinc-900/50 backdrop-blur-sm sticky top-0 z-10">
        <CardTitle className="text-xl font-black flex items-center gap-2 uppercase italic tracking-tighter">
          <Trophy className="text-yellow-500 w-5 h-5" />
          Global Rankings
        </CardTitle>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Real-time</span>
        </div>
      </CardHeader>
      <Separator className="bg-zinc-800" />
      <CardContent className="pt-6">
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-3">
            {sortedEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-zinc-600">
                <Clock className="w-12 h-12 mb-2 opacity-20" />
                <p className="italic text-sm">Waiting for the first legend...</p>
              </div>
            ) : (
              sortedEntries.map((entry, index) => (
                <div
                  key={`${entry.name}-${entry.timestamp}-${index}`}
                  className="group flex items-center justify-between p-4 rounded-xl bg-zinc-800/30 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/50 transition-all duration-200"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 group-hover:border-zinc-700 transition-colors shrink-0">
                      {index === 0 ? (
                        <Medal className="text-yellow-500 w-6 h-6" />
                      ) : index === 1 ? (
                        <Medal className="text-zinc-400 w-6 h-6" />
                      ) : index === 2 ? (
                        <Medal className="text-amber-600 w-6 h-6" />
                      ) : (
                        <span className="text-zinc-500 font-mono text-sm font-bold">
                          {(index + 1).toString().padStart(2, '0')}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-zinc-100 tracking-tight truncate max-w-[120px]">{entry.name}</p>
                        {entry.difficulty && (
                          <Badge 
                            variant="outline" 
                            className={`text-[8px] h-4 px-1 font-black uppercase tracking-tighter ${
                              entry.difficulty === 'super-hard' ? 'border-red-500/50 text-red-500' :
                              entry.difficulty === 'hard' ? 'border-yellow-500/50 text-yellow-500' :
                              'border-green-500/50 text-green-500'
                            }`}
                          >
                            {entry.difficulty === 'super-hard' ? 'SUPER' : entry.difficulty.toUpperCase()}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[10px] uppercase tracking-widest text-zinc-500 font-medium">
                        {new Date(entry.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
                    <span className="text-3xl font-black text-yellow-500 tabular-nums tracking-tighter italic leading-none">
                      {entry.score}
                    </span>
                    <span className="text-[9px] uppercase tracking-tighter text-zinc-600 font-bold">POINTS</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};


