import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Clock, Compass, Flag, MessageCircle, ScrollText, ShoppingBag, Trophy, Truck } from 'lucide-react';
import {
  CHARTER_BY_ID,
  CURRENT_BY_ID,
  ORDER_BY_ID,
  RINGS,
  ROMAN_HOURS,
  canFoundOn,
  deliveryAccess,
  eraOf,
  foundCost,
  gainsText,
  hasGoods,
  hasHarbor,
  turnSecondsLeft,
  type Command,
  type GameState,
  type Island,
  type PlayerColor,
  type PublicGameView,
} from '@tidewheel/engine';
import { backend, useGame, usePresence, usePrivate, useSession } from '../backend';
import { Chat } from '../components/Chat';
import { CharterCardView, CurrentCardView, OrderCardView, PatronCardView } from '../components/Cards';
import { PLAYER_HEX, TERRAIN_LABEL } from '../components/art';
import { ActionPanel, MarketPanel, OfferBanner, missingText, type BoardMode, type SideTab } from '../components/game/ActionPanel';
import { PlayersPanel } from '../components/game/PlayersPanel';
import { Walkthrough, gameTourSteps } from '../components/game/Walkthrough';
import { QuickReference, ScoreCard, TurnGuide } from '../components/game/Guide';
import { Wheel } from '../components/Wheel';
import { Modal, Spinner, useAction } from '../components/ui';

