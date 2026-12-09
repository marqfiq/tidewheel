import React, { useState } from 'react';
import { Bot, ChevronDown, Flag } from 'lucide-react';
import { GOODS, countBuildings, visibleScore, type GameState, type PublicGameView } from '@tidewheel/engine';
import { CoinIcon, GoodIcon, PLAYER_HEX, VpIcon } from '../art';
import { CharterCardView } from '../Cards';
import { Avatar } from '../ui';
import type { Presence } from '../../backend';

export const PlayersPanel: React.FC<{ game: PublicGameView; me: string | null; presence: Record<string, Presence> }> = ({ game, me, presence }) => {
  const [open, setOpen] = useState<string | null>(null);
  const g = game as unknown as GameState;
  const waiting = new Set(
    game.phase === 'patrons'
      ? game.order.filter((u) => !game.patronChosen[u])
      : game.phase === 'placement'
        ? game.placementQueue.slice(0, 1)
        : game.activeUid
          ? [game.activeUid]
          : []
  );
  return (
    <div className="space-y-2" data-testid="players-panel">
      {game.order.map((uid) => {
        const p = game.players[uid];
        const { harbors, towers } = countBuildings(g, uid);
        const active = waiting.has(uid);
        const expanded = open === uid;
        return (
          <div
            key={uid}
            className={`rounded-xl border bg-black/25 p-2.5 transition ${active ? 'your-turn border-lamp/60' : 'border-white/5'}`}
            style={{ borderLeft: `4px solid ${PLAYER_HEX[p.color]}` }}
            data-player={uid}
          >
            <button className="flex w-full items-center gap-2 text-left" onClick={() => setOpen(expanded ? null : uid)}>
              <Avatar name={p.name} color={p.color} size={30} online={p.isBot ? undefined : presence[uid]?.online} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 truncate text-sm font-semibold">
                  {p.name}
                  {uid === me && <span className="text-[0.65rem] font-medium text-mist">(you)</span>}
                  {p.isBot && <Bot size={12} className="text-mist" />}
                  {p.resigned && <Flag size={12} className="text-ember" />}
                </div>
                <div className="text-[0.68rem] text-mist">
                  {active ? <span className="font-semibold text-lamp">{game.phase === 'patrons' ? 'choosing a patron…' : 'to play'}</span> : `${harbors + towers} harbors · ${towers} towers`}
                </div>
              </div>
              <div className="flex flex-col items-end">
                <span className="inline-flex items-center gap-0.5 font-display text-lg font-black text-lampglow" title="Visible victory points (patron & end bonuses hidden)">
                  <VpIcon size={15} />
                  {game.finalScores?.find((r) => r.uid === uid)?.total ?? visibleScore(g, uid)}
                </span>
                <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-200">
                  <CoinIcon size={13} />
                  {p.coins}
                </span>
              </div>
              <ChevronDown size={14} className={`text-mist transition ${expanded ? 'rotate-180' : ''}`} />
            </button>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-1">
              {GOODS.map((good) => (
                <span key={good} className={`inline-flex items-center gap-0.5 text-xs font-semibold ${p.goods[good] ? '' : 'opacity-30'}`}>
                  <GoodIcon good={good} size={16} />
                  {p.goods[good]}
                </span>
              ))}
              <span className="ml-auto text-[0.68rem] text-mist">{p.charters.length} charters</span>
            </div>
            {expanded && (
              <div className="float-in mt-2 space-y-1.5">
                <div className="text-[0.68rem] text-mist">
                  Supply: {p.harborsLeft} harbors, {p.towersLeft} towers · Delivered {p.stats.ordersDelivered} orders · Pulled {p.stats.pulls}×
                </div>
                {p.charters.length === 0 && <div className="text-xs text-mist">No charters yet.</div>}
                {p.charters.map((c) => (
                  <CharterCardView key={c} id={c} compact />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
