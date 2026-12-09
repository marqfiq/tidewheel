import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, Clock, Crown, DoorOpen, Plus, Trophy } from 'lucide-react';
import { ratingTitle, type RoomSettings } from '@tidewheel/engine';
import { backend, useFriends, useLeaderboard, useMyRooms, useOpenRooms, usePresence, useSession } from '../backend';
import { Avatar, Modal, useAction, Form } from '../components/ui';

export const SettingsFields: React.FC<{ value: RoomSettings; onChange: (s: RoomSettings) => void; disabled?: boolean }> = ({ value, onChange, disabled }) => (
  <div className="grid grid-cols-2 gap-3 text-sm">
    <label className="space-y-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-mist">Seats</span>
      <select className="input" disabled={disabled} value={value.maxPlayers} onChange={(e) => onChange({ ...value, maxPlayers: Number(e.target.value) })}>
        {[2, 3, 4].map((n) => (
          <option key={n} value={n}>
            {n} players
          </option>
        ))}
      </select>
    </label>
    <label className="space-y-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-mist">Length</span>
      <select className="input" disabled={disabled} value={value.rounds} onChange={(e) => onChange({ ...value, rounds: Number(e.target.value) as 6 | 9 })}>
        <option value={9}>Standard · 9 rounds</option>
        <option value={6}>Quick · 6 rounds</option>
      </select>
    </label>
    <label className="space-y-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-mist">Turn timer</span>
      <select className="input" disabled={disabled} value={value.turnTimerSec} onChange={(e) => onChange({ ...value, turnTimerSec: Number(e.target.value) })}>
        <option value={0}>Off (casual)</option>
        <option value={60}>60 seconds</option>
        <option value={90}>90 seconds</option>
        <option value={120}>2 minutes</option>
        <option value={180}>3 minutes</option>
        <option value={300}>5 minutes</option>
      </select>
    </label>
    <label className="space-y-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-mist">Visibility</span>
      <select className="input" disabled={disabled} value={value.visibility} onChange={(e) => onChange({ ...value, visibility: e.target.value as 'public' | 'private' })}>
        <option value="public">Public — listed</option>
        <option value="private">Private — code only</option>
      </select>
    </label>
    <label className="col-span-2 flex items-center gap-2 rounded-lg bg-black/20 p-2.5">
      <input type="checkbox" disabled={disabled} checked={value.ranked} onChange={(e) => onChange({ ...value, ranked: e.target.checked })} className="h-4 w-4 accent-amber-400" />
      <span>
        <span className="font-semibold">Ranked</span> <span className="text-mist">— results move everyone’s Elo (tables with bots are always unrated)</span>
      </span>
    </label>
  </div>
);

