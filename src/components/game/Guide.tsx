// In-game guidance: what to do next, where your points come from, and a quick reference for
// every rule and term, so a new player never has to leave the table to understand it.
import React, { useState } from 'react';
import { BookOpen, Check } from 'lucide-react';
import { countBuildings, isLastLightRound, visibleScore, type PublicGameView } from '@tidewheel/engine';
import { ACTIONS, GLOSSARY, LAST_LIGHT, LOOP, PITCH, RingSummary, SCORING } from '../../content/help';
import { PLAYER_HEX, VpIcon } from '../art';
import { Modal } from '../ui';
import type { BoardMode } from './ActionPanel';

interface GuideProps {
  game: PublicGameView;
  me: string | null;
  myTurn: boolean;
  myPlacement: boolean;
  hasPatron: boolean;
  mode: BoardMode;
  onHelp: () => void;
}

/** The one sentence that tells the player what happens now and what to do about it. */
function nextStep({ game, me, myTurn, myPlacement, hasPatron, mode }: Omit<GuideProps, 'onHelp'>): string {
  const active = game.activeUid ? game.players[game.activeUid]?.name : '';
  if (game.phase === 'finished') return 'The game is over. The final scores are on the right.';
  if (game.phase === 'patrons') {
    if (!me) return 'The houses are choosing their secret goals.';
    return hasPatron ? 'Waiting for the other houses to choose their secret goal.' : 'Choose a Patron on the right. It’s your secret goal: it pays bonus points at the end, and only you can see it.';
  }
  if (game.phase === 'placement') {
    const placer = game.players[game.placementQueue[0]]?.name;
    if (!myPlacement) return `${placer} is placing a free starting harbor.`;
    const placed = game.islands.some((i) => i.harbors.some((h) => h.owner === me));
    return placed
      ? 'Place your second free harbor: click a glowing island on the outer or middle ring. It gives you one of its goods right away.'
      : 'Place your first free harbor: click a glowing island on the outer ring. A harbor gives you its island’s good whenever the light hits it.';
  }
  if (!myTurn) return `It’s ${active}’s turn. When they swing the light, any of your harbors it hits still produce for you.`;
  if (game.phase === 'lamp') return 'Swing the light: choose how many hours to move it, on the right. Hover an option to see which islands light up and what everyone gets.';
  if (mode === 'found') return 'Click a glowing island to build a harbor there, or cancel.';
  if (mode === 'tower') return 'Click one of your glowing harbors to upgrade it to a tower, or cancel.';
  if (game.actionsLeft === 2) return 'Take an action on the right. Orders marked Ready can be delivered for points right now.';
  if (game.actionsLeft === 1) return 'One action left. When you’re done, end your turn.';
  return 'You’re out of actions. Click End turn; the next house takes the helm.';
}

