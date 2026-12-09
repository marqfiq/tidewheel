# Tidewheel — Lanterns of the Turning Sea

*A game for 2–4 merchant houses, 40–60 minutes, ages 12+.*

> Far out where the charts run blank, the sea turns around a single great lighthouse — the Lamp.
> Three rings of islands drift around it, each turning at its own pace, so that harbors that face
> each other at dawn are an ocean apart by dusk. Every night the Lamp's beam sweeps the water, and
> wherever it falls the islands wake: kelp is cut, salt is raked, pearls are lifted from the beds.
> You lead a merchant house. Build harbors, steer the beam, pull the currents, and become the
> richest name on the Turning Sea before the third watch ends.

---

## 1. Design goals

| Goal | How Tidewheel gets there |
| --- | --- |
| **A board that is never the same twice — even within a game** | The board is three concentric rings that rotate independently. Which islands face each other changes every round. |
| **Production you steer, not roll** | Instead of dice, the active player swings the Lamp's twin beams 1–3 hours. Everyone with a harbor on either lit spoke produces — so your choice always helps someone. |
| **Everyone is engaged on every turn** | Production happens on every player's turn, for every player. Trade offers can be accepted by anyone. |
| **Interaction without "take that" cruelty** | Pulling a current can break an opponent's alignment, but it also costs you an action and coins, and it is visible to everyone. |
| **A clear early / mid / late arc** | Three *Watches* (eras) with their own charter decks, and a majority scoring (*Reckoning*) at the end of each Watch. |
| **Engine building that you can read at a glance** | Charters are short, single-hook cards: one trigger, one effect. |

### What it borrows (as a lesson, not as mechanics)

* **Catan** taught that everyone-produces-on-every-turn keeps a table engaged, and that people love trading. Tidewheel keeps the shared production but replaces luck with a steered beam.
* **Puerto Rico** taught that the best choices help you a lot and others a little. Lighting a spoke is exactly that dilemma.
* **Wingspan / Splendor** taught that a small tableau of readable engine cards is satisfying. Charters are that tableau.
* **Empire Builder** taught that delivery contracts with distance costs create rich route planning. Orders and port distance are that tension — but distance shrinks and grows as the sea turns.
* **Brass / 7 Wonders** taught that eras give a game a shape. Watches are those eras.

### What is new

1. **Rotating concentric rings** that change adjacency every round, so expansion and delivery are about *timing*.
2. **A steered production beam** — a deterministic "dice roll" that the active player chooses, previewed for everyone.
3. **Pulling the current** — a player-driven rotation that you can use to help yourself or to break an opponent's window.

---

## 2. Components (as rendered in the web app)

* **The Wheel**: 3 rings × 12 sectors (hours) around the Lamp.
  * **Outer ring — the Driftmarch**: 10 islands + 2 shoals. 3 berths per island.
  * **Middle ring — the Lanternrun**: 10 islands + 2 shoals. 2 berths per island.
  * **Inner ring — the Hollows**: 9 islands + 3 shoals. 1 berth per island.
* **6 Rim Ports** fixed at the even hours outside the outer ring: Halcyon (XII), Saltmarsh (II), Cinderwick (IV), Mirelight (VI), Kestrel Bay (VIII), Vesper Quay (X).
* **5 goods**: Kelp, Timber, Salt (common), Pearl (fine), Starglass (rare).
* **Per player**: 8 Harbors, 3 Lantern Towers, a color.
* **Decks**: 36 Orders, 36 Charters (12 per Watch), 16 Currents, 10 Patrons.
* **The Tide Market** with one price track per good.

### Islands

| Terrain | Good | Outer | Middle | Inner |
| --- | --- | --- | --- | --- |
| Kelp Forest | Kelp | 3 | 2 | 1 |
| Driftwood Isle | Timber | 3 | 2 | 1 |
| Salt Flat | Salt | 3 | 2 | 1 |
| Pearl Bed | Pearl | 1 | 3 | 3 |
| Glass Reef | Starglass | 0 | 1 | 3 |
| Shoal (no island) | — | 2 | 2 | 3 |

Islands are shuffled within their ring at the start of each game.

---

## 3. Geometry of the Turning Sea

* Every ring has 12 sectors. A sector's **hour** is `(index + ring offset) mod 12`.
* Two islands are **adjacent** when they are neighbours in the same ring (index ±1), or when they are in neighbouring rings and currently share the same hour.
* Shoals are open water: they are never adjacent to anything and have no berths.
* A Rim Port is **aligned** with the outer island currently at its hour.

---

## 4. Setup

1. Shuffle each ring's islands. All ring offsets start at 0; the beam points at XII.
2. Each player receives **4 coins, 1 Kelp, 1 Timber, 1 Salt**.
3. **Patrons**: each player is dealt 2 secret Patron cards and keeps one.
4. **Placement** (snake order 1→N, then N→1): each player places a free Harbor.
   * The first harbor must be on the **outer** ring.
   * The second may be on the **outer or middle** ring, and immediately yields one of that island's good.
   * Never two harbors of the same house on one island.