export const HomePage: React.FC = () => {
  const { profile } = useSession();
  const myRooms = useMyRooms();
  const openRooms = useOpenRooms();
  const leaders = useLeaderboard();
  const { friends } = useFriends();
  const presence = usePresence(friends.map((f) => f.uid));
  const navigate = useNavigate();
  const [run, busy] = useAction();
  const [code, setCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [settings, setSettings] = useState<RoomSettings>({ maxPlayers: 4, rounds: 9, ranked: true, turnTimerSec: 0, visibility: 'public' });
  const [tableName, setTableName] = useState('');
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (!profile) return null;

  const create = () =>
    run(async () => {
      const id = await backend.createRoom(settings, tableName);
      navigate(`/room/${id}`);
    });

  const quickBots = () =>
    run(async () => {
      const id = await backend.createRoom({ maxPlayers: 3, rounds: 9, ranked: false, turnTimerSec: 0, visibility: 'private' }, `${profile.displayName} vs the Bots`);
      await backend.addBot(id);
      await backend.addBot(id);
      navigate(`/room/${id}`);
    });

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const id = code.trim().toUpperCase();
    if (!id) return;
    run(async () => {
      await backend.joinRoom(id);
      navigate(`/room/${id}`);
    });
  };

  const onlineFriends = friends.filter((f) => presence[f.uid]?.online);

  return (
    <div className="mx-auto w-full max-w-[1300px] px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-sm text-mist">Welcome to the harbor,</div>
          <h1 className="font-display text-4xl font-black">{profile.displayName}</h1>
          <div className="mt-1 flex flex-wrap gap-2 text-sm">
            <span className="chip text-lampglow">
              <Crown size={12} /> {ratingTitle(profile.rating)} · {profile.rating}
            </span>
            <span className="chip">{profile.gamesPlayed} games</span>
            <span className="chip">{profile.wins} wins</span>
            {profile.isGuest && <span className="chip text-sky-200">Guest</span>}
          </div>
        </div>
        {profile.isGuest && (
          <button className="btn btn-ghost" onClick={() => setUpgradeOpen(true)}>
            Save your progress with an email
          </button>
        )}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <button className="panel group flex flex-col items-start gap-2 p-5 text-left transition hover:border-lamp/50" onClick={() => setCreating(true)} data-testid="create-table">
              <Plus className="text-lamp" />
              <span className="font-display text-lg font-bold">Create a table</span>
              <span className="text-sm text-mist">Invite friends or share a link.</span>
            </button>
            <button className="panel flex flex-col items-start gap-2 p-5 text-left transition hover:border-lamp/50" onClick={quickBots} disabled={busy} data-testid="quick-bots">
              <Bot className="text-seaglass" />
              <span className="font-display text-lg font-bold">Practice vs bots</span>
              <span className="text-sm text-mist">A 3-player table with two autopilots.</span>
            </button>
            <Form className="panel flex flex-col gap-2 p-5" onSubmit={join}>
              <DoorOpen className="text-sky-300" />
              <span className="font-display text-lg font-bold">Join by code</span>
              <div className="flex gap-2">
                <input className="input !py-1.5 font-mono uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC123" maxLength={6} aria-label="Room code" />
                <button className="btn btn-ghost !px-3" disabled={busy}>
                  Go
                </button>
              </div>
            </Form>
          </div>

          <section className="panel p-5">
            <h2 className="font-display text-xl font-bold">Your tables</h2>
            {myRooms.length === 0 ? (
              <p className="mt-2 text-sm text-mist">You are not seated anywhere yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/5">
                {myRooms.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{r.name}</div>
                      <div className="text-xs text-mist">
                        {r.seats.map((s) => s.name).join(' · ')} · code <span className="font-mono">{r.id}</span>
                      </div>
                    </div>
                    {r.status === 'playing' && r.gameId ? (
                      <Link to={`/game/${r.gameId}`} className="btn btn-lamp !py-1.5">
                        Resume game
                      </Link>
                    ) : (
                      <Link to={`/room/${r.id}`} className="btn btn-ghost !py-1.5">
                        Open lobby
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel p-5">
            <h2 className="font-display text-xl font-bold">Open tables</h2>
            {openRooms.length === 0 ? (
              <p className="mt-2 text-sm text-mist">No public tables right now — create one and others can join.</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/5" data-testid="open-rooms">
                {openRooms.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{r.name}</div>
                      <div className="flex flex-wrap gap-1.5 text-xs text-mist">
                        <span>
                          {r.seats.length}/{r.settings.maxPlayers} seated
                        </span>
                        <span>· {r.settings.rounds === 6 ? 'Quick' : 'Standard'}</span>
                        {r.settings.ranked && <span className="text-lampglow">· Ranked</span>}
                        {r.settings.turnTimerSec > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            · <Clock size={11} /> {r.settings.turnTimerSec}s
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      className="btn btn-ghost !py-1.5"
                      disabled={busy || r.seats.length >= r.settings.maxPlayers}
                      onClick={() =>
                        run(async () => {
                          await backend.joinRoom(r.id);
                          navigate(`/room/${r.id}`);
                        })
                      }
                    >
                      {r.seats.some((s) => s.uid === profile.uid) ? 'Open' : 'Join'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Friends online</h2>
              <Link to="/friends" className="text-sm text-lamp hover:underline">
                Manage
              </Link>
            </div>
            {friends.length === 0 ? (
              <p className="mt-2 text-sm text-mist">Find captains on the Friends page or the leaderboard.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {[...onlineFriends, ...friends.filter((f) => !presence[f.uid]?.online)].slice(0, 8).map((f) => (
                  <li key={f.uid} className="flex items-center gap-2">
                    <Avatar name={f.name} size={28} online={Boolean(presence[f.uid]?.online)} />
                    <Link to={`/u/${f.uid}`} className="text-sm font-medium hover:underline">
                      {f.name}
                    </Link>
                    <span className="ml-auto text-xs text-mist">{presence[f.uid]?.online ? 'online' : 'away'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold">
                <Trophy size={18} className="text-lamp" /> Top captains
              </h2>
              <Link to="/leaderboard" className="text-sm text-lamp hover:underline">
                All
              </Link>
            </div>
            {leaders.length === 0 ? (
              <p className="mt-2 text-sm text-mist">No ranked games yet. Be the first on the board.</p>
            ) : (
              <ol className="mt-3 space-y-2">
                {leaders.slice(0, 6).map((u, i) => (
                  <li key={u.uid} className="flex items-center gap-2 text-sm">
                    <span className="w-5 text-right font-display font-bold text-mist">{i + 1}</span>
                    <Avatar name={u.displayName} size={26} />
                    <Link to={`/u/${u.uid}`} className="font-medium hover:underline">
                      {u.displayName}
                    </Link>
                    <span className="ml-auto font-semibold text-lampglow">{u.rating}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} title="Create a table">
        <div className="space-y-4">
          <input className="input" placeholder={`${profile.displayName}'s table`} value={tableName} onChange={(e) => setTableName(e.target.value)} maxLength={40} aria-label="Table name" />
          <SettingsFields value={settings} onChange={setSettings} />
          <button className="btn btn-lamp w-full" onClick={create} disabled={busy} data-testid="confirm-create">
            Open the table
          </button>
        </div>
      </Modal>

      <Modal open={upgradeOpen} onClose={() => setUpgradeOpen(false)} title="Save your progress">
        <Form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await backend.upgradeGuest(email, password);
              setUpgradeOpen(false);
            }, 'Account saved. Welcome aboard!');
          }}
        >
          <p className="text-sm text-mist">Add an email and password to keep your rating, friends and history on any device.</p>
          <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="input" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
          <button className="btn btn-lamp w-full" disabled={busy}>
            Save account
          </button>
        </Form>
      </Modal>
    </div>
  );
};
