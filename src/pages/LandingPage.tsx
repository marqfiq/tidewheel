import React, { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Anchor, Compass, Lamp, RefreshCw, Swords, Users } from 'lucide-react';
import { applyCommand, createGame, decideBotCommand, waitingOn, type GameState } from '@tidewheel/engine';
import { backend, errorText, useSession } from '../backend';
import { Wheel } from '../components/Wheel';
import { toast, Form } from '../components/ui';

function newDemo(): GameState {
  let s = createGame({
    id: 'demo',
    seed: Math.floor(Math.random() * 1e9),
    now: Date.now(),
    players: [
      { uid: 'a', name: 'Coral House', color: 'coral', isBot: true },
      { uid: 'b', name: 'Teal House', color: 'teal', isBot: true },
      { uid: 'c', name: 'Amber House', color: 'amber', isBot: true },
    ],
  });
  for (let i = 0; i < 40 && s.phase !== 'lamp'; i++) {
    const u = waitingOn(s)[0];
    s = applyCommand(s, u, decideBotCommand(s, u), Date.now());
  }
  return s;
}

/** A self-playing board: the beam swings every couple of seconds and the rings turn each round. */
export const DemoWheel: React.FC<{ className?: string }> = ({ className }) => {
  const [game, setGame] = useState<GameState>(() => newDemo());
  useEffect(() => {
    const t = setInterval(() => {
      setGame((g) => {
        let s = g;
        if (s.phase === 'finished') return newDemo();
        try {
          for (let i = 0; i < 12; i++) {
            const u = waitingOn(s)[0];
            if (!u) break;
            const cmd = decideBotCommand(s, u);
            s = applyCommand(s, u, cmd, Date.now());
            if (cmd.type === 'swing') break;
          }
        } catch {
          return newDemo(); // a decorative board should never take the page down
        }
        return s;
      });
    }, 2000);
    return () => clearInterval(t);
  }, []);
  return <Wheel view={game} className={className} />;
};