function useNow(active: boolean): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export const GamePage: React.FC = () => {
  const { gameId = '' } = useParams();
  const game = useGame(gameId);
  const { uid, profile } = useSession();
  const priv = usePrivate(gameId, uid);
  const presence = usePresence(game ? game.order.filter((u) => !game.players[u].isBot) : []);
  const [run, busy] = useAction();
  const [mode, setMode] = useState<BoardMode>(null);
  const [previewHour, setPreviewHour] = useState<number | null>(null);
  const [tab, setTab] = useState<SideTab>('orders');
  const [selected, setSelected] = useState<string | null>(null);
  const [resignOpen, setResignOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const now = useNow(Boolean(game?.settings.turnTimerSec) && game?.phase !== 'finished');

  const g = game as unknown as GameState | null | undefined;
  const me = uid && game?.players[uid] ? uid : null;
  const myTurn = Boolean(game && me && game.activeUid === me && (game.phase === 'lamp' || game.phase === 'actions'));
  const myPlacement = Boolean(game && me && game.phase === 'placement' && game.placementQueue[0] === me);

  // Guests and players in their first game get the walkthrough when a game starts, until
  // they finish or skip it once (remembered in this browser).
  const tourKey = uid ? `tidewheel_tour_done_${uid}` : '';
  const earlyGame = Boolean(game && game.phase !== 'finished' && game.round <= 1);
  const tourChecked = useRef(false);
  useEffect(() => {
    if (tourChecked.current || !earlyGame || !me || !profile) return;
    tourChecked.current = true;
    let done = false;
    try {
      done = localStorage.getItem(tourKey) === '1';
    } catch {
      /* storage blocked: offer the tour anyway */
    }
    if (!done && (profile.isGuest || profile.gamesPlayed === 0)) setTourOpen(true);
  }, [earlyGame, me, profile, tourKey]);
  const closeTour = () => {
    setTourOpen(false);
    try {
      localStorage.setItem(tourKey, '1');
    } catch {
      /* not remembered: harmless */
    }
  };

  // Reset board modes when the turn changes hands.
  const versionRef = useRef(0);
  useEffect(() => {
    if (!game) return;
    if (!myTurn) setMode(null);
    if (game.actionsLeft === 0) setMode(null);
    versionRef.current = game.version;
  }, [game, myTurn]);

  const send = (cmd: Command) => run(() => backend.sendCommand(gameId, cmd, game!.version));

  const legal = useMemo(() => {
    const out = new Set<string>();
    if (!g || !me) return out;
    if (myPlacement) {
      const placed = g.islands.filter((i) => hasHarbor(i, me)).length;
      for (const i of g.islands) {
        if (i.terrain === 'shoal' || i.harbors.length >= RINGS[i.ring].berths || hasHarbor(i, me)) continue;
        if (placed === 0 ? i.ring === 0 : i.ring !== 2) out.add(i.id);
      }
    } else if (myTurn && mode === 'found') {
      for (const i of g.islands) if (!canFoundOn(g, me, i) && hasGoods(g.players[me], foundCost(g, me, i.ring))) out.add(i.id);
    } else if (myTurn && mode === 'tower') {
      for (const i of g.islands) if (i.harbors.some((h) => h.owner === me && !h.tower)) out.add(i.id);
    }
    return out;
  }, [g, me, myPlacement, myTurn, mode]);

  const onIslandClick = async (id: string) => {
    if (legal.has(id)) {
      if (myPlacement) await send({ type: 'place', islandId: id });
      else if (mode === 'found' && (await send({ type: 'found', islandId: id }))) setMode(null);
      else if (mode === 'tower' && (await send({ type: 'tower', islandId: id }))) setMode(null);
      return;
    }
    setSelected(id === selected ? null : id);
  };

  // Chat unread dot
  const chatSeen = useRef(0);
  useEffect(() => {
    if (tab === 'chat') setUnreadChat(false);
  }, [tab]);

  if (game === undefined) return <Spinner label="Raising the sails…" />;
  if (game === null)
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <h1 className="font-display text-2xl font-bold">Game not found</h1>
        <Link to="/home" className="btn btn-lamp mt-6">
          Back to the harbor
        </Link>
      </div>
    );

  const era = eraOf(game);
  const colors = Object.fromEntries(game.order.map((u) => [u, game.players[u].color])) as Record<string, PlayerColor>;
  const secondsLeft = turnSecondsLeft(game, now);
  const waitingName =
    game.phase === 'patrons'
      ? 'everyone to choose a Patron'
      : game.phase === 'placement'
        ? game.players[game.placementQueue[0]]?.name
        : game.activeUid
          ? game.players[game.activeUid]?.name
          : '';
  const selectedIsland: Island | undefined = selected ? game.islands.find((i) => i.id === selected) : undefined;
  const cur = CURRENT_BY_ID[game.current];

  const tabs: [SideTab, string, React.ReactNode][] = [
    ['orders', 'Orders', <Truck size={14} key="o" />],
    ['charters', 'Charters', <ScrollText size={14} key="c" />],
    ['market', 'Market', <ShoppingBag size={14} key="m" />],
    ['log', 'Log', <Clock size={14} key="l" />],
    ['chat', 'Chat', <MessageCircle size={14} key="ch" />],
  ];

  return (
    <div className="mx-auto w-full max-w-[1680px] px-3 py-3 lg:px-5">
      {/* Status bar */}
      <div className="panel mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2.5" data-testid="status-bar">
        <div>
          <div className="text-[0.65rem] font-semibold uppercase tracking-widest text-mist">Watch {['I', 'II', 'III'][era - 1]}</div>
          <div className="font-display text-lg font-bold leading-tight">
            {game.phase === 'finished' ? 'Final' : game.round === 0 ? 'Setup' : `Round ${game.round}/${game.settings.rounds}`}
          </div>
        </div>
        <div className="flex gap-1" aria-label="round track" data-tour="rounds">
          {Array.from({ length: game.settings.rounds }).map((_, i) => (
            <span
              key={i}
              className={`h-2.5 w-5 rounded-sm ${i < game.round - (game.phase === 'finished' ? 0 : 1) ? 'bg-lamp/70' : i === game.round - 1 ? 'bg-lamp shadow-[0_0_8px_#f4b942]' : 'bg-white/10'} ${(i + 1) % (game.settings.rounds / 3) === 0 ? 'mr-1.5' : ''}`}
            />
          ))}
        </div>
        <div className="min-w-0 flex-1 text-sm" data-testid="turn-indicator">
          {game.phase === 'finished' ? (
            <span className="font-semibold text-lamp">The Third Watch is over.</span>
          ) : myTurn || myPlacement ? (
            <span className="font-semibold text-lamp">Your turn{game.phase === 'placement' ? ' — found a starting harbor' : game.phase === 'lamp' ? ' — swing the light' : ''}</span>
          ) : (
            <span className="text-mist">
              Waiting for <span className="font-semibold text-foam">{waitingName}</span>
            </span>
          )}
        </div>
        {secondsLeft !== null && game.phase !== 'finished' && (
          <div className={`flex items-center gap-2 text-sm font-semibold ${secondsLeft <= 10 ? 'text-ember' : 'text-foam'}`}>
            <Clock size={15} /> {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
            {secondsLeft === 0 && me && (
              <button className="btn btn-danger !py-1 text-xs" disabled={busy} onClick={() => send({ type: 'claimTimeout' })}>
                Claim timeout
              </button>
            )}
          </div>
        )}
        <div className="hidden items-center gap-2 text-xs xl:flex">
          <span className="text-mist">Current:</span>
          <span className="chip text-sky-100" title={cur.text}>
            {cur.name}
          </span>
          <span className="text-mist">Next:</span>
          <span className="chip" title={CURRENT_BY_ID[game.nextCurrent].text}>
            {CURRENT_BY_ID[game.nextCurrent].name}
          </span>
        </div>
        {me && earlyGame && (
          <button className="btn btn-ghost !px-2.5 !py-1.5 text-xs" onClick={() => setTourOpen(true)} aria-label="View walkthrough" title="View walkthrough" data-testid="view-walkthrough">
            <Compass size={14} /> <span className="hidden sm:inline">View walkthrough</span>
          </button>
        )}
        {me && game.phase !== 'finished' && !game.players[me].resigned && (
          <button className="rounded-lg p-1.5 text-mist hover:bg-white/10 hover:text-ember" onClick={() => setResignOpen(true)} title="Resign" aria-label="Resign">
            <Flag size={16} />
          </button>
        )}
      </div>

      <TurnGuide game={game} me={me} myTurn={myTurn} myPlacement={myPlacement} hasPatron={Boolean(priv?.patron)} mode={mode} onHelp={() => setHelpOpen(true)} />

      <div className="grid gap-3 lg:grid-cols-[280px_minmax(0,1fr)_380px]">
        {/* Left: houses */}
        <div className="order-2 min-w-0 space-y-3 lg:order-1">
          <div data-tour="players">
            <PlayersPanel game={game} me={me} presence={presence} />
          </div>
          {me && game.phase !== 'finished' && <ScoreCard game={game} me={me} />}
          {priv?.patron && (
            <div data-tour="patron">
              <PatronCardView id={priv.patron} />
            </div>
          )}
          <div className="space-y-3" data-tour="currents">
            <CurrentCardView id={game.current} label="This round's current" />
            <CurrentCardView id={game.nextCurrent} label="Forecast — next round" />
          </div>
        </div>

        {/* Center: the wheel */}
        <div className="order-1 space-y-2 lg:order-2">
          <OfferBanner game={game} me={me} send={send} busy={busy} />
          {game.lastLight && game.phase !== 'finished' && (
            <div className="truncate rounded-lg bg-black/25 px-3 py-1.5 text-center text-xs text-mist" data-testid="last-light">
              <span style={{ color: PLAYER_HEX[game.players[game.lastLight.by].color] }} className="font-semibold">
                {game.players[game.lastLight.by].name}
              </span>{' '}
              lit {ROMAN_HOURS[game.lastLight.hour]} & {ROMAN_HOURS[(game.lastLight.hour + 6) % 12]}:{' '}
              {Object.entries(game.lastLight.gains)
                .map(([u, gg]) => `${game.players[u].name} ${gainsText(gg)}`)
                .join(' · ') || 'the spokes were dark'}
            </div>
          )}
          <div className="relative" data-tour="board">
            <Wheel
              view={game}
              legal={legal}
              selectedId={selected}
              onIslandClick={onIslandClick}
              previewHour={previewHour}
              className="mx-auto block w-full max-w-[min(820px,calc(100vh-150px))]"
            />
            {selectedIsland && selectedIsland.terrain !== 'shoal' && (
              <div className="panel float-in absolute bottom-2 left-2 max-w-[260px] p-3 text-sm" data-testid="island-info">
                <div className="font-display text-base font-bold">{selectedIsland.name}</div>
                <div className="text-xs text-mist">
                  {TERRAIN_LABEL[selectedIsland.terrain]} · {RINGS[selectedIsland.ring].name} · hour {ROMAN_HOURS[(selectedIsland.index + game.offsets[selectedIsland.ring]) % 12]}
                </div>
                <div className="mt-1.5 text-xs">
                  Berths {selectedIsland.harbors.length}/{RINGS[selectedIsland.ring].berths}
                  {selectedIsland.harbors.map((h, i) => (
                    <span key={i} className="ml-1.5 font-semibold" style={{ color: PLAYER_HEX[game.players[h.owner].color] }}>
                      {game.players[h.owner].name}
                      {h.tower ? ' (tower)' : ''}
                    </span>
                  ))}
                </div>
                {me && myTurn && game.phase === 'actions' && canFoundOn(g!, me, selectedIsland) && (
                  <div className="mt-1 text-[0.7rem] text-ember">{canFoundOn(g!, me, selectedIsland)}</div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: actions + tabs */}
        <div className="order-3 min-w-0 space-y-3">
          <div data-tour="actions">
          {game.phase === 'finished' ? (
            <FinalScores game={game} />
          ) : game.phase === 'patrons' && me ? (
            <div className="panel space-y-3 p-4" data-testid="patron-panel">
              <h3 className="font-display text-lg font-bold">Choose your secret Patron</h3>
              {priv?.patron ? (
                <p className="text-sm text-mist">Chosen. Waiting for the other houses…</p>
              ) : (
                <>
                  <p className="text-sm text-mist">Your patron scores at the end of the game. Nobody else can see it.</p>
                  {(priv?.patronOptions ?? []).map((id) => (
                    <PatronCardView key={id} id={id} onClick={() => send({ type: 'choosePatron', patronId: id })} />
                  ))}
                  {!priv && <Spinner />}
                </>
              )}
            </div>
          ) : myPlacement ? (
            <div className="panel p-4" data-testid="placement-panel">
              <h3 className="font-display text-lg font-bold">Found a starting harbor</h3>
              <p className="mt-1 text-sm text-mist">
                {game.islands.some((i) => me && hasHarbor(i, me))
                  ? 'Your second harbor may go on the outer or middle ring — and yields one of its good right away.'
                  : 'Your first harbor goes on the outer ring. Click a glowing island.'}
              </p>
            </div>
          ) : myTurn && me ? (
            <div className="panel your-turn p-4">
              <ActionPanel game={game} me={me} send={send} busy={busy} mode={mode} setMode={setMode} setPreviewHour={setPreviewHour} setTab={setTab} />
            </div>
          ) : (
            <div className="panel p-4 text-sm text-mist">
              {game.phase === 'placement' ? 'Houses are founding their starting harbors.' : `${waitingName} is at the helm.`} Their swings may light your harbors — watch the beam.
            </div>
          )}
          </div>

          <div className="panel flex min-h-[380px] flex-col p-3" data-tour="tabs">
            <div className="mb-3 grid grid-cols-5 gap-1 rounded-xl bg-black/30 p-1 text-xs font-semibold">
              {tabs.map(([k, label, icon]) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`relative flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${tab === k ? 'bg-white/15 text-foam' : 'text-mist hover:text-foam'}`}
                  data-testid={`tab-${k}`}
                >
                  {icon}
                  <span className="hidden sm:inline">{label}</span>
                  {k === 'chat' && unreadChat && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-lamp" />}
                </button>
              ))}
            </div>
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto pr-1">
              {tab === 'orders' && (
                <div className="space-y-2">
                  <p className="text-xs leading-snug text-mist">
                    Orders are your main source of points. Pay the goods shown, plus shipping (1 coin per hour between the port and your nearest outer-ring harbor), and score the points. Delivering uses one action.
                  </p>
                  {game.orderDisplay.map((id) => {
                    const order = ORDER_BY_ID[id];
                    const access = me ? deliveryAccess(g!, me, order) : null;
                    const ready = Boolean(me && access && hasGoods(game.players[me], order.goods) && game.players[me].coins >= access.coins);
                    const can = myTurn && game.phase === 'actions' && game.actionsLeft > 0 && ready;
                    const missing = me ? missingText(game.players[me].goods, order.goods) : '';
                    const note = !me
                      ? undefined
                      : !access
                        ? { ok: false, text: order.target === 'lamp' ? 'You need a harbor in the inner ring to deliver this.' : 'You need a harbor on the outer ring to ship from.' }
                        : missing
                          ? { ok: false, text: `Missing: ${missing}` }
                          : game.players[me].coins < access.coins
                            ? { ok: false, text: `Need ${access.coins} coins for shipping` }
                            : { ok: true, text: can ? 'Ready: click to deliver' : 'Ready: deliver it on your turn' };
                    return (
                      <OrderCardView
                        key={id}
                        id={id}
                        shipping={me ? (access ? access.coins : null) : undefined}
                        ready={ready && myTurn}
                        festival={cur.festivalPort === order.target}
                        onClick={can ? () => send({ type: 'deliver', orderId: id }) : undefined}
                        note={note}
                      />
                    );
                  })}
                  <div className="text-center text-xs text-mist">{game.orderDeckCount} orders left in the deck</div>
                </div>
              )}
              {tab === 'charters' && (
                <div className="space-y-2">
                  <p className="text-xs leading-snug text-mist">
                    Charters are cards you buy for a power that lasts all game, and some are worth points too. Pay the cost shown; buying one uses an action. New charters appear in each Watch.
                  </p>
                  {game.charterDisplay.map((id) => {
                    const card = CHARTER_BY_ID[id];
                    const { coins = 0, ...goods } = card.cost;
                    const afford = Boolean(me && hasGoods(game.players[me], goods) && game.players[me].coins >= coins);
                    const can = myTurn && game.phase === 'actions' && game.actionsLeft > 0 && afford;
                    return <CharterCardView key={id} id={id} affordable={me ? afford : undefined} onClick={can ? () => send({ type: 'commission', charterId: id }) : undefined} />;
                  })}
                  <div className="text-center text-xs text-mist">
                    Watch {['I', 'II', 'III'][era - 1]} deck: {game.charterDeckCounts[era - 1]} left
                  </div>
                  {me && game.players[me].charters.length > 0 && (
                    <div className="pt-2">
                      <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-mist">Your tableau</div>
                      <div className="space-y-1.5">
                        {game.players[me].charters.map((c) => (
                          <CharterCardView key={c} id={c} compact />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {tab === 'market' && <MarketPanel game={game} me={me} send={send} busy={busy} canAct={myTurn && game.phase === 'actions' && game.actionsLeft > 0} />}
              {tab === 'log' && (
                <ol className="space-y-1.5 text-[0.8rem]" data-testid="game-log">
                  <li className="text-xs text-mist">Everything that has happened, newest first.</li>
                  {[...game.log].reverse().map((l) => (
                    <li
                      key={l.n}
                      className={`rounded-md px-2 py-1 ${l.kind === 'round' ? 'bg-sky-400/10 text-sky-100' : l.kind === 'reckon' || l.kind === 'score' ? 'bg-lamp/10 text-lampglow' : 'text-foam/85'}`}
                      style={l.uid && game.players[l.uid] ? { borderLeft: `3px solid ${PLAYER_HEX[game.players[l.uid].color]}` } : undefined}
                    >
                      {l.text}
                    </li>
                  ))}
                </ol>
              )}
              {game.roomId && (
                <div className={tab === 'chat' ? 'flex h-[360px] flex-col' : 'hidden'}>
                  <ChatWatcher roomId={game.roomId} onNew={() => tab !== 'chat' && setUnreadChat(true)} seenRef={chatSeen} />
                  <Chat roomId={game.roomId} colors={colors} className="flex-1" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <Modal open={resignOpen} onClose={() => setResignOpen(false)} title="Strike your colors?">
        <p className="text-sm text-mist">Resigning hands your house to the autopilot for the rest of the game, and you will rank last. In ranked games this costs rating.</p>
        <div className="mt-4 flex gap-2">
          <button className="btn btn-ghost flex-1" onClick={() => setResignOpen(false)}>
            Keep sailing
          </button>
          <button
            className="btn btn-danger flex-1"
            disabled={busy}
            onClick={async () => {
              if (await send({ type: 'resign' })) setResignOpen(false);
            }}
          >
            Resign
          </button>
        </div>
      </Modal>
      <QuickReference open={helpOpen} onClose={() => setHelpOpen(false)} />
      {tourOpen && <Walkthrough steps={gameTourSteps(game.settings.rounds, game.phase)} onClose={closeTour} />}
    </div>
  );
};

/** Invisible helper that flags new chat messages while another tab is open. */
const ChatWatcher: React.FC<{ roomId: string; onNew: () => void; seenRef: React.MutableRefObject<number> }> = ({ roomId, onNew, seenRef }) => {
  useEffect(
    () =>
      backend.watchChat(roomId, (msgs) => {
        if (seenRef.current && msgs.length > seenRef.current) onNew();
        seenRef.current = msgs.length;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roomId]
  );
  return null;
};

const FinalScores: React.FC<{ game: PublicGameView }> = ({ game }) => {
  const rows = game.finalScores ?? [];
  const cols: [keyof (typeof rows)[number], string][] = [
    ['harbors', 'Harbors'],
    ['towers', 'Towers'],
    ['orders', 'Orders'],
    ['charters', 'Charters'],
    ['charterBonus', 'Charter bonus'],
    ['reckoning', 'Reckonings'],
    ['patron', 'Patron'],
    ['coins', 'Coins'],
  ];
  return (
    <div className="panel p-4" data-testid="final-scores">
      <div className="flex items-center gap-2">
        <Trophy className="text-lamp" />
        <h3 className="font-display text-xl font-bold">Final reckoning</h3>
      </div>
      <ol className="mt-3 space-y-2">
        {rows.map((r) => {
          const p = game.players[r.uid];
          return (
            <li key={r.uid} className="rounded-xl bg-black/25 p-3" style={{ borderLeft: `4px solid ${PLAYER_HEX[p.color]}` }}>
              <div className="flex items-center justify-between">
                <span className="font-semibold">
                  <span className="mr-2 font-display text-lg text-lamp">#{r.rank}</span>
                  {p.name}
                  {p.resigned && <span className="ml-1 text-xs text-ember">(resigned)</span>}
                </span>
                <span className="font-display text-2xl font-black text-lampglow">{r.total}</span>
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-x-2 gap-y-0.5 text-[0.7rem] text-mist">
                {cols.map(([k, label]) => (
                  <span key={k}>
                    {label} <b className="text-foam">{r[k] as number}</b>
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-mist">{game.settings.ranked ? 'Ratings have been updated on each captain’s profile.' : 'This was an unrated game.'}</p>
      <Link to="/home" className="btn btn-lamp mt-3 w-full">
        Back to the harbor
      </Link>
    </div>
  );
};
