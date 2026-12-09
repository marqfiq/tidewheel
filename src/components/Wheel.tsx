import React, { useRef } from 'react';
import { PORTS, RINGS, ROMAN_HOURS, type Good, type Island, type PlayerColor } from '@tidewheel/engine';
import { GoodGlyph, PLAYER_HEX, TERRAIN_FILL, TERRAIN_LABEL } from './art';

export interface WheelView {
  islands: Island[];
  offsets: [number, number, number];
  beam: number;
  players: Record<string, { color: PlayerColor; name: string }>;
}

interface Props {
  view: WheelView;
  legal?: Set<string>;
  selectedId?: string | null;
  onIslandClick?: (id: string) => void;
  previewHour?: number | null;
  highlightPort?: string | null;
  className?: string;
  showPorts?: boolean;
  dimShoals?: boolean;
}

const BANDS: [number, number][] = [
  [305, 425], // outer
  [190, 300], // middle
  [82, 185], // inner
];

function polar(r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [r * Math.sin(rad), -r * Math.cos(rad)];
}

function wedge(r0: number, r1: number, center: number, half: number): string {
  const a0 = center - half;
  const a1 = center + half;
  const [x0, y0] = polar(r1, a0);
  const [x1, y1] = polar(r1, a1);
  const [x2, y2] = polar(r0, a1);
  const [x3, y3] = polar(r0, a0);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r1} ${r1} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} A${r0} ${r0} 0 0 0 ${x3.toFixed(1)} ${y3.toFixed(1)} Z`;
}

/** Turn wrapping values (0..m-1) into a continuous count so CSS rotations take the short way. */
function useContinuous(values: number[], m: number): number[] {
  const ref = useRef<{ raw: number[]; cum: number[] } | null>(null);
  if (!ref.current || ref.current.raw.length !== values.length) {
    ref.current = { raw: [...values], cum: [...values] };
  } else {
    const { raw, cum } = ref.current;
    values.forEach((v, i) => {
      if (v !== raw[i]) {
        let d = (((v - raw[i]) % m) + m) % m;
        if (d > m / 2) d -= m;
        cum[i] += d;
        raw[i] = v;
      }
    });
  }
  return ref.current.cum;
}

export const Wheel: React.FC<Props> = ({
  view,
  legal,
  selectedId,
  onIslandClick,
  previewHour = null,
  highlightPort = null,
  className = '',
  showPorts = true,
}) => {
  const ringRot = useContinuous(view.offsets, 12);
  const [beamRot] = useContinuous([view.beam], 12);
  const litHours = new Set([view.beam, (view.beam + 6) % 12]);

  return (
    <svg viewBox="-540 -540 1080 1080" className={className} role="img" aria-label="The Tidewheel board">
      <defs>
        {Object.entries(TERRAIN_FILL).map(([t, [a, b]]) => (
          <radialGradient key={t} id={`terr-${t}`} cx="0" cy="0" r="430" gradientUnits="userSpaceOnUse">
            <stop offset="0.2" stopColor={b} />
            <stop offset="1" stopColor={a} />
          </radialGradient>
        ))}
        <radialGradient id="sea" cx="0" cy="0" r="540" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1b3a63" />
          <stop offset="0.6" stopColor="#0c1d36" />
          <stop offset="1" stopColor="#050b16" />
        </radialGradient>
        <radialGradient id="beamGrad" cx="0" cy="0" r="440" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff2c4" stopOpacity="0.85" />
          <stop offset="0.5" stopColor="#ffd77a" stopOpacity="0.38" />
          <stop offset="1" stopColor="#f4b942" stopOpacity="0.05" />
        </radialGradient>
        <radialGradient id="lampGlow" cx="0" cy="0" r="120" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#f4b942" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f4b942" stopOpacity="0" />
        </radialGradient>
        <pattern id="waves" width="28" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 7 Q7 2 14 7 T28 7" fill="none" stroke="#2b4d75" strokeWidth="1.4" opacity="0.55" />
        </pattern>
        <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      {/* Sea */}
      <circle r="535" fill="url(#sea)" />
      <circle r="535" fill="url(#waves)" opacity="0.5" />
      <circle r="432" fill="none" stroke="#2b4d75" strokeWidth="2" strokeDasharray="2 10" />

      {/* Hour ring and ports (fixed; the rings turn inside them) */}
      {ROMAN_HOURS.map((h, i) => {
        if (showPorts && PORTS.some((p) => p.hour === i)) return null;
        const [x, y] = polar(450, i * 30);
        return (
          <text key={h} x={x} y={y + 5} textAnchor="middle" fontSize="15" fill="#5f7ea3" fontFamily="Fraunces, serif" fontWeight="700">
            {h}
          </text>
        );
      })}
      {showPorts &&
        PORTS.map((p) => {
          const [x, y] = polar(492, p.hour * 30);
          const hot = highlightPort === p.id;
          return (
            <g key={p.id} transform={`translate(${x} ${y})`} data-tour={p.hour === 0 ? 'port' : undefined}>
              <rect x={-60} y={-17} width={120} height={34} rx={17} fill={hot ? '#f4b942' : '#0f223d'} stroke={hot ? '#ffe9a8' : '#3a5f8a'} strokeWidth="1.5" />
              <text textAnchor="middle" y={-2} fontSize="12.5" fontWeight="700" fill={hot ? '#2a1a04' : '#cfe0f0'} fontFamily="Inter, sans-serif">
                ⚓ {p.name}
              </text>
              <text textAnchor="middle" y={11} fontSize="9.5" fontWeight="700" fill={hot ? '#2a1a04' : '#5f7ea3'} fontFamily="Fraunces, serif">
                {ROMAN_HOURS[p.hour]}
              </text>
            </g>
          );
        })}

      {/* Beam (under islands so tiles stay readable) */}
      <g className="beam-rot" data-tour="beam" style={{ transform: `rotate(${beamRot * 30}deg)`, transformOrigin: '0px 0px' }}>
        <path d={wedge(40, 440, 0, 16)} fill="url(#beamGrad)" />
        <path d={wedge(40, 440, 180, 16)} fill="url(#beamGrad)" />
      </g>

      {/* Rings */}
      {([0, 1, 2] as const).map((ring) => {
        const [r0, r1] = BANDS[ring];
        const rot = ringRot[ring] * 30;
        const rIcon = (r0 + r1) / 2 + (ring === 2 ? 6 : 12);
        const rBerth = r0 + (ring === 2 ? 22 : 24);
        return (
          <g key={ring} className="ring-rot" style={{ transform: `rotate(${rot}deg)`, transformOrigin: '0px 0px' }}>
            <circle r={r1 + 2} fill="none" stroke="#0a1628" strokeWidth="3" />
            {view.islands
              .filter((i) => i.ring === ring)
              .map((island) => {
                const angle = island.index * 30;
                const hour = (((island.index + view.offsets[ring]) % 12) + 12) % 12;
                const isLegal = legal?.has(island.id);
                const isSel = selectedId === island.id;
                const isShoal = island.terrain === 'shoal';
                const lit = !isShoal && litHours.has(hour);
                const [ix, iy] = polar(rIcon, angle);
                const [bx, by] = polar(rBerth, angle);
                const berths = RINGS[ring].berths;
                const clickable = Boolean(onIslandClick) && !isShoal;
                return (
                  <g
                    key={island.id}
                    data-island={island.id}
                    data-ring={ring}
                    data-terrain={island.terrain}
                    onClick={clickable ? () => onIslandClick!(island.id) : undefined}
                    style={{ cursor: clickable ? 'pointer' : 'default' }}
                  >
                    <title>
                      {isShoal
                        ? 'Open water (shoal)'
                        : `${island.name} — ${TERRAIN_LABEL[island.terrain]} · ${RINGS[ring].short} ring · hour ${ROMAN_HOURS[hour]}${island.harbors.length ? ` · ${island.harbors.map((h) => `${view.players[h.owner]?.name ?? '?'}${h.tower ? ' (tower)' : ''}`).join(', ')}` : ''}`}
                    </title>
                    <path
                      d={wedge(r0, r1, angle, 14.2)}
                      fill={`url(#terr-${island.terrain})`}
                      opacity={isShoal ? 0.75 : 1}
                      stroke={isSel ? '#ffffff' : isLegal ? '#ffd77a' : lit ? '#ffe9a8' : '#0a1628'}
                      strokeWidth={isSel ? 5 : isLegal ? 4 : lit ? 3 : 1.5}
                      className={isLegal && !isSel ? 'legal-glow' : undefined}
                    />
                    {isShoal ? (
                      <path d={wedge(r0 + 8, r1 - 8, angle, 10)} fill="url(#waves)" opacity="0.8" />
                    ) : (
                      <>
                        <g className="counter-rot" style={{ transform: `translate(${ix}px, ${iy}px) rotate(${-rot}deg)` }}>
                          <circle r={ring === 2 ? 17 : 21} fill="#07101f" opacity="0.35" />
                          <GoodGlyph good={island.terrain as Good} size={ring === 2 ? 26 : 32} />
                        </g>
                        <g className="counter-rot" style={{ transform: `translate(${bx}px, ${by}px) rotate(${-rot}deg)` }}>
                          {Array.from({ length: berths }).map((_, b) => {
                            const h = island.harbors[b];
                            const x = (b - (berths - 1) / 2) * 19;
                            if (!h) return <circle key={b} cx={x} r={6.5} fill="#07101f" fillOpacity=".55" stroke="#9fb7cf" strokeOpacity=".55" strokeDasharray="2 2" />;
                            const col = PLAYER_HEX[view.players[h.owner]?.color ?? 'coral'];
                            return h.tower ? (
                              <g key={b} transform={`translate(${x} 0)`}>
                                <circle r={11} fill={col} opacity=".25" />
                                <path d="M-6 8 L-4 -5 L0 -10 L4 -5 L6 8 Z" fill={col} stroke="#fff" strokeWidth="1.6" />
                                <circle cy={-4} r={2} fill="#fff6d0" />
                              </g>
                            ) : (
                              <circle key={b} cx={x} r={8} fill={col} stroke="#fff" strokeWidth="2" />
                            );
                          })}
                        </g>
                      </>
                    )}
                  </g>
                );
              })}
          </g>
        );
      })}

      {/* Beam glow over the islands so the lit spokes read clearly */}
      <g className="beam-rot" pointerEvents="none" style={{ transform: `rotate(${beamRot * 30}deg)`, transformOrigin: '0px 0px', mixBlendMode: 'screen' }}>
        <path d={wedge(70, 432, 0, 15)} fill="url(#beamGrad)" opacity="0.55" />
        <path d={wedge(70, 432, 180, 15)} fill="url(#beamGrad)" opacity="0.55" />
      </g>

      {/* Preview of a swing */}
      {previewHour !== null && (
        <g pointerEvents="none">
          <path d={wedge(70, 432, previewHour * 30, 15.5)} fill="#ffd77a" fillOpacity="0.12" stroke="#ffd77a" strokeWidth="3" strokeDasharray="10 6" />
          <path d={wedge(70, 432, previewHour * 30 + 180, 15.5)} fill="#ffd77a" fillOpacity="0.12" stroke="#ffd77a" strokeWidth="3" strokeDasharray="10 6" />
        </g>
      )}

      {/* The Lamp */}
      <circle r="120" fill="url(#lampGlow)" className="lamp-pulse" pointerEvents="none" />
      <circle r="66" fill="#0b1830" stroke="#f4b942" strokeWidth="3" data-tour="lamp" />
      <circle r="58" fill="none" stroke="#3a5f8a" strokeWidth="1.5" strokeDasharray="3 5" />
      <g pointerEvents="none">
        <path d="M-14 34 L-9 -18 L9 -18 L14 34 Z" fill="#e8e4da" />
        <path d="M-12 18 L12 14 L12.6 22 L-12.6 26 Z M-10.5 -2 L10.5 -6 L11 1 L-11 5 Z" fill="#c0392b" opacity=".85" />
        <rect x="-11" y="-30" width="22" height="13" rx="2" fill="#ffd77a" className="lamp-pulse" />
        <path d="M-14 -30 L0 -42 L14 -30 Z" fill="#c0392b" />
        <rect x="-16" y="-18" width="32" height="3" fill="#8aa4bf" />
      </g>
    </svg>
  );
};
