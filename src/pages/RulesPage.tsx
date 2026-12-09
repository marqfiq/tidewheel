import React, { useState } from 'react';
import { CHARTERS, CURRENTS, GOOD_INFO, GOODS, PATRONS, PORTS, RINGS, ROMAN_HOURS, TOWER_COST, PULL_COST, type RingIndex } from '@tidewheel/engine';
import { CharterCardView, CostRow, CurrentCardView, PatronCardView } from '../components/Cards';
import { GoodIcon } from '../components/art';
import { DemoWheel } from './LandingPage';
import { GLOSSARY, LOOP, PITCH, RingSummary, SCORING } from '../content/help';

const Section: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section id={id} className="panel scroll-mt-20 p-6">
    <h2 className="font-display text-2xl font-black text-lampglow">{title}</h2>
    <div className="mt-3 space-y-3 leading-relaxed text-foam/85">{children}</div>
  </section>
);

export const RulesPage: React.FC = () => {
  const [gallery, setGallery] = useState<'charters' | 'currents' | 'patrons'>('charters');
  return (
    <div className="mx-auto grid w-full max-w-[1200px] gap-6 px-5 py-8 lg:grid-cols-[220px_1fr]">
      <nav className="hidden lg:block">
        <div className="sticky top-20 space-y-1 text-sm">
          {[
            ['idea', 'The idea'],
            ['goal', 'The goal'],
            ['board', 'The Turning Sea'],
            ['setup', 'Setup'],
            ['turn', 'A turn'],
            ['actions', 'Actions'],
            ['round', 'End of round'],
            ['end', 'Scoring'],
            ['words', 'Words to know'],
            ['online', 'Playing online'],
            ['cards', 'Card gallery'],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`} className="block rounded-lg px-3 py-1.5 text-mist hover:bg-white/5 hover:text-foam">
              {label}
            </a>
          ))}
        </div>
      </nav>
      <div className="space-y-6">
        <header className="grid items-center gap-6 md:grid-cols-[1fr_300px]">
          <div>
            <h1 className="font-display text-4xl font-black">How to play Tidewheel</h1>
            <p className="mt-3 text-lg text-foam/80">
              Far out where the charts run blank, the sea turns around a single great lighthouse — the Lamp. Three rings of islands drift around it, each at its own pace. You lead a merchant house: build harbors, steer the beam, pull the currents, and be the richest name on the Turning Sea when the third watch ends.
            </p>
          </div>
          <DemoWheel className="w-full" />
        </header>

        <Section id="idea" title="The idea">
          <p>{PITCH}</p>
          <p>
            <b>The board is a clock.</b> The Lamp sits fixed in the middle like the centre of a clock, and its two beams point at opposite hours. Three rings of islands turn underneath the light at their own pace, and six ports sit fixed on the rim like the numbers on a clock face. Nothing on the board is random: you can always see how the rings will move this round and the next, so the game rewards planning, not luck.
          </p>
          <ol className="grid gap-2 sm:grid-cols-2">
            {LOOP.map((step, i) => (
              <li key={step.title} className="rounded-xl bg-black/25 p-3">
                <div className="font-semibold text-foam">
                  {i + 1}. {step.title}
                </div>
                <div className="text-sm text-mist">{step.text}</div>
              </li>
            ))}
          </ol>
          <RingSummary />
        </Section>

        <Section id="goal" title="The goal">
          <p>The goal of the game is to win.</p>
          <p>
            And how you win is to score the most <b>victory points (VP)</b> over 9 rounds (or 6 in a quick game), divided into three <b>Watches</b>. VP come from harbors and towers, delivered orders, charters, the majority <b>Reckonings</b> at the end of each Watch, and your secret <b>Patron</b>.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {SCORING.map((x) => (
              <li key={x.source}>
                <b>{x.source}:</b> {x.text}
              </li>
            ))}
          </ul>
        </Section>

        <Section id="board" title="The Turning Sea">
          <p>The board is a clock face of 12 hours. Three rings of 12 sectors surround the Lamp:</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {([0, 1, 2] as RingIndex[]).map((r) => (
              <div key={r} className="rounded-xl bg-black/25 p-3 text-sm">
                <div className="font-display font-bold">{RINGS[r].name}</div>
                <div className="text-xs text-mist">{RINGS[r].short} ring</div>
                <div className="mt-1.5">
                  {RINGS[r].berths} berth{RINGS[r].berths > 1 ? 's' : ''} per island
                </div>
                <div className="mt-1 flex items-center gap-1">
                  Found: <CostRow cost={RINGS[r].foundCost} size={16} />
                </div>
                <div className="mt-1">Reckoning: {RINGS[r].reckoning[0]} / {RINGS[r].reckoning[1]} VP</div>
              </div>
            ))}
          </div>
          <p>
            Islands produce one of five goods:{' '}
            {GOODS.map((g) => (
              <span key={g} className="mr-2 inline-flex items-center gap-1 whitespace-nowrap">
                <GoodIcon good={g} size={18} /> {GOOD_INFO[g].name}
              </span>
            ))}
            . The outer ring is mostly common goods; the inner Hollows hold Pearls and Starglass. Some sectors are open-water <b>shoals</b> with no island.
          </p>
          <p>
            <b>The rings turn.</b> At the end of each round every ring rotates as the round’s <b>Current</b> card says — the outer usually clockwise, the middle counter-clockwise. An island’s neighbours in its own ring never change, but which islands face each other <i>across</i> rings changes every round.
          </p>
          <p>
            Six <b>Rim Ports</b> sit fixed outside the outer ring: {PORTS.map((p) => `${p.name} (${ROMAN_HOURS[p.hour]})`).join(', ')}. The outer ring slides past them.
          </p>
        </Section>

        <Section id="setup" title="Setup">
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Each house starts with 4 coins, 1 Kelp, 1 Timber and 1 Salt.</li>
            <li>Each house is dealt two secret Patrons and keeps one.</li>
            <li>In snake order (1→N, then N→1) each house founds a free harbor. The first must be on the outer ring; the second may be outer or middle and yields one of that island’s good at once.</li>
          </ol>
        </Section>

        <Section id="turn" title="A turn">
          <p>
            <b>1. Swing the light.</b> Move the Lamp’s twin beams 1–3 hours clockwise (some cards change this range). The beams light two opposite spokes — six sectors in all. <b>Every</b> harbor on a lit island gives its owner one of that island’s good (a tower gives two), whoever’s turn it is. If you gain no goods from your own swing, take the <b>Lamplighter’s wage</b>: 1 coin.
          </p>
          <p>
            <b>2. Take two actions</b> from the list below, in any order. You may repeat an action, except <i>Pull the current</i>.
          </p>
          <p>
            <b>Free:</b> once per turn you may post a <b>trade offer</b> to the table (give X, want Y). The first house to accept completes it. It expires when your turn ends.
          </p>
          <p>
            <b>3. End your turn.</b> You may keep 10 goods; extras wash overboard, cheapest first.
          </p>
        </Section>

        <Section id="actions" title="Actions">
          <ul className="space-y-2.5">
            <li>
              <b>Found a harbor</b> — pay the ring’s cost and place a harbor on an island with a free berth (never two of yours on one island). Anywhere on the outer ring; on the middle or inner ring only if the island is <b>adjacent right now</b> to one of your harbors (neighbour in its ring, or facing it across a ring).
            </li>
            <li className="flex flex-wrap items-center gap-1">
              <b>Raise a tower</b> — upgrade one of your harbors for <CostRow cost={TOWER_COST} size={16} />. It produces 2, counts double at Reckonings and is worth 3 VP instead of 1.
            </li>
            <li>
              <b>Trade</b> — up to 3 deals with the Tide Market. Sell for the price (it drops 1); buy for price + 1 (it rises 1). Prices drift one step back toward normal every round.
            </li>
            <li>
              <b>Deliver an order</b> — pay the goods on a face-up order. Port orders also cost <b>1 coin per hour</b> between the port and your nearest outer-ring harbor — free when aligned. Lamp orders need a harbor in the Hollows. Gain the VP, coins and the port’s bonus.
            </li>
            <li>
              <b>Commission a charter</b> — pay its cost and add it to your tableau. Each charter has one lasting effect and may be worth VP.
            </li>
            <li>
              <b>Pull the current</b> — pay {PULL_COST} coins to turn one ring one hour either way, immediately. Use it to line up a delivery or an expansion — or to spoil a rival’s.
            </li>
            <li>
              <b>Forage</b> — gain 2 coins, or 1 Kelp, Timber or Salt.
            </li>
          </ul>
        </Section>

        <Section id="round" title="End of round">
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>The rings turn as the Current says. You always see this round’s Current and the next one.</li>
            <li>Market prices drift back toward their base.</li>
            <li>
              At the end of each Watch, a <b>Reckoning</b>: in each ring, the house with the most presence (harbor 1, tower 2) scores the first value and the runner-up the second. Tied leaders share the average (rounded down) and no second place is given.
            </li>
            <li>When a new Watch begins, the charter display is swept and refilled from the new Watch’s deck — later charters are pricier and score more.</li>
            <li>The first player passes to the left.</li>
            <li>
              <b>Last Light.</b> The last round of each Watch is played in order of points, leader first; ties keep the usual order. The house that is behind gets the last move before the Reckoning, and the leader can’t wait to see what everyone else did. (Without this, the same seat could act last before every Reckoning.)
            </li>
          </ol>
        </Section>

        <Section id="end" title="Final scoring">
          <p>After the last Reckoning, add up: 1 VP per harbor, 3 VP per tower, VP from orders, charters and Reckonings, end-game charter bonuses, your Patron, and 1 VP per 4 coins. Most VP wins; ties go to the most coins, then the most goods.</p>
        </Section>

        <Section id="words" title="Words to know">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[170px_1fr]">
            {GLOSSARY.map((w) => (
              <React.Fragment key={w.term}>
                <dt className="font-semibold text-foam">{w.term}</dt>
                <dd>{w.text}</dd>
              </React.Fragment>
            ))}
          </dl>
        </Section>

        <Section id="online" title="Playing online">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Create a table, share the six-letter code or link, and fill empty seats with bots if you like.</li>
            <li>Ranked tables move everyone’s Elo (multiplayer Elo, pairwise by placement). Tables with bots are always unrated.</li>
            <li>With a turn timer, anyone may claim a timeout when the clock hits zero; the autopilot then plays the late player’s turn.</li>
            <li>Resigning hands your house to the autopilot and ranks you last.</li>
          </ul>
        </Section>

        <section id="cards" className="panel scroll-mt-20 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-black text-lampglow">Card gallery</h2>
            <div className="flex gap-1 rounded-xl bg-black/30 p-1 text-sm font-semibold">
              {(['charters', 'currents', 'patrons'] as const).map((k) => (
                <button key={k} onClick={() => setGallery(k)} className={`rounded-lg px-3 py-1.5 capitalize ${gallery === k ? 'bg-lamp text-[#2a1a04]' : 'text-mist'}`}>
                  {k}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {gallery === 'charters' && CHARTERS.map((c) => <CharterCardView key={c.id} id={c.id} />)}
            {gallery === 'currents' && CURRENTS.map((c) => <CurrentCardView key={c.id} id={c.id} label="Current" />)}
            {gallery === 'patrons' && PATRONS.map((p) => <PatronCardView key={p.id} id={p.id} />)}
          </div>
        </section>
      </div>
    </div>
  );
};
