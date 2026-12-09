// A skippable guided tour of the game screen. Each step spotlights one part of the board or
// the side panels (found by a `data-tour` attribute) and explains it; steps whose target is
// not on screen right now show as a centred card instead.
import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

export interface TourStep {
  /** CSS selector of the element to spotlight; omit for a centred card. */
  target?: string;
  title: string;
  body: React.ReactNode;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;
const CARD_W = 360;
const GAP = 14;

function measure(selector: string | undefined): Rect | null {
  if (!selector) return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  return { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
}

/** Place the card beside the spotlight where it fits: right, left, below, above, then centred. */
function cardPosition(rect: Rect | null, cardH: number): React.CSSProperties {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(CARD_W, vw - 24);
  if (!rect) return { width: w, left: (vw - w) / 2, top: Math.max(12, (vh - cardH) / 2) };
  if (vw < 640) {
    // Phones: dock to whichever edge the spotlight leaves free.
    const below = rect.top + rect.height / 2 < vh / 2;
    return below ? { width: w, left: 12, bottom: 12 } : { width: w, left: 12, top: 12 };
  }
  const clampTop = (t: number) => Math.min(Math.max(12, t), vh - cardH - 12);
  const clampLeft = (l: number) => Math.min(Math.max(12, l), vw - w - 12);
  const right = rect.left + rect.width + GAP;
  if (right + w <= vw - 12) return { width: w, left: right, top: clampTop(rect.top) };
  const left = rect.left - GAP - w;
  if (left >= 12) return { width: w, left, top: clampTop(rect.top) };
  const below = rect.top + rect.height + GAP;
  if (below + cardH <= vh - 12) return { width: w, left: clampLeft(rect.left), top: below };
  const above = rect.top - GAP - cardH;
  if (above >= 12) return { width: w, left: clampLeft(rect.left), top: above };
  return { width: w, left: clampLeft(rect.left + rect.width - w), top: vh - cardH - 12 };
}

export const Walkthrough: React.FC<{ steps: TourStep[]; onClose: (finished: boolean) => void }> = ({ steps, onClose }) => {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardEl, setCardEl] = useState<HTMLDivElement | null>(null);
  const [cardH, setCardH] = useState(260);
  const step = steps[i];
  const last = i === steps.length - 1;

  // Bring the target into view when the step changes, then keep following it: the rings
  // and beams animate, and the page can scroll or resize underneath the tour.
  useEffect(() => {
    const el = step.target ? document.querySelector(step.target) : null;
    if (el) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    const update = () => setRect(measure(step.target));
    update();
    const timer = setInterval(update, 200);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [step.target]);

  useLayoutEffect(() => {
    if (cardEl) setCardH(cardEl.offsetHeight);
  }, [cardEl, i, rect?.width]);

  useEffect(() => {
    cardEl?.focus();
  }, [cardEl, i]);

  const next = useCallback(() => (last ? onClose(true) : setI((n) => n + 1)), [last, onClose]);
  const back = useCallback(() => setI((n) => Math.max(0, n - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(false);
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, back, onClose]);

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-labelledby="tour-title" data-testid="walkthrough">
      {rect ? (
        <div
          className="pointer-events-none fixed rounded-2xl border-2 border-lamp/90 transition-all duration-300 motion-reduce:transition-none"
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height, boxShadow: '0 0 0 9999px rgba(3, 9, 20, 0.74), 0 0 28px rgba(244, 185, 66, 0.45)' }}
        />
      ) : (
        <div className="fixed inset-0 bg-[rgba(3,9,20,0.74)]" />
      )}
      {/* Swallow clicks on the game underneath while the tour is open. */}
      <div className="fixed inset-0" onClick={(e) => e.stopPropagation()} />

      <div ref={setCardEl} tabIndex={-1} className="panel fixed flex max-h-[calc(100vh-24px)] flex-col overflow-y-auto p-5 outline-none" style={cardPosition(rect, cardH)}>
        <div className="flex items-start justify-between gap-3">
          <div className="text-xs font-semibold text-lamp">
            Step {i + 1} of {steps.length}
          </div>
          <button className="-mr-1 -mt-1 rounded-lg p-1 text-mist hover:bg-white/10 hover:text-foam" onClick={() => onClose(false)} aria-label="Skip walkthrough">
            <X size={16} />
          </button>
        </div>
        <h2 id="tour-title" className="mt-1 font-display text-xl font-bold leading-tight">
          {step.title}
        </h2>
        <div className="mt-2 space-y-2 text-sm leading-relaxed text-foam/90">{step.body}</div>

        <div className="mt-4 flex gap-1" aria-hidden="true">
          {steps.map((_, n) => (
            <span key={n} className={`h-1.5 flex-1 rounded-full ${n === i ? 'bg-lamp' : n < i ? 'bg-lamp/40' : 'bg-white/10'}`} />
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2">
          <button className="btn btn-ghost !px-3 text-sm" onClick={() => onClose(false)} data-testid="tour-skip">
            Skip
          </button>
          <div className="flex-1" />
          {i > 0 && (
            <button className="btn btn-ghost !px-3 text-sm" onClick={back} aria-label="Previous step">
              <ArrowLeft size={15} /> Back
            </button>
          )}
          <button className="btn btn-lamp !px-4 text-sm" onClick={next} data-testid="tour-next">
            {last ? 'Start playing' : 'Next'} {!last && <ArrowRight size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
};

/** The steps of the game-screen tour. `rounds` is this table's length (9, or 6 for a quick game);
 * `phase` tailors the closing step to what the player does next. */
export function gameTourSteps(rounds: number, phase: string): TourStep[] {
  const perWatch = rounds / 3;
  return [
    {
      title: 'Welcome to the Turning Sea',
      body: (
        <>
          <p>
            <b>The goal of the game is to win.</b> You win by scoring the most <b>victory points (VP)</b> over {rounds} rounds.
          </p>
          <p>This tour points out each part of the screen and walks through a turn. It takes about a minute, and you can skip it at any time.</p>
        </>
      ),
    },
    {
      target: '[data-tour="board"]',
      title: 'The board turns',
      body: (
        <>
          <p>
            Three rings of 12 sectors circle the Lamp: the outer <b>Driftmarch</b>, the middle <b>Lanternrun</b> and the inner <b>Hollows</b>.
          </p>
          <p>At the end of every round the rings rotate, each at its own pace. An island’s neighbours in its own ring never change, but which islands face each other across rings changes every round.</p>
        </>
      ),
    },
    {
      target: '[data-ring="1"]:not([data-terrain="shoal"])',
      title: 'Islands and harbors',
      body: (
        <>
          <p>Each island produces one good, shown by its icon: Kelp, Timber, Salt, Pearl or Starglass. The rarer goods sit nearer the centre.</p>
          <p>
            The small dots are <b>berths</b>, the spaces for harbors. A coloured dot is a house’s harbor. Sectors of open water (<b>shoals</b>) have no island.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="lamp"]',
      title: 'The Lamp',
      body: <p>The lighthouse at the centre throws two beams in opposite directions. Where the beams point decides who produces goods.</p>,
    },
    {
      target: '[data-tour="beam"]',
      title: 'The beams are production',
      body: (
        <>
          <p>
            On each turn the active player swings the beams <b>1, 2 or 3 hours</b>. <b>Every</b> harbor on a lit island gives its owner one good (a tower gives two), whoever’s turn it is.
          </p>
          <p>If your own swing gives you nothing, you earn the Lamplighter’s wage of 1 coin. Hover a swing option to preview what it lights.</p>
        </>
      ),
    },
    {
      target: '[data-tour="port"]',
      title: 'Rim ports',
      body: (
        <>
          <p>Six ports like this one sit fixed around the edge while the outer ring slides past them.</p>
          <p>
            Port orders are delivered here. Shipping costs <b>1 coin per hour</b> between the port and your nearest outer-ring harbor, and is free when they line up.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="rounds"]',
      title: 'Rounds and Watches',
      body: (
        <>
          <p>
            The game lasts {rounds} rounds, in three <b>Watches</b> of {perWatch}. Each lit bar is a round played.
          </p>
          <p>
            At the end of each Watch comes a <b>Reckoning</b>: on each ring, the houses with the most presence (harbor 1, tower 2) score VP. The inner ring pays most.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="currents"]',
      title: 'Currents',
      body: (
        <>
          <p>
            The <b>Current</b> card has an effect for this round and shows how each ring turns when the round ends.
          </p>
          <p>The forecast below shows next round’s Current, so you can plan a delivery or an expansion before the board moves.</p>
        </>
      ),
    },
    {
      target: '[data-tour="players"]',
      title: 'The houses',
      body: (
        <>
          <p>
            Every house’s <b>VP</b> (star), <b>coins</b> and goods. Yours is marked <i>(you)</i>, and the player whose turn it is is outlined.
          </p>
          <p>Open a house to see its charters.</p>
        </>
      ),
    },
    {
      target: '[data-tour="patron"]',
      title: 'Your secret Patron',
      body: <p>Your Patron pays bonus VP at the end of the game for one goal. Only you can see it, so steer toward it quietly.</p>,
    },
    {
      target: '[data-tour="actions"]',
      title: 'How a turn goes',
      body: (
        <>
          <p>
            <b>1. Swing the Lamp</b> 1–3 hours. Everyone with a lit harbor produces.
          </p>
          <p>
            <b>2. Take two actions</b>: found a harbor, raise a tower, deliver an order, commission a charter, trade with the market, pull the current (turn a ring right now, once per turn) or forage. You may repeat an action.
          </p>
          <p>
            <b>Free:</b> once per turn, offer a trade to the other players.
          </p>
          <p>
            <b>3. End your turn.</b> You can keep at most 10 goods.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="tabs"]',
      title: 'Orders, charters and more',
      body: (
        <>
          <p>
            <b>Orders</b> are your main source of VP: pay the goods, ship them, score. <b>Charters</b> give lasting powers. The <b>Market</b> buys and sells goods.
          </p>
          <p>
            The <b>Log</b> records every move, and <b>Chat</b> is for talking to the table.
          </p>
        </>
      ),
    },
    {
      title: 'Ready to sail',
      body: (
        <>
          <p>
            {phase === 'patrons'
              ? 'First, choose your secret Patron. Then found your starting harbors: the first on the outer ring (the glowing islands), the second on the outer or middle ring.'
              : phase === 'placement'
                ? 'Now found your starting harbors: the first on the outer ring (the glowing islands), the second on the outer or middle ring.'
                : 'When your turn comes, start by swinging the Lamp. Hover each option to see who it lights.'}
          </p>
          <p>
            You can replay this tour with <b>View walkthrough</b> during the first round. The full rules are on the <b>Rules</b> page.
          </p>
        </>
      ),
    },
  ];
}
