import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Crown, Pencil, UserMinus, UserPlus } from 'lucide-react';
import { ratingTitle } from '@tidewheel/engine';
import { backend, useFriends, useHistory, usePresence, useProfile, useSession } from '../backend';
import { PLAYER_HEX } from '../components/art';
import { Avatar, Modal, Spinner, timeAgo, useAction, Form } from '../components/ui';

export const ProfilePage: React.FC = () => {
  const { uid: id = '' } = useParams();
  const profile = useProfile(id);
  const history = useHistory(id);
  const { uid, email } = useSession();
  const { friends, outgoing, incoming } = useFriends();
  const presence = usePresence(id ? [id] : []);
  const [run, busy] = useAction();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');

  if (profile === undefined) return <Spinner />;
  if (profile === null) return <div className="p-10 text-center text-mist">No such captain.</div>;

  const isMe = uid === id;
  const isFriend = friends.some((f) => f.uid === id);
  const pending = outgoing.some((r) => r.toUid === id);
  const incomingReq = incoming.some((r) => r.fromUid === id);
  const ratedHistory = history.filter((h) => h.ranked).slice().reverse();
  const points = ratedHistory.map((h) => h.players.find((p) => p.uid === id)?.ratingAfter ?? profile.rating);
  const series = [ratedHistory.length ? ratedHistory[0].players.find((p) => p.uid === id)?.ratingBefore ?? 1200 : profile.rating, ...points];
  const min = Math.min(...series) - 20;
  const max = Math.max(...series) + 20;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 py-8">
      <div className="panel flex flex-wrap items-center gap-5 p-6">
        <Avatar name={profile.displayName} size={72} online={presence[id]?.online} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-black">{profile.displayName}</h1>
          <div className="mt-1 flex flex-wrap gap-2 text-sm">
            <span className="chip text-lampglow">
              <Crown size={12} /> {ratingTitle(profile.rating)}
            </span>
            {profile.isGuest && <span className="chip text-sky-200">Guest</span>}
            <span className="chip">Joined {new Date(profile.createdAt).toLocaleDateString()}</span>
            {isMe && email && <span className="chip">{email}</span>}
          </div>
          {profile.bio && <p className="mt-2 max-w-xl text-sm text-foam/80">{profile.bio}</p>}
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            ['Rating', profile.rating],
            ['Games', profile.gamesPlayed],
            ['Wins', profile.wins],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-black/25 px-4 py-2">
              <div className="font-display text-2xl font-black text-lampglow">{v}</div>
              <div className="text-xs text-mist">{k}</div>
            </div>
          ))}
        </div>
        <div className="flex w-full justify-end gap-2">
          {isMe ? (
            <button
              className="btn btn-ghost"
              onClick={() => {
                setName(profile.displayName);
                setBio(profile.bio ?? '');
                setEditing(true);
              }}
            >
              <Pencil size={15} /> Edit profile
            </button>
          ) : isFriend ? (
            <button className="btn btn-danger" disabled={busy} onClick={() => run(() => backend.removeFriend(id), 'Friend removed')}>
              <UserMinus size={15} /> Remove friend
            </button>
          ) : incomingReq ? (
            <button className="btn btn-lamp" disabled={busy} onClick={() => run(() => backend.respondFriendRequest(id, true), 'You are now friends')}>
              <UserPlus size={15} /> Accept friend request
            </button>
          ) : (
            <button className="btn btn-lamp" disabled={busy || pending} onClick={() => run(() => backend.sendFriendRequest(id), 'Friend request sent')} data-testid="add-friend">
              <UserPlus size={15} /> {pending ? 'Request sent' : 'Add friend'}
            </button>
          )}
        </div>
      </div>

      {series.length > 1 && (
        <div className="panel mt-6 p-5">
          <h2 className="font-display text-lg font-bold">Rating history</h2>
          <svg viewBox="0 0 600 140" className="mt-3 w-full" role="img" aria-label="Rating over time">
            <polyline
              fill="none"
              stroke="#f4b942"
              strokeWidth="2.5"
              points={series.map((v, i) => `${(i / Math.max(1, series.length - 1)) * 580 + 10},${130 - ((v - min) / (max - min)) * 120}`).join(' ')}
            />
            {series.map((v, i) => (
              <circle key={i} cx={(i / Math.max(1, series.length - 1)) * 580 + 10} cy={130 - ((v - min) / (max - min)) * 120} r="3.5" fill="#ffd77a">
                <title>{v}</title>
              </circle>
            ))}
          </svg>
        </div>
      )}

      <div className="panel mt-6 p-5">
        <h2 className="font-display text-lg font-bold">Recent games</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-mist">No finished games yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/5" data-testid="history">
            {history.map((h) => {
              const row = h.players.find((p) => p.uid === id);
              const delta = row?.ratingAfter !== undefined && row.ratingBefore !== undefined ? row.ratingAfter - row.ratingBefore : null;
              return (
                <li key={h.gameId} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                  <span className={`w-10 font-display text-lg font-black ${row?.rank === 1 ? 'text-lamp' : 'text-mist'}`}>#{row?.rank}</span>
                  <span className="min-w-0 flex-1">
                    {h.players.map((p) => (
                      <span key={p.uid} className="mr-2 whitespace-nowrap">
                        <span className="font-semibold" style={{ color: PLAYER_HEX[p.color] }}>
                          {p.name}
                        </span>{' '}
                        <span className="text-mist">{p.score}</span>
                      </span>
                    ))}
                  </span>
                  <span className="text-xs text-mist">{timeAgo(h.finishedAt)}</span>
                  <span className={`w-14 text-right font-semibold ${delta === null ? 'text-mist' : delta >= 0 ? 'text-emerald-300' : 'text-ember'}`}>
                    {delta === null ? 'casual' : `${delta >= 0 ? '+' : ''}${delta}`}
                  </span>
                  <Link to={`/game/${h.gameId}`} className="text-xs text-lamp hover:underline">
                    view
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit profile">
        <Form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await backend.updateProfile({ displayName: name, bio });
              setEditing(false);
            }, 'Profile saved');
          }}
        >
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-mist">Captain’s name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-mist">Bio</span>
            <textarea className="input min-h-20" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} />
          </label>
          <button className="btn btn-lamp w-full" disabled={busy}>
            Save
          </button>
        </Form>
      </Modal>
    </div>
  );
};
