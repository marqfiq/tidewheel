import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bot, Check, Copy, Crown, LogOut, Play, UserPlus, X } from 'lucide-react';
import { PLAYER_COLORS, effectiveRanked, type PlayerColor } from '@tidewheel/engine';
import { backend, useFriends, usePresence, useRoom, useSession } from '../backend';
import { Chat } from '../components/Chat';
import { PLAYER_HEX } from '../components/art';
import { Avatar, Spinner, toast, useAction } from '../components/ui';
import { SettingsFields } from './HomePage';

export const LobbyPage: React.FC = () => {
  const { roomId = '' } = useParams();
  const room = useRoom(roomId);
  const { uid, profile } = useSession();
  const { friends } = useFriends();
  const presence = usePresence(friends.map((f) => f.uid));
  const navigate = useNavigate();
  const [run, busy] = useAction();
  const triedJoin = useRef(false);
  const [showInvite, setShowInvite] = useState(false);

  const seated = Boolean(room && uid && room.seats.some((s) => s.uid === uid));
  const member = Boolean(room && uid && room.memberUids.includes(uid));

  // Opening an invite link joins the table automatically (or spectates if it has started/filled).
  useEffect(() => {
    if (!room || !uid || triedJoin.current) return;
    if (member || room.status === 'closed') return;
    triedJoin.current = true;
    backend.joinRoom(room.id).catch((err) => toast(err instanceof Error ? err.message : String(err), 'error'));
  }, [room, uid, member]);

  // When the game starts, seated players are taken to the board.
  useEffect(() => {
    if (room?.status === 'playing' && room.gameId && seated) navigate(`/game/${room.gameId}`, { replace: true });
  }, [room?.status, room?.gameId, seated, navigate]);

  if (room === undefined) return <Spinner label="Rowing to the table…" />;
  if (room === null)
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <h1 className="font-display text-2xl font-bold">No table with code {roomId}</h1>
        <p className="mt-2 text-mist">It may have closed. Check the code and try again.</p>
        <Link to="/home" className="btn btn-lamp mt-6">
          Back to the harbor
        </Link>
      </div>
    );

  const isHost = room.hostUid === uid;
  const me = room.seats.find((s) => s.uid === uid);
  const link = `${window.location.origin}/room/${room.id}`;
  const colors = Object.fromEntries(room.seats.map((s) => [s.uid, s.color])) as Record<string, PlayerColor>;
  const allReady = room.seats.every((s) => s.ready || s.uid === room.hostUid);
  const ranked = effectiveRanked(room);

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copied`, 'success');
    } catch {
      toast(text);
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-[1300px] gap-6 px-5 py-8 lg:grid-cols-[1.5fr_1fr]">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-sm text-mist">Table</div>
            <h1 className="font-display text-3xl font-black" data-testid="room-name">
              {room.name}
            </h1>
            <div className="mt-1 flex flex-wrap gap-2 text-xs">
              <span className="chip">{room.settings.rounds === 6 ? 'Quick · 6 rounds' : 'Standard · 9 rounds'}</span>
              <span className={`chip ${ranked ? 'text-lampglow' : ''}`}>{ranked ? 'Ranked' : 'Unrated'}</span>
              <span className="chip">{room.settings.turnTimerSec ? `${room.settings.turnTimerSec}s turns` : 'No timer'}</span>
              <span className="chip">{room.settings.visibility === 'public' ? 'Public' : 'Private'}</span>
              {room.status !== 'open' && <span className="chip text-sky-200">{room.status}</span>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn btn-ghost font-mono tracking-widest" onClick={() => copy(room.id, 'Code')} data-testid="room-code">
              {room.id} <Copy size={14} />
            </button>
            <button className="btn btn-ghost" onClick={() => copy(link, 'Invite link')}>
              Copy link
            </button>
          </div>
        </div>

        {room.status === 'playing' && room.gameId && !seated && (
          <div className="panel flex items-center justify-between p-4">
            <span>This game is under way.</span>
            <Link to={`/game/${room.gameId}`} className="btn btn-lamp">
              Watch the game
            </Link>
          </div>
        )}
        {room.status === 'finished' && room.gameId && (
          <div className="panel flex items-center justify-between p-4">
            <span>This game has finished.</span>
            <Link to={`/game/${room.gameId}`} className="btn btn-lamp">
              See the final scores
            </Link>
          </div>
        )}

        <section className="panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">
              Houses ({room.seats.length}/{room.settings.maxPlayers})
            </h2>
            {room.status === 'open' && (
              <div className="flex gap-2">
                {seated && (
                  <button className="btn btn-ghost !py-1.5 text-sm" onClick={() => setShowInvite((v) => !v)}>
                    <UserPlus size={15} /> Invite friends
                  </button>
                )}
                {isHost && (
                  <button className="btn btn-ghost !py-1.5 text-sm" disabled={busy || room.seats.length >= room.settings.maxPlayers} onClick={() => run(() => backend.addBot(room.id))} data-testid="add-bot">
                    <Bot size={15} /> Add bot
                  </button>
                )}
              </div>
            )}
          </div>

          {showInvite && (
            <div className="float-in mb-4 rounded-xl bg-black/25 p-3">
              {friends.length === 0 ? (
                <p className="text-sm text-mist">
                  No friends yet — share the link or code above. <Link className="text-lamp hover:underline" to="/friends">Find friends</Link>
                </p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {friends.map((f) => {
                    const here = room.seats.some((s) => s.uid === f.uid);
                    const invited = room.invitedUids.includes(f.uid);
                    return (
                      <li key={f.uid} className="flex items-center gap-2">
                        <Avatar name={f.name} size={26} online={Boolean(presence[f.uid]?.online)} />
                        <span className="text-sm">{f.name}</span>
                        <button className="btn btn-ghost ml-auto !px-2.5 !py-1 text-xs" disabled={here || busy} onClick={() => run(() => backend.inviteToRoom(room.id, f.uid), `Invited ${f.name}`)}>
                          {here ? 'Seated' : invited ? 'Invite again' : 'Invite'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <ul className="space-y-2" data-testid="seats">
            {room.seats.map((s) => (
              <li key={s.uid} className="flex items-center gap-3 rounded-xl bg-black/20 p-3" style={{ borderLeft: `4px solid ${PLAYER_HEX[s.color]}` }}>
                <Avatar name={s.name} color={s.color} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {s.name}
                    {s.uid === room.hostUid && <Crown size={14} className="text-lamp" aria-label="host" />}
                    {s.isBot && <span className="chip !py-0 text-[0.65rem]">bot</span>}
                    {s.uid === uid && <span className="chip !py-0 text-[0.65rem]">you</span>}
                  </div>
                  <div className="text-xs text-mist">Rating {s.rating}</div>
                </div>
                {s.uid === uid && room.status === 'open' ? (
                  <div className="flex items-center gap-1" role="radiogroup" aria-label="Your color">
                    {PLAYER_COLORS.map((c) => {
                      const taken = room.seats.some((o) => o.color === c && o.uid !== uid);
                      return (
                        <button
                          key={c}
                          aria-label={c}
                          disabled={taken || busy}
                          onClick={() => run(() => backend.updateSeat(room.id, { color: c }))}
                          className={`h-6 w-6 rounded-full border-2 transition ${s.color === c ? 'scale-110 border-white' : 'border-transparent'} ${taken ? 'opacity-20' : 'hover:scale-110'}`}
                          style={{ background: PLAYER_HEX[c] }}
                        />
                      );
                    })}
                  </div>
                ) : null}
                {s.uid !== room.hostUid && (
                  <span className={`chip ${s.ready ? 'text-emerald-300' : 'text-mist'}`}>{s.ready ? 'Ready' : 'Not ready'}</span>
                )}
                {isHost && s.uid !== uid && room.status === 'open' && (
                  <button className="rounded-lg p-1.5 text-mist hover:bg-white/10 hover:text-ember" onClick={() => run(() => backend.removeSeat(room.id, s.uid))} aria-label={`Remove ${s.name}`}>
                    <X size={16} />
                  </button>
                )}
              </li>
            ))}
            {Array.from({ length: Math.max(0, room.settings.maxPlayers - room.seats.length) }).map((_, i) => (
              <li key={`empty${i}`} className="rounded-xl border border-dashed border-white/10 p-3 text-center text-sm text-mist">
                Empty seat — share the code <span className="font-mono">{room.id}</span>
              </li>
            ))}
          </ul>

          {room.status === 'open' && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {seated && !isHost && me && (
                <button className={`btn ${me.ready ? 'btn-ghost' : 'btn-sea'}`} disabled={busy} onClick={() => run(() => backend.updateSeat(room.id, { ready: !me.ready }))} data-testid="ready-toggle">
                  <Check size={16} /> {me.ready ? 'Not ready' : 'I’m ready'}
                </button>
              )}
              {isHost && (
                <button
                  className="btn btn-lamp !px-6 !py-2.5"
                  disabled={busy || room.seats.length < 2 || !allReady}
                  onClick={() =>
                    run(async () => {
                      const gameId = await backend.startGame(room.id);
                      navigate(`/game/${gameId}`);
                    })
                  }
                  data-testid="start-game"
                >
                  <Play size={16} /> Light the Lamp — start
                </button>
              )}
              {isHost && room.seats.length < 2 && <span className="text-sm text-mist">Seat another house or a bot to begin.</span>}
              {isHost && room.seats.length >= 2 && !allReady && <span className="text-sm text-mist">Waiting for everyone to be ready…</span>}
              {seated && (
                <button
                  className="btn btn-danger ml-auto"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await backend.leaveRoom(room.id);
                      navigate('/home');
                    })
                  }
                >
                  <LogOut size={15} /> Leave table
                </button>
              )}
            </div>
          )}
        </section>

        {isHost && room.status === 'open' && (
          <section className="panel p-5">
            <h2 className="mb-3 font-display text-xl font-bold">Table settings</h2>
            <SettingsFields value={room.settings} onChange={(s) => run(() => backend.updateRoomSettings(room.id, s))} disabled={busy} />
          </section>
        )}
        {!isHost && profile && room.status === 'open' && <p className="text-sm text-mist">The host sets the table. When everyone is ready, they will light the Lamp.</p>}
      </div>

      <aside className="panel flex h-[70vh] min-h-[420px] flex-col p-4 lg:sticky lg:top-20">
        <h2 className="mb-2 font-display text-lg font-bold">Table talk</h2>
        <Chat roomId={room.id} colors={colors} className="flex-1" canChat={member} />
      </aside>
    </div>
  );
};
