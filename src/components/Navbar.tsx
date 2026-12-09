import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, BookOpen, LogOut, Trophy, Users } from 'lucide-react';
import { ratingTitle } from '@tidewheel/engine';
import { backend, useFriends, useNotifications, useSession } from '../backend';
import { LampLogo } from './art';
import { Avatar, timeAgo } from './ui';

export const Navbar: React.FC = () => {
  const { profile } = useSession();
  const notes = useNotifications();
  const { incoming } = useFriends();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const unread = notes.filter((n) => !n.read);

  const openNote = (n: (typeof notes)[number]) => {
    setOpen(false);
    if (!n.read) backend.markNotificationsRead([n.id]).catch(() => undefined);
    if (n.gameId && n.kind !== 'gameOver') navigate(`/game/${n.gameId}`);
    else if (n.roomId && n.kind === 'invite') navigate(`/room/${n.roomId}`);
    else if (n.gameId) navigate(`/game/${n.gameId}`);
    else if (n.kind === 'friendRequest' || n.kind === 'friendAccepted') navigate('/friends');
  };

  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${isActive ? 'bg-white/10 text-foam' : 'text-mist hover:text-foam'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-deep/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-4">
        <Link to={profile ? '/home' : '/'} className="flex items-center gap-2">
          <LampLogo size={30} />
          <span className="font-display text-lg font-black tracking-wide">Tidewheel</span>
        </Link>
        {profile && (
          <nav className="ml-4 hidden items-center gap-1 md:flex">
            <NavLink to="/home" className={link}>
              Harbor
            </NavLink>
            <NavLink to="/friends" className={link}>
              <Users size={15} /> Friends
              {incoming.length > 0 && <span className="rounded-full bg-lamp px-1.5 text-[0.65rem] font-bold text-[#2a1a04]">{incoming.length}</span>}
            </NavLink>
            <NavLink to="/leaderboard" className={link}>
              <Trophy size={15} /> Leaderboard
            </NavLink>
            <NavLink to="/rules" className={link}>
              <BookOpen size={15} /> Rules
            </NavLink>
          </nav>
        )}
        {!profile && (
          <nav className="ml-4 flex items-center gap-1">
            <NavLink to="/rules" className={link}>
              <BookOpen size={15} /> How to play
            </NavLink>
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2">
          {backend.mode === 'local' && (
            <span className="chip hidden text-sky-200 sm:inline-flex" title="No Firebase config found: everything is stored in this browser and shared live between its tabs.">
              Local sandbox
            </span>
          )}
          {profile && (
            <>
              <div className="relative">
                <button className="relative rounded-lg p-2 text-mist hover:bg-white/10 hover:text-foam" onClick={() => setOpen((o) => !o)} aria-label="Notifications" data-testid="notifications-button">
                  <Bell size={18} />
                  {unread.length > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-ember px-1 text-[0.6rem] font-bold text-white">{unread.length}</span>}
                </button>
                {open && (
                  <div className="panel float-in absolute right-0 top-11 w-80 p-2">
                    <div className="flex items-center justify-between px-2 py-1">
                      <span className="text-sm font-semibold">Notifications</span>
                      {unread.length > 0 && (
                        <button className="text-xs text-lamp hover:underline" onClick={() => backend.markNotificationsRead(unread.map((n) => n.id))}>
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="scroll-thin max-h-80 overflow-y-auto">
                      {notes.length === 0 && <div className="p-4 text-center text-sm text-mist">All quiet on the water.</div>}
                      {notes.map((n) => (
                        <button key={n.id} onClick={() => openNote(n)} className={`block w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-white/5 ${n.read ? 'text-mist' : 'text-foam'}`}>
                          {!n.read && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-lamp" />}
                          {n.text}
                          <div className="text-[0.68rem] text-mist">{timeAgo(n.createdAt)}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <Link to={`/u/${profile.uid}`} className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-white/5" data-testid="nav-profile">
                <Avatar name={profile.displayName} size={28} />
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block text-sm font-semibold">{profile.displayName}</span>
                  <span className="block text-[0.68rem] text-mist">
                    {profile.isGuest ? 'Guest' : ratingTitle(profile.rating)} · {profile.rating}
                  </span>
                </span>
              </Link>
              <button
                className="rounded-lg p-2 text-mist hover:bg-white/10 hover:text-foam"
                onClick={async () => {
                  await backend.signOut();
                  navigate('/');
                }}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={17} />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