export const LandingPage: React.FC = () => {
  const { status } = useSession();
  const [params] = useSearchParams();
  const redirect = params.get('redirect') || '/home';
  const [tab, setTab] = useState<'guest' | 'signin' | 'signup'>('guest');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (status === 'signedIn') return <Navigate to={redirect} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (tab === 'guest') await backend.signInGuest(name.trim());
      else if (tab === 'signin') await backend.signIn(email, password);
      else await backend.signUp(email, password, name.trim());
      // Stay busy: the <Navigate> above takes over once the session reports signedIn.
    } catch (err) {
      toast(errorText(err), 'error');
      setBusy(false);
    }
  };

  return (
    <div className="flex-1">
      <section className="relative mx-auto grid max-w-[1300px] items-center gap-10 px-5 py-10 lg:grid-cols-[1.15fr_1fr] lg:py-16">
        <div className="relative order-2 lg:order-1">
          <div className="pointer-events-none absolute inset-0 -z-10 rounded-full bg-[radial-gradient(circle,rgba(244,185,66,0.18),transparent_60%)] blur-2xl" />
          <DemoWheel className="mx-auto w-full max-w-[620px] drop-shadow-[0_30px_60px_rgba(0,0,0,0.6)]" />
        </div>
        <div className="order-1 lg:order-2">
          <div className="chip mb-4 text-lampglow">A live multiplayer board game · 2–4 players · 40–60 min</div>
          <h1 className="font-display text-5xl font-black leading-[1.02] sm:text-6xl">
            Tidewheel
            <span className="mt-2 block text-2xl font-bold text-lampglow sm:text-3xl">Lanterns of the Turning Sea</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-foam/80">
            Three rings of islands drift around a great lighthouse, each turning at its own pace. Swing the beam to wake the islands, found harbors as the rings align, pull the currents against your rivals — and become the greatest house before the third watch ends.
          </p>

          <Form onSubmit={submit} className="panel mt-7 max-w-md p-5" data-testid="auth-panel">
            <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1 text-sm font-semibold">
              {(
                [
                  ['guest', 'Play as guest'],
                  ['signin', 'Sign in'],
                  ['signup', 'Create account'],
                ] as const
              ).map(([k, label]) => (
                <button type="button" key={k} onClick={() => setTab(k)} className={`rounded-lg py-2 transition ${tab === k ? 'bg-lamp text-[#2a1a04]' : 'text-mist hover:text-foam'}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="space-y-3">
              {tab !== 'signin' && (
                <input className="input" placeholder={tab === 'guest' ? 'Your captain’s name (optional)' : 'Captain’s name'} value={name} onChange={(e) => setName(e.target.value)} maxLength={24} required={tab === 'signup'} aria-label="Display name" />
              )}
              {tab !== 'guest' && (
                <>
                  <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required aria-label="Email" autoComplete="email" />
                  <input className="input" type="password" placeholder="Password (6+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} aria-label="Password" autoComplete={tab === 'signup' ? 'new-password' : 'current-password'} />
                </>
              )}
              <button className="btn btn-lamp w-full !py-3 text-base" disabled={busy} type="submit">
                {tab === 'guest' ? 'Set sail as a guest' : tab === 'signin' ? 'Sign in' : 'Create account'}
              </button>
              <p className="text-center text-xs text-mist">
                {tab === 'guest' ? 'Guests can play, chat and climb the ladder. Save your progress later by adding an email.' : tab === 'signup' ? 'Your rating, friends and history follow you everywhere.' : 'Welcome back, captain.'}
              </p>
            </div>
          </Form>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1300px] gap-4 px-5 pb-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          [RefreshCw, 'The board turns', 'Three rings rotate at different speeds every round. Neighbours change, ports drift in and out of reach — timing is everything.'],
          [Lamp, 'You steer the light', 'No dice. The active player swings the twin beams 1–3 hours; every harbor they touch produces — for everyone.'],
          [Swords, 'Pull the current', 'Spend coins to turn a ring right now: line up your delivery, or break a rival’s perfect alignment.'],
          [Compass, 'Three watches', 'New charters each era and a majority Reckoning at every watch’s end give the game a clear opening, middle and finale.'],
        ].map(([Icon, title, text]) => {
          const I = Icon as typeof Lamp;
          return (
            <div key={title as string} className="panel p-5">
              <I className="text-lamp" size={22} />
              <h3 className="mt-2 font-display text-lg font-bold">{title as string}</h3>
              <p className="mt-1 text-sm leading-relaxed text-foam/75">{text as string}</p>
            </div>
          );
        })}
      </section>

      <section className="mx-auto max-w-[1300px] px-5 pb-16">
        <div className="panel grid gap-6 p-6 md:grid-cols-3">
          {[
            [Anchor, 'Create a table', 'Pick 2–4 seats, ranked or casual, a turn timer, and share the six-letter code or link.'],
            [Users, 'Invite & chat', 'Invite friends or guests, fill empty seats with bots, and talk across the table in real time.'],
            [Compass, 'Climb the ladder', 'Ranked games move your Elo. Win, and rise from Deckhand to Lord of the Lamp.'],
          ].map(([Icon, title, text], i) => {
            const I = Icon as typeof Lamp;
            return (
              <div key={title as string} className="flex gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lamp/15 font-display text-lg font-black text-lamp">{i + 1}</div>
                <div>
                  <h3 className="flex items-center gap-1.5 font-display font-bold">
                    <I size={16} className="text-mist" /> {title as string}
                  </h3>
                  <p className="mt-1 text-sm text-foam/75">{text as string}</p>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-6 text-center text-sm text-mist">
          New to the Turning Sea? <Link to="/rules" className="font-semibold text-lamp hover:underline">Read the rules</Link> — it takes five minutes.
        </p>
      </section>
    </div>
  );
};
