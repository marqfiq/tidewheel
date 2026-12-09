import React from 'react';
import { Anchor, Compass, Key, Lamp, Scroll, Shell, Sparkles, Waves } from 'lucide-react';
import {
  CHARTER_BY_ID,
  CURRENT_BY_ID,
  GOODS,
  ORDER_BY_ID,
  PATRON_BY_ID,
  PORT_BY_ID,
  type CharterCard,
  type Goods,
} from '@tidewheel/engine';
import { CoinIcon, GoodIcon, VpIcon } from './art';

const EMBLEMS = { anchor: Anchor, lantern: Lamp, compass: Compass, shell: Shell, wave: Waves, key: Key, scroll: Scroll, star: Sparkles };
const ERA_STYLE: Record<number, string> = {
  1: 'from-[#173a5c] to-[#0f2440] border-sky-400/25',
  2: 'from-[#3a2a5c] to-[#1f1640] border-violet-400/30',
  3: 'from-[#5c3a17] to-[#2e1c0a] border-amber-400/35',
};

export function CostRow({ cost, coins = 0, size = 18 }: { cost: Goods; coins?: number; size?: number }): React.ReactElement {
  const items = GOODS.flatMap((g) => Array.from({ length: cost[g] ?? 0 }, (_, i) => <GoodIcon key={`${g}${i}`} good={g} size={size} />));
  return (
    <span className="inline-flex flex-wrap items-center gap-0.5">
      {items}
      {coins > 0 && (
        <span className="ml-1 inline-flex items-center gap-0.5 text-xs font-bold text-amber-200">
          <CoinIcon size={size - 2} />
          {coins}
        </span>
      )}
      {items.length === 0 && coins === 0 && <span className="text-xs text-mist">free</span>}
    </span>
  );
}

export function GoodsCount({ goods, size = 18 }: { goods: Goods; size?: number }): React.ReactElement {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {GOODS.filter((g) => (goods[g] ?? 0) > 0).map((g) => (
        <span key={g} className="inline-flex items-center gap-0.5 text-sm font-semibold">
          <GoodIcon good={g} size={size} />×{goods[g]}
        </span>
      ))}
    </span>
  );
}

export function CharterCardView({
  id,
  onClick,
  affordable,
  compact = false,
}: {
  id: string;
  onClick?: () => void;
  affordable?: boolean;
  compact?: boolean;
}): React.ReactElement {
  const card: CharterCard = CHARTER_BY_ID[id];
  const Emblem = EMBLEMS[card.emblem];
  const { coins = 0, ...goods } = card.cost;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      data-charter={id}
      className={`card-sheen relative w-full rounded-xl border bg-gradient-to-b p-2.5 text-left transition ${ERA_STYLE[card.era]} ${onClick ? 'hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/40' : 'cursor-default'} ${affordable === false ? 'opacity-60' : ''} ${affordable ? 'ring-1 ring-lamp/60' : ''}`}
    >
      <div className="flex items-start gap-2">
        <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/30 text-lampglow">
          <Emblem size={17} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <div className="truncate font-display text-[0.92rem] font-bold leading-tight">{card.name}</div>
            {card.vp > 0 && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-sm font-bold text-lampglow">
                <VpIcon size={15} />
                {card.vp}
              </span>
            )}
          </div>
          {!compact && <div className="mt-0.5 text-[0.78rem] leading-snug text-foam/85">{card.text}</div>}
          {compact && <div className="truncate text-[0.72rem] text-foam/70">{card.text}</div>}
        </div>
      </div>
      {!compact && (
        <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-1.5">
          <span className="text-[0.65rem] uppercase tracking-widest text-mist">Watch {['I', 'II', 'III'][card.era - 1]}</span>
          <CostRow cost={goods} coins={coins} size={17} />
        </div>
      )}
    </button>
  );
}

