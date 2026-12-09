import React, { useMemo, useState } from 'react';
import { Anchor, Castle, Coins, Handshake, Hourglass, Lamp, Leaf, Minus, Plus, RotateCcw, RotateCw, ScrollText, ShoppingBag, Sparkles, Truck } from 'lucide-react';
import {
  GOOD_INFO,
  GOODS,
  MARKET_MAX,
  MARKET_MIN,
  RINGS,
  ROMAN_HOURS,
  foundCost,
  gainsText,
  hasGoods,
  lampRange,
  maxPulls,
  previewLight,
  pullCost,
  sellBonus,
  towerCost,
  tradeLimit,
  type Command,
  type GameState,
  type Good,
  type Goods,
  type PublicGameView,
  type RingIndex,
} from '@tidewheel/engine';
import { CoinIcon, GoodIcon, PLAYER_HEX } from '../art';
import { CostRow, GoodsCount } from '../Cards';
import { Modal } from '../ui';

export type BoardMode = null | 'found' | 'tower';
export type SideTab = 'orders' | 'charters' | 'market' | 'log' | 'chat';

interface Props {
  game: PublicGameView;
  me: string;
  send: (cmd: Command) => Promise<boolean>;
  busy: boolean;
  mode: BoardMode;
  setMode: (m: BoardMode) => void;
  setPreviewHour: (h: number | null) => void;
  setTab: (t: SideTab) => void;
}