5. Reveal the first **Current** (this round's) and the next one (forecast). Deal 4 Orders and 4 Watch I Charters face up.

---

## 5. A turn

### 5.1 Swing the Lamp (mandatory)
Advance the beam **1, 2 or 3 hours** clockwise (some charters and currents change this range).
The Lamp has **twin beams** pointing in opposite directions, so it lights hour *H* and hour *H + 6*.
The six islands on the two lit spokes wake: every harbor there gives its owner **1 good** of that island's type
(a Lantern Tower gives **2**). If *you* gained nothing from your own swing you earn the
**Lamplighter's wage: 1 coin**.

### 5.2 Take two actions
You may take the same action twice, except *Pull the Current* (once per turn).

| Action | Effect |
| --- | --- |
| **Found a Harbor** | Pay the ring's cost and place a harbor on an island with a free berth. Outer: anywhere. Middle/Inner: must be **adjacent right now** to an island where you have a harbor. Costs — Outer: Timber + Kelp. Middle: Timber + Kelp + Salt. Inner: Timber + Salt + Pearl. |
| **Raise a Tower** | Upgrade one of your harbors to a Lantern Tower: 2 Timber + 2 Salt. Produces 2, counts double in Reckonings, worth 3 VP instead of 1. |
| **Trade** | Up to 3 transactions with the Tide Market. Sell: gain the price, price drops 1. Buy: pay price + 1, price rises 1. |
| **Deliver an Order** | Pay the goods on a face-up Order. Port orders: pay **1 coin per hour** between the port and your nearest outer-ring harbor (0 if aligned). Lamp orders: you need a harbor in the inner ring. Gain the Order's VP and coins plus the port's bonus. |
| **Commission a Charter** | Pay its cost and add a face-up Charter to your tableau. |
| **Pull the Current** | Pay 2 coins: rotate one ring one hour either way, right now. |
| **Forage** | Gain 2 coins, or 1 Kelp / Timber / Salt. |

**Free action — Offer a trade**: once per turn post an offer (give X, want Y) to the table; the first opponent to accept completes it. It expires at the end of your turn.

### 5.3 End of turn
You may keep at most **10 goods**; extras wash overboard (cheapest first).

---

## 6. End of round — the Wheel turns

1. Rotate the rings as shown on this round's **Current**.
2. Every market price drifts 1 step back toward its base.
3. If this round closes a **Watch**, hold a **Reckoning** and advance the era.
4. The forecast Current becomes this round's Current; reveal a new forecast.

### Reckoning (end of each Watch)
For each ring, count presence (harbor = 1, tower = 2). Most presence scores the first value, second most scores the second.

| Ring | 1st | 2nd |
| --- | --- | --- |
| Outer | 3 | 1 |
| Middle | 4 | 2 |
| Inner | 6 | 3 |

Ties for first share `floor((1st + 2nd) / 2)` each and no second place is awarded; ties for second each score `floor(2nd / 2)`, at least 1.

### Watches
A standard game is **9 rounds** (3 Watches × 3 rounds). A quick game is 6 rounds.

### Turn order and Last Light
The first player rotates one seat each round. The exception is **Last Light**, the last round of each Watch:
houses take their turns in order of visible score, highest first, with ties kept in the normal rotation order.
The trailing house therefore makes the last move before every Reckoning (and before the end of the game).
At each new Watch the Charter display is swept and refilled from that Watch's deck.

---

## 7. Game end & scoring
After the Reckoning of the last Watch:

* 1 VP per Harbor, 3 VP per Tower
* VP from Orders, Charters (printed VP), Reckonings
* End-game Charter bonuses and your secret Patron
* 1 VP per 4 coins left

Most VP wins. Ties: most coins, then most goods.

---

## 8. Currents (16)

Each Current shows the rotation applied at the end of its round (outer / middle / inner) and an effect that lasts the whole round. Examples: *Spring Tide* (Kelp yields +1), *Doldrums* (no rotation, Pull costs +2, beam max 2), *Fogbank* (port distance costs double), *Festival at Mirelight* (+2 VP on Mirelight orders).

## 9. Charters (36) and Patrons (10)
See `packages/engine/src/content/` for the full, data-driven card lists. Each Charter has exactly one hook:
*on acquire*, *when you produce X*, *whenever any beam lights X*, *cost discount*, *rule change*, or *end-game scoring*.

---

## 10. Online rules
* **Turn timer** (optional): when a player's time runs out, any player may claim the timeout and the house autopilot plays the rest of that turn.
* **Resign**: a resigning player's house is run by the autopilot and ranks last.
* **Bots**: rooms may seat autopilot houses; games with bots are always unrated.
* **Rating**: multiplayer Elo (pairwise by final placement, K = 32, or 40 for the first 10 rated games, divided by N − 1).

## 11. Balance notes
* Founding an inner harbor costs a Pearl you can only get from middle/inner islands — inward expansion is a mid-game move.
* The Lamplighter's wage keeps an unlucky swing from being worthless.
* Market spread (buy at price + 1) makes round-trip arbitrage lose money while still letting you convert goods.
* Distance fees cap at 6 coins (half the wheel), and Pull costs 2 — pulling is efficient only when it saves you 3+ coins or breaks a rival.

## Balance log

Changes made after simulating several hundred bot games (see `packages/engine/test/engine.test.ts`):

* **Twin beams.** With one spoke lit, too few harbors produced each turn and games stalled. Lighting *H* and *H + 6* roughly doubles production without adding a second decision.
* **Lower Reckoning values** (were 4/2, 6/3, 8/4). Majorities were deciding most games on their own; now deliveries and charters matter as much as presence.
* **Cheaper towers** (were 2 Timber + 1 Salt + 1 Pearl). Towers now cost only common goods, so they are a real mid-game option rather than a late luxury. The Lampwright patron pays +3 VP per tower to match.
* **Last Light** (turn order). Seat win rates were already within noise (1,500 bot games each: 2p 49/51, 3p 34/32/34, 4p 24/25/27/24), but the rotation gave one seat a structural edge humans would find: in a 3-player standard game the same seat moved last before all three Reckonings, including the final move of the game. Ordering the Watch's last round by score, leader first, spreads the last word across seats (3p: 32/35/33%) and hands it to whoever is behind, a catch-up lever that doesn't touch scores.