export function OrderCardView({
  id,
  onClick,
  shipping,
  ready,
  festival,
  note,
}: {
  id: string;
  onClick?: () => void;
  shipping?: number | null;
  ready?: boolean;
  festival?: boolean;
  /** One line on what the viewer still needs, or that it can be delivered now. */
  note?: { text: string; ok: boolean };
}): React.ReactElement {
  const order = ORDER_BY_ID[id];
  const lamp = order.target === 'lamp';
  const port = lamp ? null : PORT_BY_ID[order.target];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      data-order={id}
      className={`card-sheen relative w-full rounded-xl border p-2.5 text-left transition ${lamp ? 'border-amber-300/40 bg-gradient-to-b from-[#3d2f12] to-[#1f1708]' : 'border-teal-300/25 bg-gradient-to-b from-[#12394a] to-[#0b2230]'} ${onClick ? 'hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/40' : 'cursor-default'} ${ready ? 'ring-2 ring-lamp' : ''}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[0.65rem] font-semibold uppercase tracking-widest text-mist">
            {lamp ? '✦ To the Lamp' : `⚓ ${port!.name}`}
            {festival && <span className="ml-1 text-lamp">· festival +2</span>}
          </div>
          <div className="truncate font-display text-[0.95rem] font-bold">{order.title}</div>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <span className="inline-flex items-center gap-0.5 font-bold text-lampglow">
            <VpIcon size={16} />
            {order.vp}
          </span>
          {order.coins > 0 && (
            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-200">
              <CoinIcon size={13} />+{order.coins}
            </span>
          )}
        </div>
      </div>
      <div className="mt-1.5 flex items-center justify-between">
        <CostRow cost={order.goods} size={19} />
        {shipping !== undefined && (
          <span className={`text-[0.7rem] font-semibold ${shipping === null ? 'text-ember' : shipping === 0 ? 'text-emerald-300' : 'text-amber-200'}`}>
            {shipping === null ? (lamp ? 'needs an inner-ring harbor' : 'needs an outer-ring harbor') : shipping === 0 ? 'lined up: free shipping' : `shipping ${shipping} coin${shipping > 1 ? 's' : ''}`}
          </span>
        )}
      </div>
      {port && <div className="mt-1 text-[0.65rem] text-mist">Port bonus: {port.bonusText}</div>}
      {note && <div className={`mt-1.5 rounded-md px-2 py-1 text-[0.7rem] font-semibold ${note.ok ? 'bg-lamp/15 text-lampglow' : 'bg-black/25 text-mist'}`}>{note.text}</div>}
    </button>
  );
}

export function CurrentCardView({ id, label }: { id: string; label: string }): React.ReactElement {
  const c = CURRENT_BY_ID[id];
  const arrows = (n: number) => (n === 0 ? '·' : `${n > 0 ? '↻' : '↺'}${Math.abs(n)}`);
  return (
    <div className="rounded-xl border border-sky-300/20 bg-gradient-to-br from-[#123355] to-[#0a1c33] p-2.5" data-current={id}>
      <div className="text-[0.62rem] font-semibold uppercase tracking-widest text-mist">{label}</div>
      <div className="font-display text-[0.95rem] font-bold leading-tight">{c.name}</div>
      <div className="mt-0.5 text-[0.75rem] leading-snug text-foam/80">{c.text}</div>
      <div className="mt-1.5 flex gap-1.5 text-[0.68rem] font-semibold text-sky-200/90">
        <span className="chip">Outer {arrows(c.rotation[0])}</span>
        <span className="chip">Mid {arrows(c.rotation[1])}</span>
        <span className="chip">Inner {arrows(c.rotation[2])}</span>
      </div>
    </div>
  );
}

export function PatronCardView({ id, onClick, selected }: { id: string; onClick?: () => void; selected?: boolean }): React.ReactElement {
  const p = PATRON_BY_ID[id];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      data-patron={id}
      className={`card-sheen w-full rounded-xl border bg-gradient-to-b from-[#40213a] to-[#1d0f1b] p-3 text-left transition ${selected ? 'border-lamp ring-2 ring-lamp' : 'border-pink-300/30'} ${onClick ? 'hover:-translate-y-0.5' : 'cursor-default'}`}
    >
      <div className="text-[0.62rem] font-semibold uppercase tracking-widest text-pink-200/70">Secret Patron</div>
      <div className="font-display text-lg font-bold leading-tight">{p.title}</div>
      <div className="text-xs italic text-foam/60">{p.name}</div>
      <div className="mt-1.5 text-sm text-foam/90">{p.text}</div>
    </button>
  );
}