export const TurnGuide: React.FC<GuideProps> = (props) => {
  const { game, myTurn, onHelp } = props;
  const turnPhase = game.phase === 'lamp' || game.phase === 'actions';
  const active = game.activeUid ? game.players[game.activeUid] : null;
  // 0 = swing, 1 = first action, 2 = second action, 3 = end turn
  const stage = game.phase === 'lamp' ? 0 : game.phase === 'actions' ? Math.min(3, 3 - game.actionsLeft) : -1;
  const labels = ['Swing the light', 'Action 1', 'Action 2', 'End turn'];
  return (
    <div className="panel mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5" data-tour="guide" data-testid="turn-guide">
      {turnPhase && active && (
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold" style={{ color: PLAYER_HEX[active.color] }}>
            {myTurn ? 'Your turn' : `${active.name}’s turn`}
          </span>
          <ol className="flex items-center gap-1" aria-label="Turn steps">
            {labels.map((l, i) => (
              <li
                key={l}
                className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ${i === stage ? 'bg-lamp text-[#2a1a04]' : i < stage ? 'bg-lamp/20 text-lampglow' : 'bg-white/5 text-mist'}`}
                aria-current={i === stage ? 'step' : undefined}
              >
                {i < stage && <Check size={11} />}
                {l}
              </li>
            ))}
          </ol>
        </div>
      )}
      {turnPhase && isLastLightRound(game) && (
        <span
          className="rounded-full border border-lamp/50 px-2 py-0.5 text-[0.7rem] font-semibold text-lampglow"
          title={LAST_LIGHT}
          data-testid="last-light"
        >
          Last Light: leader plays first
        </span>
      )}
      <p className="min-w-[220px] flex-1 text-sm">
        <span className="font-semibold text-lamp">Next: </span>
        {nextStep(props)}
      </p>
      <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={onHelp} data-tour="help" data-testid="open-help">
        <BookOpen size={14} /> How to play
      </button>
    </div>
  );
};

/** Your points so far, by source, plus what is still to come at the end. */
export const ScoreCard: React.FC<{ game: PublicGameView; me: string }> = ({ game, me }) => {
  const p = game.players[me];
  const { harbors, towers } = countBuildings(game, me);
  const total = visibleScore(game, me);
  const orders = p.stats.orderVp;
  const reckonings = p.stats.reckoningVp;
  const other = total - harbors - towers * 3 - orders - reckonings;
  const rows: [string, number, string][] = [
    ['Orders delivered', orders, 'Ship goods to ports'],
    ['Reckonings', reckonings, 'Ring majorities, each Watch'],
    ['Harbors', harbors, '1 each'],
    ['Towers', towers * 3, '3 each'],
    ['Charters and bonuses', other, 'Cards and port bonuses'],
  ];
  return (
    <div className="panel p-3" data-tour="score" data-testid="score-card">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-base font-bold">Your points</h3>
        <span className="inline-flex items-center gap-1 font-display text-xl font-black text-lampglow">
          <VpIcon size={18} />
          {total}
        </span>
      </div>
      <dl className="mt-2 space-y-1 text-xs">
        {rows.map(([label, v, hint]) => (
          <div key={label} className="flex items-baseline gap-2">
            <dt className="text-foam/90">{label}</dt>
            <span className="flex-1 truncate text-[0.68rem] text-mist">{hint}</span>
            <dd className="font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 border-t border-white/10 pt-2 text-[0.68rem] leading-snug text-mist">At the end you also score your secret goal, end-game charter bonuses and 1 point per 4 coins.</p>
    </div>
  );
};

/** Everything a player needs mid-game, on one sheet. */
export const QuickReference: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [section, setSection] = useState<'idea' | 'turn' | 'actions' | 'words'>('idea');
  const tabs: [typeof section, string][] = [
    ['idea', 'The idea'],
    ['turn', 'A turn'],
    ['actions', 'Actions'],
    ['words', 'Words'],
  ];
  return (
    <Modal open={open} onClose={onClose} title="How to play" wide>
      <div data-testid="quick-reference">
        <div className="mb-4 grid grid-cols-4 gap-1 rounded-xl bg-black/30 p-1 text-xs font-semibold">
          {tabs.map(([k, l]) => (
            <button key={k} onClick={() => setSection(k)} className={`rounded-lg py-1.5 ${section === k ? 'bg-white/15 text-foam' : 'text-mist hover:text-foam'}`}>
              {l}
            </button>
          ))}
        </div>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1 text-sm leading-relaxed text-foam/90">
          {section === 'idea' && (
            <>
              <p>
                <b>The goal of the game is to win:</b> have the most points when the last round ends.
              </p>
              <p className="text-mist">{PITCH}</p>
              <ol className="grid gap-2 sm:grid-cols-2">
                {LOOP.map((s, i) => (
                  <li key={s.title} className="rounded-xl bg-black/25 p-3">
                    <div className="font-semibold">
                      {i + 1}. {s.title}
                    </div>
                    <div className="text-xs text-mist">{s.text}</div>
                  </li>
                ))}
              </ol>
              <h4 className="pt-1 font-display text-base font-bold">The board is a clock</h4>
              <p>
                The Lamp sits fixed in the middle, like the centre of a clock. Its beams point at two opposite hours, and the three rings of islands turn underneath them. The six ports are fixed on the rim, like numbers on the clock face.
              </p>
              <RingSummary />
              <h4 className="pt-1 font-display text-base font-bold">How you score</h4>
              <ul className="space-y-1">
                {SCORING.map((s) => (
                  <li key={s.source}>
                    <b>{s.source}:</b> {s.text}
                  </li>
                ))}
              </ul>
            </>
          )}
          {section === 'turn' && (
            <>
              <p>
                <b>1. Swing the light.</b> Move the beams 1, 2 or 3 hours clockwise (some cards change this range). Every harbor on a lit island produces a good for its owner (a tower makes two), whoever’s turn it is. If none of yours are lit, you take 1 coin instead.
              </p>
              <p>
                <b>2. Take two actions</b>, in any order. You can repeat one, except Pull the current. Making a trade offer to other players is free.
              </p>
              <p>
                <b>3. End your turn.</b> You can keep at most 10 goods.
              </p>
              <h4 className="pt-1 font-display text-base font-bold">After everyone has played</h4>
              <p>The round ends. Each ring turns as this round’s Current card shows, and next round’s Current is revealed. That card is always visible a round ahead, so you can plan for where the islands will be.</p>
              <p>The game has three Watches of three rounds (two in a quick game). After each Watch comes a Reckoning: on each ring, the houses with the most harbors score points. Towers count double, and the inner ring pays the most.</p>
              <p>
                The first player moves one seat to the left each round. The exception is <b>Last Light</b>, the last round of each Watch: houses play in order of points, leader first, so whoever is behind gets the last move before the Reckoning.
              </p>
            </>
          )}
          {section === 'actions' && (
            <ul className="space-y-3">
              {Object.values(ACTIONS).map((a) => (
                <li key={a.name}>
                  <div className="font-semibold">{a.name}</div>
                  <div className="text-foam/90">{a.plain}</div>
                  <div className="mt-0.5 text-xs text-mist">{a.detail}</div>
                </li>
              ))}
            </ul>
          )}
          {section === 'words' && (
            <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[150px_1fr]">
              {GLOSSARY.map((g) => (
                <React.Fragment key={g.term}>
                  <dt className="font-semibold">{g.term}</dt>
                  <dd className="text-foam/85">{g.text}</dd>
                </React.Fragment>
              ))}
            </dl>
          )}
        </div>
      </div>
    </Modal>
  );
};
