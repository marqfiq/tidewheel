// A skippable guided tour of the game screen. Each step spotlights one part of the board or
// the side panels (found by a `data-tour` attribute) and explains it; steps whose target is
// not on screen right now show as a centred card instead.
import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { LOOP } from '../../content/help';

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
 * `phase` tailors the closing step to what the player does next. It tells the game's story
 * first (the idea, the clock), then points at each part of the screen, then how a turn goes. */
export function gameTourSteps(rounds: number, phase: string): TourStep[] {
  const perWatch = rounds / 3;
  return [
    {
      title: 'Welcome to the Turning Sea',
      body: (
        <>
          <p>
            <b>The goal of the game is to win:</b> have the most points after {rounds} rounds.
          </p>
          <p>You lead a merchant house on a sea that slowly turns around a great lighthouse. Every turn goes like this:</p>
          <ol className="list-decimal space-y-0.5 pl-5">
            {LOOP.map((s) => (
              <li key={s.title}>
                <b>{s.title}.</b> {s.text}
              </li>
            ))}
          </ol>
          <p className="text-mist">This tour takes about two minutes. You can skip it, or reopen it from the top bar during the first round.</p>
        </>
      ),
    },
    {
      target: '[data-tour="board"]',
      title: 'The board is a clock',
      body: (
        <>
          <p>
            The <b>Lamp</b>, a lighthouse, sits fixed in the middle like the centre of a clock. The numbers I to XII around the edge are the hours.
          </p>
          <p>
            Around the Lamp are <b>three rings of islands</b>. They turn underneath the light, like dials on a safe, so what lines up with what keeps changing.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="beam"]',
      title: 'The light makes goods',
      body: (
        <>
          <p>
            The Lamp shines <b>two beams</b> in opposite directions. Every harbor on an island under a beam produces that island’s good for its owner.
          </p>
          <p>
            On each turn the active player <b>moves the light 1, 2 or 3 hours</b> clockwise (some cards change this). Everyone’s lit harbors produce, not just theirs, so watch the light on other players’ turns too. If your own move lights none of your harbors, you take 1 coin instead.
          </p>
        </>
      ),
    },
    {
      target: '[data-ring="0"]:not([data-terrain="shoal"])',
      title: 'Islands and harbors',
      body: (
        <>
          <p>Each island produces one good, shown by its icon: Kelp, Timber, Salt, Pearl or Starglass.</p>
          <p>
            The small dots are <b>berths</b>, the spaces where harbors can be built. A coloured dot is a house’s harbor. A harbor is how you collect goods, so building harbors where the light passes often is how you grow.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="board"]',
      title: 'Three rings, three kinds of place',
      body: (
        <>
          <p>
            <b>Outer ring:</b> the frontier. Cheap to build on, with common goods, and it slides past the ports where orders are shipped.
          </p>
          <p>
            <b>Middle ring:</b> richer, but you can only build there next to one of your harbors. Because the rings turn, that chance comes and goes.
          </p>
          <p>
            <b>Inner ring:</b> closest to the light. Rare goods and the biggest prizes. Working your way inward is the long game.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="port"]',
      title: 'Ports stay put',
      body: (
        <>
          <p>Six ports, like this one, are fixed on the rim. Orders are shipped to them.</p>
          <p>
            Shipping costs <b>1 coin per hour</b> between the port and your nearest outer-ring harbor, and it’s free when they line up. The outer ring turns past the ports, so the same delivery can be cheap one round and costly the next.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="currents"]',
      title: 'The rings turn every round',
      body: (
        <>
          <p>
            At the end of each round every ring turns. The <b>Current</b> card shows by how much (↻ clockwise, ↺ the other way) and adds a small twist for the round.
          </p>
          <p>
            The <b>forecast</b> shows next round’s Current in advance. This is the heart of the game: plan for when your harbors, the light and the ports will line up.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="tabs"]',
      title: 'Orders: your main source of points',
      body: (
        <>
          <p>
            Each order asks for some goods at a port. Pay the goods plus shipping, and score its points. Cards marked <b>Ready</b> can be delivered right now; the others say what’s missing.
          </p>
          <p>
            The other tabs: <b>Charters</b> (cards with lasting powers), <b>Market</b> (buy and sell goods), <b>Log</b> (everything that happened) and <b>Chat</b>.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="score"]',
      title: 'Your points',
      body: <p>Your score so far, by where it came from. Orders and Reckonings are usually the biggest. Your secret goal, end-game bonuses and leftover coins are added at the end.</p>,
    },
    {
      target: '[data-tour="players"]',
      title: 'The houses',
      body: <p>Every house’s points (star), coins and goods. Yours is marked “(you)”, and the house whose turn it is is outlined. Open a house to see its charters.</p>,
    },
    {
      target: '[data-tour="rounds"]',
      title: 'Three Watches and the Reckoning',
      body: (
        <>
          <p>
            The {rounds} rounds are split into three <b>Watches</b> of {perWatch}. Each bar is one round.
          </p>
          <p>
            At the end of each Watch comes a <b>Reckoning</b>: on each ring, the houses with the most harbors there score points. Towers count double, and the inner ring pays the most.
          </p>
          <p>
            The round before a Reckoning is <b>Last Light</b>: houses play in order of points, leader first, so whoever is behind gets the last move.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="patron"]',
      title: 'Your secret goal',
      body: <p>Your Patron card pays bonus points at the end for one goal. Only you can see it, so work toward it quietly.</p>,
    },
    {
      target: '[data-tour="guide"]',
      title: 'Always know what’s next',
      body: (
        <>
          <p>
            This bar shows whose turn it is, which step of the turn you’re on (<b>swing the light → action → action → end turn</b>) and, after <b>Next:</b>, exactly what to do now.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="actions"]',
      title: 'Your options',
      body: (
        <>
          <p>On your turn, this panel shows what you can do. First you pick how far to move the light, and it previews what everyone gets.</p>
          <p>
            Then you take <b>two actions</b>, such as building a harbor, delivering an order or trading. Each button says what it does, and a greyed-out button says why it’s unavailable.
          </p>
        </>
      ),
    },
    {
      target: '[data-tour="help"]',
      title: 'Forgot something?',
      body: <p>“How to play” opens a quick reference at any time: the idea, a turn, every action and every word the game uses.</p>,
    },
    {
      title: 'Ready to sail',
      body: (
        <>
          <p>
            {phase === 'patrons'
              ? 'First, choose your secret Patron on the right. Then place two free starting harbors: the first on the outer ring (click a glowing island), the second on the outer or middle ring.'
              : phase === 'placement'
                ? 'Place your two free starting harbors: the first on the outer ring (click a glowing island), the second on the outer or middle ring.'
                : 'When your turn comes, start by moving the light. Hover each option to see who it lights.'}
          </p>
          <p>A good first plan: build where the light will pass often, and keep an eye on orders you can fill.</p>
        </>
      ),
    },
  ];
}
