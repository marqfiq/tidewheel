import React from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { ratingTitle } from '@tidewheel/engine';
import { useLeaderboard, useSession } from '../backend';
import { Avatar } from '../components/ui';

export const LeaderboardPage: React.FC = () => {
  const rows = useLeaderboard();
  const { uid } = useSession();
  return (
    <div className="mx-auto w-full max-w-[900px] px-5 py-8">
      <div className="flex items-center gap-3">
        <Trophy className="text-lamp" size={28} />
        <h1 className="font-display text-3xl font-black">Leaderboard</h1>
      </div>
      <p className="mt-1 text-sm text-mist">Multiplayer Elo from ranked games. Every pair at the table counts as a head-to-head result by final placement.</p>
      <div className="panel mt-6 overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-6 text-center text-mist">No ranked games have finished yet.</p>
        ) : (
          <table className="w-full text-sm" data-testid="leaderboard">
            <thead className="bg-black/30 text-left text-xs uppercase tracking-wider text-mist">
              <tr>
                <th className="px-4 py-2.5">#</th>
                <th className="px-4 py-2.5">Captain</th>
                <th className="hidden px-4 py-2.5 sm:table-cell">Title</th>
                <th className="px-4 py-2.5 text-right">Games</th>
                <th className="px-4 py-2.5 text-right">Wins</th>
                <th className="px-4 py-2.5 text-right">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((u, i) => (
                <tr key={u.uid} className={u.uid === uid ? 'bg-lamp/10' : ''}>
                  <td className="px-4 py-2.5 font-display font-bold text-mist">{i + 1}</td>
                  <td className="px-4 py-2.5">
                    <Link to={`/u/${u.uid}`} className="flex items-center gap-2 font-semibold hover:underline">
                      <Avatar name={u.displayName} size={26} />
                      {u.displayName}
                    </Link>
                  </td>
                  <td className="hidden px-4 py-2.5 text-mist sm:table-cell">{ratingTitle(u.rating)}</td>
                  <td className="px-4 py-2.5 text-right">{u.ratedGames}</td>
                  <td className="px-4 py-2.5 text-right">{u.wins}</td>
                  <td className="px-4 py-2.5 text-right font-display text-base font-black text-lampglow">{u.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
