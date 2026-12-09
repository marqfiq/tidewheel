import React from 'react';
import type { Good, PlayerColor } from '@tidewheel/engine';

export const PLAYER_HEX: Record<PlayerColor, string> = {
  coral: '#ff6b5a',
  teal: '#2ec4b6',
  amber: '#ffb627',
  violet: '#9b7bff',
  jade: '#5fd068',
  rose: '#ff7eb6',
};

export const GOOD_HEX: Record<Good, string> = {
  kelp: '#4caf6a',
  timber: '#b07a45',
  salt: '#e8e4da',
  pearl: '#f2c6d6',
  glass: '#6fe0f0',
};

export const TERRAIN_FILL: Record<string, [string, string]> = {
  kelp: ['#2f7d4a', '#1a4d33'],
  timber: ['#8b5e34', '#5a3a1f'],
  salt: ['#cfc9bb', '#8f8a7d'],
  pearl: ['#d99ab3', '#8a5670'],
  glass: ['#4fc3d6', '#1d6f82'],
  shoal: ['#0e2340', '#0a1a30'],
};

export const TERRAIN_LABEL: Record<string, string> = {
  kelp: 'Kelp Forest',
  timber: 'Driftwood Isle',
  salt: 'Salt Flat',
  pearl: 'Pearl Bed',
  glass: 'Glass Reef',
  shoal: 'Shoal',
};

/** Good glyph drawn in a 24×24 box centred on (0,0) when `inSvg`, else as a standalone svg. */
export function GoodGlyph({ good, size = 24 }: { good: Good; size?: number }): React.ReactElement {
  const s = size / 24;
  return <g transform={`scale(${s}) translate(-12 -12)`}>{GLYPHS[good]}</g>;
}

const GLYPHS: Record<Good, React.ReactElement> = {
  kelp: (
    <g fill="none" strokeLinecap="round">
      <path d="M8 22 C6 16 11 13 8 7 C7 5 8 3 9 2" stroke="#7ee08f" strokeWidth="2.2" />
      <path d="M13 22 C15 16 10 12 14 7 C15 5 15 4 14 2" stroke="#4caf6a" strokeWidth="2.2" />
      <path d="M17 22 C18 18 15 16 18 12" stroke="#2f8a50" strokeWidth="2" />
      <ellipse cx="9.5" cy="10" rx="2" ry="1" fill="#7ee08f" transform="rotate(-30 9.5 10)" />
      <ellipse cx="13" cy="15" rx="2" ry="1" fill="#4caf6a" transform="rotate(25 13 15)" />
    </g>
  ),
  timber: (
    <g>
      <rect x="3" y="8" width="16" height="9" rx="2" fill="#a46d3d" />
      <rect x="3" y="8" width="16" height="2.2" rx="1" fill="#c48a52" opacity=".7" />
      <ellipse cx="19" cy="12.5" rx="3" ry="4.5" fill="#e0b27a" />
      <ellipse cx="19" cy="12.5" rx="1.7" ry="2.7" fill="none" stroke="#a46d3d" strokeWidth=".8" />
      <circle cx="19" cy="12.5" r=".6" fill="#a46d3d" />
    </g>
  ),
  salt: (
    <g>
      <path d="M12 3 L19 7 L19 15 L12 19 L5 15 L5 7 Z" fill="#f4f1ea" />
      <path d="M12 3 L19 7 L12 11 L5 7 Z" fill="#ffffff" />
      <path d="M12 11 L19 7 L19 15 L12 19 Z" fill="#cfc9bb" />
      <path d="M4 20 h16" stroke="#e8e4da" strokeWidth="1.6" strokeLinecap="round" opacity=".6" />
    </g>
  ),
  pearl: (
    <g>
      <defs>
        <radialGradient id="pearlG" cx="35%" cy="35%" r="70%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".45" stopColor="#f8dbe6" />
          <stop offset="1" stopColor="#b97a95" />
        </radialGradient>
      </defs>
      <path d="M3 16 Q12 23 21 16 Q12 19 3 16 Z" fill="#8a5670" opacity=".8" />
      <circle cx="12" cy="11" r="7" fill="url(#pearlG)" />
      <circle cx="9.5" cy="8.5" r="1.6" fill="#fff" opacity=".9" />
    </g>
  ),
  glass: (
    <g>
      <path d="M12 1.5 L14.5 9.5 L22.5 12 L14.5 14.5 L12 22.5 L9.5 14.5 L1.5 12 L9.5 9.5 Z" fill="#6fe0f0" />
      <path d="M12 1.5 L14.5 9.5 L12 12 Z M22.5 12 L14.5 14.5 L12 12 Z" fill="#c9f6fc" />
      <circle cx="12" cy="12" r="2.4" fill="#ffffff" opacity=".85" />
    </g>
  ),
};

export function GoodIcon({ good, size = 20, className = '' }: { good: Good; size?: number; className?: string }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" className={className} aria-label={good} role="img">
      <GoodGlyph good={good} />
    </svg>
  );
}

export function CoinIcon({ size = 18 }: { size?: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="coins" role="img">
      <circle cx="12" cy="12" r="10" fill="#d9952a" />
      <circle cx="12" cy="12" r="8.2" fill="#f4b942" />
      <circle cx="12" cy="12" r="5.2" fill="none" stroke="#a86d14" strokeWidth="1.3" />
      <path d="M12 8.5 v7 M9.5 12 h5" stroke="#a86d14" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function VpIcon({ size = 18 }: { size?: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="victory points" role="img">
      <path d="M12 2 L14.9 8.6 L22 9.3 L16.6 14 L18.2 21 L12 17.3 L5.8 21 L7.4 14 L2 9.3 L9.1 8.6 Z" fill="#ffd77a" stroke="#c98a1f" strokeWidth="1" />
    </svg>
  );
}

export function LampLogo({ size = 40 }: { size?: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <radialGradient id="logoGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ffd77a" />
          <stop offset="1" stopColor="#f4b942" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="#07101f" stroke="#1b3558" strokeWidth="2" />
      <circle cx="32" cy="32" r="24" fill="none" stroke="#1f6f78" strokeWidth="4" strokeDasharray="10 3" />
      <circle cx="32" cy="32" r="15" fill="none" stroke="#2a9d8f" strokeWidth="4" strokeDasharray="7 3" />
      <path d="M32 32 L23 3 A30 30 0 0 1 41 3 Z" fill="#f4b942" opacity=".75" />
      <path d="M32 32 L41 61 A30 30 0 0 1 23 61 Z" fill="#f4b942" opacity=".75" />
      <circle cx="32" cy="32" r="12" fill="url(#logoGlow)" />
      <circle cx="32" cy="32" r="6" fill="#ffd77a" />
    </svg>
  );
}

export function PlayerDot({ color, size = 12, tower = false }: { color: PlayerColor; size?: number; tower?: boolean }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="-6 -6 12 12" aria-hidden>
      {tower ? (
        <path d="M-3.5 5 L-2.5 -3 L0 -5.5 L2.5 -3 L3.5 5 Z" fill={PLAYER_HEX[color]} stroke="#fff" strokeWidth=".8" />
      ) : (
        <circle r="5" fill={PLAYER_HEX[color]} stroke="#fff" strokeWidth=".9" />
      )}
    </svg>
  );
}