export const ActionPanel: React.FC<Props> = ({ game, me, send, busy, mode, setMode, setPreviewHour, setTab }) => {
  const g = game as unknown as GameState;
  const p = game.players[me];
  const [pullOpen, setPullOpen] = useState(false);
  const [forageOpen, setForageOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);

  if (game.phase === 'lamp') {
    const { min, max } = lampRange(g, me);
    const steps = Array.from({ length: max - min + 1 }, (_, i) => min + i);
    return (
      <div className="space-y-3" data-testid="lamp-panel">
        <div className="flex items-center gap-2">
          <Lamp className="text-lamp" size={20} />
          <h3 className="font-display text-lg font-bold">Swing the Lamp</h3>
        </div>
        <p className="text-sm text-mist">Choose how far the twin beams travel. Every harbor on the lit spokes produces — for everyone. Hover to preview.</p>
        <div className="grid gap-2">
          {steps.map((s) => {
            const hour = (game.beam + s) % 12;
            const gains = previewLight(g, hour);
            const mine = gains[me];
            const mineHasGoods = mine && GOODS.some((x) => (mine[x] ?? 0) > 0);
            return (
              <button
                key={s}
                className="btn btn-ghost w-full min-w-0 !justify-start !whitespace-normal !py-2.5 text-left hover:!border-lamp/60"
                disabled={busy}
                onMouseEnter={() => setPreviewHour(hour)}
                onMouseLeave={() => setPreviewHour(null)}
                onFocus={() => setPreviewHour(hour)}
                onBlur={() => setPreviewHour(null)}
                onClick={() => {
                  setPreviewHour(null);
                  send({ type: 'swing', steps: s });
                }}
                data-testid={`swing-${s}`}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lamp/15 font-display text-lg font-black text-lamp">{s}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {ROMAN_HOURS[hour]} & {ROMAN_HOURS[(hour + 6) % 12]}
                  </span>
                  <span className="block text-xs leading-snug text-mist">
                    You: {mineHasGoods ? gainsText(mine) : `wage (coins)${mine?.coins ? ` +${gainsText(mine)}` : ''}`}
                    {Object.entries(gains)
                      .filter(([u]) => u !== me)
                      .map(([u, gg]) => ` · ${game.players[u].name}: ${gainsText(gg)}`)
                      .join('')}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Actions phase
  const fCostOuter = foundCost(g, me, 0);
  const canTower = p.towersLeft > 0 && hasGoods(p, towerCost(g, me)) && game.islands.some((i) => i.harbors.some((h) => h.owner === me && !h.tower));
  const anyFound = p.harborsLeft > 0 && ([0, 1, 2] as RingIndex[]).some((r) => hasGoods(p, foundCost(g, me, r)));
  const noActions = game.actionsLeft <= 0;
  const pc = pullCost(g, me);
  const canPull = !noActions && game.pulledThisTurn < maxPulls(g, me) && p.coins >= pc;

  const btn = (label: string, icon: React.ReactNode, onClick: () => void, enabled: boolean, sub?: React.ReactNode, active?: boolean, testId?: string) => (
    <button
      className={`btn btn-ghost !h-auto !flex-col !items-start !gap-0.5 !px-3 !py-2 text-left ${active ? '!border-lamp !bg-lamp/15' : ''}`}
      disabled={!enabled || busy}
      onClick={onClick}
      data-testid={testId}
    >
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        {icon}
        {label}
      </span>
      {sub && <span className="text-[0.7rem] font-normal text-mist">{sub}</span>}
    </button>
  );

  return (
    <div className="space-y-3" data-testid="action-panel">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold">Your actions</h3>
        <span className="flex items-center gap-1" aria-label={`${game.actionsLeft} actions left`}>
          {[0, 1].map((i) => (
            <span key={i} className={`h-3 w-3 rounded-full ${i < game.actionsLeft ? 'bg-lamp shadow-[0_0_8px_#f4b942]' : 'bg-white/15'}`} />
          ))}
        </span>
      </div>

      {mode && (
        <div className="float-in flex items-center justify-between rounded-lg bg-lamp/15 px-3 py-2 text-sm text-lampglow">
          <span>{mode === 'found' ? 'Click a glowing island to found a harbor.' : 'Click one of your glowing harbors to raise a tower.'}</span>
          <button className="text-xs underline" onClick={() => setMode(null)}>
            cancel
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        {btn('Found harbor', <Anchor size={15} />, () => setMode(mode === 'found' ? null : 'found'), !noActions && anyFound, <>Outer <CostRow cost={fCostOuter} size={13} /></>, mode === 'found', 'act-found')}
        {btn('Raise tower', <Castle size={15} />, () => setMode(mode === 'tower' ? null : 'tower'), !noActions && canTower, <CostRow cost={towerCost(g, me)} size={13} />, mode === 'tower', 'act-tower')}
        {btn('Deliver order', <Truck size={15} />, () => setTab('orders'), !noActions, 'pick from Orders', false, 'act-deliver')}
        {btn('Commission', <ScrollText size={15} />, () => setTab('charters'), !noActions, 'pick from Charters', false, 'act-commission')}
        {btn('Trade', <ShoppingBag size={15} />, () => setTab('market'), !noActions, `up to ${tradeLimit(g, me)} deals`, false, 'act-trade')}
        {btn('Pull current', <RotateCw size={15} />, () => setPullOpen(true), canPull, `${pc} coins · turn a ring now`, false, 'act-pull')}
        {btn('Forage', <Leaf size={15} />, () => setForageOpen(true), !noActions, '2 coins or 1 common', false, 'act-forage')}
        {btn('Offer trade', <Handshake size={15} />, () => setOfferOpen(true), !game.offerUsedThisTurn && !game.offer, 'free · to all players', false, 'act-offer')}
      </div>

      <button className={`btn w-full !py-2.5 ${noActions ? 'btn-lamp' : 'btn-ghost'}`} disabled={busy} onClick={() => send({ type: 'endTurn' })} data-testid="end-turn">
        <Hourglass size={16} /> {noActions ? 'End turn' : `End turn early (${game.actionsLeft} left)`}
      </button>

      <Modal open={pullOpen} onClose={() => setPullOpen(false)} title="Pull the current">
        <p className="mb-3 text-sm text-mist">
          Pay <b className="text-amber-200">{pc} coins</b> to turn one ring one hour right now. Line up a delivery — or break a rival’s.
        </p>
        <div className="space-y-2">
          {([0, 1, 2] as RingIndex[]).map((r) => (
            <div key={r} className="flex items-center justify-between rounded-lg bg-black/25 p-2.5">
              <span className="text-sm font-semibold">
                {RINGS[r].name} <span className="text-mist">({RINGS[r].short})</span>
              </span>
              <span className="flex gap-1.5">
                <button className="btn btn-ghost !px-2.5 !py-1.5" disabled={busy} aria-label={`Turn ${RINGS[r].short} counter-clockwise`} onClick={async () => (await send({ type: 'pull', ring: r, dir: -1 })) && setPullOpen(false)}>
                  <RotateCcw size={15} />
                </button>
                <button className="btn btn-ghost !px-2.5 !py-1.5" disabled={busy} aria-label={`Turn ${RINGS[r].short} clockwise`} onClick={async () => (await send({ type: 'pull', ring: r, dir: 1 })) && setPullOpen(false)}>
                  <RotateCw size={15} />
                </button>
              </span>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={forageOpen} onClose={() => setForageOpen(false)} title="Forage">
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-ghost !py-3" disabled={busy} onClick={async () => (await send({ type: 'forage', take: 'coins' })) && setForageOpen(false)} data-testid="forage-coins">
            <Coins size={16} /> 2 coins
          </button>
          {(['kelp', 'timber', 'salt'] as const).map((good) => (
            <button key={good} className="btn btn-ghost !py-3" disabled={busy} onClick={async () => (await send({ type: 'forage', take: good })) && setForageOpen(false)}>
              <GoodIcon good={good} /> 1 {GOOD_INFO[good].name}
            </button>
          ))}
        </div>
      </Modal>

      <OfferModal open={offerOpen} onClose={() => setOfferOpen(false)} game={game} me={me} send={send} busy={busy} />
    </div>
  );
};

function Stepper({ value, onChange, max }: { value: number; onChange: (n: number) => void; max: number }): React.ReactElement {
  return (
    <span className="inline-flex items-center gap-1">
      <button className="rounded-md bg-white/10 p-1 disabled:opacity-30" disabled={value <= 0} onClick={() => onChange(value - 1)} aria-label="less">
        <Minus size={12} />
      </button>
      <span className="w-5 text-center text-sm font-bold">{value}</span>
      <button className="rounded-md bg-white/10 p-1 disabled:opacity-30" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="more">
        <Plus size={12} />
      </button>
    </span>
  );
}

const OfferModal: React.FC<{ open: boolean; onClose: () => void; game: PublicGameView; me: string; send: Props['send']; busy: boolean }> = ({ open, onClose, game, me, send, busy }) => {
  const [give, setGive] = useState<Goods>({});
  const [want, setWant] = useState<Goods>({});
  const p = game.players[me];
  const n = (x: Goods) => GOODS.reduce((a, gg) => a + (x[gg] ?? 0), 0);
  return (
    <Modal open={open} onClose={onClose} title="Offer a trade to the table">
      <p className="mb-3 text-sm text-mist">The first house to accept completes it. The offer lasts until your turn ends.</p>
      <div className="grid grid-cols-2 gap-4">
        {(
          [
            ['You give', give, setGive, true],
            ['You want', want, setWant, false],
          ] as const
        ).map(([label, val, set, limited]) => (
          <div key={label}>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-mist">{label}</div>
            <div className="space-y-1.5">
              {GOODS.map((gg) => (
                <div key={gg} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-sm">
                    <GoodIcon good={gg} size={18} /> {GOOD_INFO[gg].name}
                  </span>
                  <Stepper value={val[gg] ?? 0} max={limited ? p.goods[gg] : 6} onChange={(v) => set({ ...val, [gg]: v })} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button
        className="btn btn-lamp mt-4 w-full"
        disabled={busy || n(give) < 1 || n(want) < 1}
        onClick={async () => {
          if (await send({ type: 'offer', give, want })) {
            setGive({});
            setWant({});
            onClose();
          }
        }}
      >
        Post offer
      </button>
    </Modal>
  );
};

/** Market tab: queue up buys and sells, then confirm as one Trade action. */
export const MarketPanel: React.FC<{ game: PublicGameView; me: string | null; send: Props['send']; busy: boolean; canAct: boolean }> = ({ game, me, send, busy, canAct }) => {
  const g = game as unknown as GameState;
  const [ops, setOps] = useState<{ op: 'buy' | 'sell'; good: Good }[]>([]);
  const limit = me ? tradeLimit(g, me) : 3;
  const bonus = me ? sellBonus(g, me) : 0;
  const sim = useMemo(() => {
    const market = { ...game.market };
    const goods = me ? { ...game.players[me].goods } : null;
    let coins = me ? game.players[me].coins : 0;
    let ok = true;
    for (const o of ops) {
      const price = market[o.good];
      if (o.op === 'sell') {
        if (!goods || goods[o.good] < 1) ok = false;
        else {
          goods[o.good] -= 1;
          coins += price + bonus;
          market[o.good] = Math.max(MARKET_MIN, price - 1);
        }
      } else {
        if (coins < price + 1) ok = false;
        else {
          coins -= price + 1;
          if (goods) goods[o.good] += 1;
          market[o.good] = Math.min(MARKET_MAX, price + 1);
        }
      }
    }
    return { market, goods, coins, ok };
  }, [ops, game, me, bonus]);

  return (
    <div className="space-y-3" data-testid="market-panel">
      <p className="text-xs text-mist">
        Sell for the price (it then drops 1); buy for price + 1 (it then rises 1). Prices drift back each round.{bonus ? ` You earn +${bonus} per sale.` : ''}
      </p>
      <div className="space-y-1.5">
        {GOODS.map((gg) => {
          const price = sim.market[gg];
          return (
            <div key={gg} className="flex items-center gap-2 rounded-lg bg-black/25 px-2.5 py-2">
              <GoodIcon good={gg} size={22} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{GOOD_INFO[gg].name}</div>
                <div className="flex gap-0.5" aria-label={`price ${price}`}>
                  {Array.from({ length: MARKET_MAX }).map((_, i) => (
                    <span key={i} className={`h-1.5 w-3 rounded-sm ${i < price ? 'bg-amber-300' : 'bg-white/10'} ${i + 1 === GOOD_INFO[gg].base ? 'ring-1 ring-sky-300/70' : ''}`} />
                  ))}
                </div>
              </div>
              {sim.goods && <span className="w-8 text-right text-xs text-mist">×{sim.goods[gg]}</span>}
              {canAct && (
                <>
                  <button className="btn btn-ghost !px-2 !py-1 text-xs" disabled={ops.length >= limit || !sim.goods || sim.goods[gg] < 1} onClick={() => setOps([...ops, { op: 'sell', good: gg }])}>
                    Sell {price + bonus}
                  </button>
                  <button className="btn btn-ghost !px-2 !py-1 text-xs" disabled={ops.length >= limit || sim.coins < price + 1} onClick={() => setOps([...ops, { op: 'buy', good: gg }])}>
                    Buy {price + 1}
                  </button>
                </>
              )}
              {!canAct && (
                <span className="inline-flex items-center gap-0.5 text-sm font-semibold text-amber-200">
                  <CoinIcon size={14} />
                  {price}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {canAct && (
        <div className="rounded-lg bg-black/25 p-2.5">
          <div className="flex items-center justify-between text-sm">
            <span>
              Deals {ops.length}/{limit}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-200">
              <CoinIcon size={14} /> {sim.coins}
            </span>
          </div>
          {ops.length > 0 && <div className="mt-1 text-xs text-mist">{ops.map((o) => `${o.op} ${GOOD_INFO[o.good].name}`).join(' · ')}</div>}
          <div className="mt-2 flex gap-2">
            <button className="btn btn-ghost flex-1 !py-1.5" onClick={() => setOps([])} disabled={!ops.length}>
              Clear
            </button>
            <button
              className="btn btn-lamp flex-1 !py-1.5"
              disabled={busy || !ops.length || !sim.ok}
              onClick={async () => {
                if (await send({ type: 'trade', ops })) setOps([]);
              }}
              data-testid="confirm-trade"
            >
              Confirm trade
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const OfferBanner: React.FC<{ game: PublicGameView; me: string | null; send: Props['send']; busy: boolean }> = ({ game, me, send, busy }) => {
  const offer = game.offer;
  if (!offer) return null;
  const from = game.players[offer.from];
  const mine = offer.from === me;
  const canAccept = me && !mine && game.players[me] && hasGoods(game.players[me], offer.want);
  return (
    <div className="float-in flex flex-wrap items-center gap-2 rounded-xl border border-lamp/40 bg-lamp/10 px-3 py-2 text-sm" data-testid="offer-banner">
      <Handshake size={16} className="text-lamp" />
      <span className="font-semibold" style={{ color: PLAYER_HEX[from.color] }}>
        {from.name}
      </span>
      offers <GoodsCount goods={offer.give} size={16} /> for <GoodsCount goods={offer.want} size={16} />
      <span className="ml-auto flex gap-2">
        {mine ? (
          <button className="btn btn-ghost !py-1 text-xs" disabled={busy} onClick={() => send({ type: 'cancelOffer' })}>
            Withdraw
          </button>
        ) : me && game.players[me] ? (
          <button className="btn btn-lamp !py-1 text-xs" disabled={busy || !canAccept} onClick={() => send({ type: 'acceptOffer' })} title={canAccept ? '' : 'You do not have the goods asked for'} data-testid="accept-offer">
            <Sparkles size={13} /> Accept
          </button>
        ) : null}
      </span>
    </div>
  );
};
