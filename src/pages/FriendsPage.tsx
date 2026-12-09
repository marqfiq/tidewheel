import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Search, UserPlus, X } from 'lucide-react';
import type { UserProfile } from '@tidewheel/engine';
import { backend, useFriends, usePresence, useSession } from '../backend';
import { Avatar, timeAgo, useAction, Form } from '../components/ui';

export const FriendsPage: React.FC = () => {
  const { uid } = useSession();
  const { friends, incoming, outgoing } = useFriends();
  const presence = usePresence(friends.map((f) => f.uid));
  const [run, busy] = useAction();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<UserProfile[] | null>(null);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => setResults(await backend.searchUsers(q)));
  };

  return (
    <div className="mx-auto grid w-full max-w-[1100px] gap-6 px-5 py-8 md:grid-cols-[1.2fr_1fr]">
      <div className="space-y-6">
        <section className="panel p-5">
          <h1 className="font-display text-2xl font-black">Friends</h1>
          {friends.length === 0 ? (
            <p className="mt-2 text-sm text-mist">No friends yet. Search for captains by name.</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/5" data-testid="friends-list">
              {[...friends]
                .sort((a, b) => Number(Boolean(presence[b.uid]?.online)) - Number(Boolean(presence[a.uid]?.online)))
                .map((f) => (
                  <li key={f.uid} className="flex items-center gap-3 py-2.5">
                    <Avatar name={f.name} online={Boolean(presence[f.uid]?.online)} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/u/${f.uid}`} className="font-semibold hover:underline">
                        {f.name}
                      </Link>
                      <div className="text-xs text-mist">{presence[f.uid]?.online ? 'Online now' : presence[f.uid]?.lastSeen ? `Seen ${timeAgo(presence[f.uid].lastSeen)}` : 'Offline'}</div>
                    </div>
                    <button className="text-xs text-mist hover:text-ember" disabled={busy} onClick={() => run(() => backend.removeFriend(f.uid))}>
                      Remove
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="panel p-5">
          <h2 className="font-display text-xl font-bold">Find captains</h2>
          <Form onSubmit={search} className="mt-3 flex gap-2">
            <input className="input" placeholder="Search by name…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search players" />
            <button className="btn btn-ghost" disabled={busy || q.trim().length < 2}>
              <Search size={16} />
            </button>
          </Form>
          {results && (
            <ul className="mt-3 divide-y divide-white/5" data-testid="search-results">
              {results.length === 0 && <li className="py-2 text-sm text-mist">Nobody by that name.</li>}
              {results.map((u) => {
                const isFriend = friends.some((f) => f.uid === u.uid);
                const sent = outgoing.some((r) => r.toUid === u.uid);
                return (
                  <li key={u.uid} className="flex items-center gap-3 py-2.5">
                    <Avatar name={u.displayName} size={30} />
                    <Link to={`/u/${u.uid}`} className="flex-1 font-medium hover:underline">
                      {u.displayName} <span className="text-xs text-mist">· {u.rating}</span>
                    </Link>
                    {u.uid !== uid && (
                      <button className="btn btn-ghost !py-1 text-xs" disabled={busy || isFriend || sent} onClick={() => run(() => backend.sendFriendRequest(u.uid), 'Friend request sent')}>
                        <UserPlus size={13} /> {isFriend ? 'Friends' : sent ? 'Sent' : 'Add'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="space-y-6">
        <section className="panel p-5">
          <h2 className="font-display text-xl font-bold">Requests</h2>
          {incoming.length === 0 && <p className="mt-2 text-sm text-mist">No pending requests.</p>}
          <ul className="mt-2 space-y-2" data-testid="incoming-requests">
            {incoming.map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-lg bg-black/25 p-2.5">
                <Avatar name={r.fromName} size={28} />
                <span className="flex-1 text-sm font-semibold">{r.fromName}</span>
                <button className="btn btn-sea !px-2 !py-1" disabled={busy} onClick={() => run(() => backend.respondFriendRequest(r.fromUid, true), 'You are now friends')} aria-label="Accept">
                  <Check size={14} />
                </button>
                <button className="btn btn-ghost !px-2 !py-1" disabled={busy} onClick={() => run(() => backend.respondFriendRequest(r.fromUid, false))} aria-label="Decline">
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel p-5">
          <h2 className="font-display text-xl font-bold">Sent</h2>
          {outgoing.length === 0 && <p className="mt-2 text-sm text-mist">Nothing outstanding.</p>}
          <ul className="mt-2 space-y-2">
            {outgoing.map((r) => (
              <li key={r.id} className="flex items-center gap-2 text-sm">
                <span className="flex-1">{r.toName}</span>
                <button className="text-xs text-mist hover:text-ember" onClick={() => run(() => backend.cancelFriendRequest(r.toUid))}>
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
