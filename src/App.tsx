import React from 'react';
import { BrowserRouter, MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSession } from './backend';
import { Navbar } from './components/Navbar';
import { Spinner, Toasts } from './components/ui';
import { LandingPage } from './pages/LandingPage';
import { HomePage } from './pages/HomePage';
import { LobbyPage } from './pages/LobbyPage';
import { GamePage } from './pages/GamePage';
import { ProfilePage } from './pages/ProfilePage';
import { FriendsPage } from './pages/FriendsPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { RulesPage } from './pages/RulesPage';

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <Spinner label="Lighting the lamp…" />;
  if (status === 'signedOut') {
    return <Navigate to={`/?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  return <>{children}</>;
};

// Preview builds (VITE_PREVIEW=true) keep routes in memory: sandboxed viewers only allow plain
// #name hashes, never path changes.
const Router: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  import.meta.env.VITE_PREVIEW === 'true' ? <MemoryRouter>{children}</MemoryRouter> : <BrowserRouter>{children}</BrowserRouter>;

export const App: React.FC = () => (
  <Router>
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex flex-1 flex-col">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/rules" element={<RulesPage />} />
          <Route path="/home" element={<RequireAuth><HomePage /></RequireAuth>} />
          <Route path="/room/:roomId" element={<RequireAuth><LobbyPage /></RequireAuth>} />
          <Route path="/game/:gameId" element={<RequireAuth><GamePage /></RequireAuth>} />
          <Route path="/u/:uid" element={<RequireAuth><ProfilePage /></RequireAuth>} />
          <Route path="/friends" element={<RequireAuth><FriendsPage /></RequireAuth>} />
          <Route path="/leaderboard" element={<RequireAuth><LeaderboardPage /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Toasts />
    </div>
  </Router>
);
