import React, { useEffect, useRef } from 'react';
import { Track } from '../game/track';
import { CameraMode, formatTime, HudSnapshot, TRACK_PRESETS } from '../game/types';

interface HUDProps {
  hud: HudSnapshot;
  track: Track | null;
  muted: boolean;
  showTouch: boolean;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onCycleCamera: () => void;
  onCycleWatch: () => void;
  onPause: () => void;
  onTouchInput: (key: 'left' | 'right' | 'gas' | 'brake' | 'drs' | 'handbrake', active: boolean) => void;
}

const CAM_LABELS: Record<CameraMode, string> = {
  chase: 'Chase',
  tcam: 'T-Cam',
  sidepod: 'Side / Tire',
  cockpit: 'Visor POV',
  overhead: 'Aerial'
};

export const HUD: React.FC<HUDProps> = ({
  hud,
  track,
  muted,
  showTouch,
  onToggleMute,
  onToggleTouch,
  onCycleCamera,
  onCycleWatch,
  onPause,
  onTouchInput
}) => {
  const miniRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = miniRef.current;
    if (!canvas || !track) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const b = track.bounds;
    const spanX = b.maxX - b.minX;
    const spanZ = b.maxZ - b.minZ;
    const scale = Math.min((w - 20) / spanX, (h - 20) / spanZ);
    const ox = (w - spanX * scale) * 0.5 - b.minX * scale;
    const oz = (h - spanZ * scale) * 0.5 - b.minZ * scale;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Track outline
    ctx.beginPath();
    track.samples.forEach((s, idx) => {
      const mx = s.x * scale + ox;
      const mz = s.z * scale + oz;
      if (idx === 0) ctx.moveTo(mx, mz);
      else ctx.lineTo(mx, mz);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Start/Finish marker
    const sf = track.samples[0];
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sf.x * scale + ox - 2, sf.z * scale + oz - 4, 4, 8);

    // Cars on minimap
    for (const dot of hud.minimapDots) {
      if (dot.isPlayer) continue;
      ctx.beginPath();
      ctx.arc(dot.x * scale + ox, dot.z * scale + oz, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = dot.color;
      ctx.fill();
    }

    const playerDot = hud.minimapDots.find((d) => d.isPlayer);
    if (playerDot) {
      const px = playerDot.x * scale + ox;
      const pz = playerDot.z * scale + oz;
      ctx.beginPath();
      ctx.arc(px, pz, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, pz, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = playerDot.color;
      ctx.fill();
    }
  }, [hud.minimapDots, track]);

  const tireColor =
    hud.tireHealth > 55 ? '#22c55e' : hud.tireHealth > 28 ? '#facc15' : '#ef4444';
  const tireStatus =
    hud.tireHealth <= 28 ? ' · PIT NOW' : hud.tireHealth <= 50 ? ' · WORN' : '';

  const bindTouch = (key: 'left' | 'right' | 'gas' | 'brake' | 'drs' | 'handbrake') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchInput(key, true);
    },
    onPointerUp: () => onTouchInput(key, false),
    onPointerLeave: () => onTouchInput(key, false),
    onPointerCancel: () => onTouchInput(key, false)
  });

  return (
    <div className="fixed inset-0 pointer-events-none select-none z-10 text-slate-100">
      {/* Peripheral Helmet Visor Aperture (First-Person Visor POV only, zero center occlusion) */}
      {hud.cameraMode === 'cockpit' && (
        <div className="fixed inset-0 pointer-events-none">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 92% 86% at 50% 47%, rgba(0,0,0,0) 73%, rgba(6,10,18,0.44) 90%, rgba(2,4,9,0.92) 100%)'
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-[10%]"
            style={{
              background:
                'linear-gradient(to bottom, rgba(3,6,14,0.88) 0%, rgba(10,18,32,0.42) 48%, rgba(0,0,0,0) 100%)'
            }}
          />
          <div className="absolute top-2.5 left-1/4 w-7 h-1.5 rounded-sm bg-slate-200/15 border border-slate-400/20" />
          <div className="absolute top-2.5 right-1/4 w-7 h-1.5 rounded-sm bg-slate-200/15 border border-slate-400/20" />
        </div>
      )}

      {/* Top-Left: Telemetry Header & Live Leaderboard */}
      <div className="absolute top-3.5 left-3.5 flex flex-col gap-2 w-60">
        <div className="bg-slate-950/90 border border-slate-700/60 rounded-xl p-3 shadow-xl">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black tracking-tight text-amber-400">
              P{hud.position}
              <span className="text-xs font-bold text-slate-400 ml-0.5">/8</span>
            </span>
            <span className="text-sm font-extrabold tracking-wider text-slate-200">
              LAP {hud.lap} / {hud.totalLaps}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs font-mono tabular-nums text-slate-300">
            <span>LAP {formatTime(hud.currentLapTime)}</span>
            <span className="text-amber-300">BEST {formatTime(hud.bestLapTime)}</span>
          </div>
        </div>

        <div className="bg-slate-950/88 border border-slate-700/50 rounded-xl p-2 shadow-xl">
          <div className="text-[10px] font-bold tracking-widest uppercase text-slate-400 px-1.5 pb-1">
            Live Classification
          </div>
          <div className="flex flex-col gap-0.5">
            {hud.leaderboard.map((entry, idx) => (
              <div
                key={entry.code + idx}
                className={`flex items-center justify-between px-1.5 py-0.5 rounded text-xs ${
                  entry.isPlayer
                    ? 'bg-amber-400/20 text-white font-bold'
                    : 'text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-4 text-[11px] font-mono text-slate-400">{idx + 1}</span>
                  <span
                    className="w-1 h-3 rounded-xs shrink-0"
                    style={{ backgroundColor: entry.color }}
                  />
                  <span className="truncate">{entry.name}</span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-slate-400 ml-2">
                  {entry.gapText}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top-Center: 5-Light Start Gantry, Banners & Pit Stop */}
      <div className="absolute top-3.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2.5">
        {hud.showLights && (
          <div className="flex items-center gap-2.5 bg-slate-950/95 border border-slate-700 px-4 py-2.5 rounded-xl shadow-2xl">
            {[0, 1, 2, 3, 4].map((idx) => {
              const isLitRed = !hud.lightsGreen && idx < hud.litLights;
              const colorCls = hud.lightsGreen
                ? 'bg-emerald-500 border-emerald-300 shadow-[0_0_14px_rgba(34,197,94,0.9)]'
                : isLitRed
                ? 'bg-red-500 border-red-300 shadow-[0_0_14px_rgba(239,68,68,0.9)]'
                : 'bg-slate-800 border-slate-700';
              return (
                <div
                  key={idx}
                  className={`w-6 h-6 rounded-full border-2 transition-colors duration-75 ${colorCls}`}
                />
              );
            })}
          </div>
        )}

        {hud.bannerText && (
          <div className="bg-slate-950/95 border border-amber-400/70 px-5 py-2 rounded-lg text-sm font-black tracking-widest uppercase text-amber-300 shadow-2xl">
            {hud.bannerText}
          </div>
        )}

        {hud.skillFeed.length > 0 && (
          <div className="flex flex-col items-center gap-1 mt-1">
            {hud.skillFeed.map((sk, idx) => (
              <div
                key={sk.id}
                className={`px-3.5 py-1 rounded-md text-xs font-black tracking-wider uppercase shadow-lg border ${
                  idx === 0
                    ? 'bg-rose-600/95 border-rose-300/70 text-white'
                    : 'bg-slate-950/90 border-slate-700 text-amber-300'
                }`}
              >
                {sk.label} <span className="text-amber-200 ml-1">+{sk.points}</span>
              </div>
            ))}
          </div>
        )}

        {hud.inPitStop && (
          <div className="bg-slate-950/95 border border-amber-400 rounded-xl px-5 py-3 shadow-2xl flex flex-col items-center gap-1.5 min-w-[230px]">
            <div className="text-xs font-extrabold tracking-widest text-amber-300 uppercase">
              Pit Stop — Changing Tires ({hud.pitTimer.toFixed(1)}s)
            </div>
            <div className="w-full h-2.5 bg-slate-800 rounded overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-75"
                style={{ width: `${Math.max(0, Math.min(100, ((3 - hud.pitTimer) / 3) * 100))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Top-Right: Controls & Live Minimap */}
      <div className="absolute top-3.5 right-3.5 flex flex-col items-end gap-2">
        <div className="flex flex-wrap justify-end gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={onCycleCamera}
            className="bg-slate-950/90 hover:bg-slate-800 border border-slate-600/70 text-slate-100 text-xs font-bold px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors"
          >
            Cam: {CAM_LABELS[hud.cameraMode]} (C)
          </button>
          <button
            type="button"
            onClick={onCycleWatch}
            className={`border text-xs font-bold px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
              hud.watchTargetName
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : 'bg-slate-950/90 hover:bg-slate-800 border-slate-600/70 text-slate-100'
            }`}
          >
            Watch: {hud.watchTargetName ?? 'YOU'} (V)
          </button>
          <button
            type="button"
            onClick={onToggleTouch}
            className={`border text-xs font-bold px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
              showTouch
                ? 'bg-sky-600 border-sky-400 text-white'
                : 'bg-slate-950/90 hover:bg-slate-800 border-slate-600/70 text-slate-100'
            }`}
          >
            Touch
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="bg-slate-950/90 hover:bg-slate-800 border border-slate-600/70 text-slate-100 text-xs font-bold px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors"
          >
            Sound: {muted ? 'OFF' : 'ON'}
          </button>
          <button
            type="button"
            onClick={onPause}
            className="bg-slate-950/90 hover:bg-slate-800 border border-slate-600/70 text-slate-100 text-xs font-bold px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors"
          >
            Pause (P)
          </button>
        </div>

        <div className="bg-slate-950/88 border border-slate-700/60 rounded-xl p-1.5 shadow-xl flex flex-col items-center">
          <div className="w-full px-1.5 pb-1 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-slate-400">
            <span className="truncate text-slate-200">{TRACK_PRESETS[hud.trackKey].name}</span>
            <span className="text-amber-300 font-mono">{TRACK_PRESETS[hud.trackKey].lengthLabel}</span>
          </div>
          <canvas
            ref={miniRef}
            width={204}
            height={142}
            className="rounded-lg"
          />
        </div>
      </div>

      {/* Bottom-Left: Compact Cockpit Look & Controls Hint */}
      {!showTouch && (
        <div className="absolute bottom-3.5 left-3.5 bg-slate-950/85 border border-slate-700/50 rounded-xl px-3 py-2 text-[11px] text-slate-300 shadow-lg">
          {hud.watchTargetName && (
            <span className="text-rose-400 font-black uppercase mr-2">
              ONBOARD: {hud.watchTargetName} ·
            </span>
          )}
          <span className="text-amber-300 font-extrabold uppercase mr-1.5">
            {CAM_LABELS[hud.cameraMode]}
          </span>
          <span className="text-slate-400">
            Q / E or Drag: Look Both Sides · C: View · V: Watch Cars · Shift: DRS
          </span>
        </div>
      )}

      {/* Bottom-Right: Speedometer, Gear, RPM, DRS & Tire Wear */}
      <div className="absolute bottom-3.5 right-3.5 w-60 bg-slate-950/92 border border-slate-700/60 rounded-xl p-3 shadow-2xl">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-4xl font-black font-mono tabular-nums leading-none text-white">
              {hud.speedKmh}
            </div>
            <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-slate-400 mt-1">
              <span>KM / H</span>
              <span className="text-amber-300">{Math.abs(hud.gForceLat).toFixed(1)}G</span>
              {hud.inSlipstream && (
                <span className="text-emerald-400 font-extrabold">TOW</span>
              )}
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-2xl font-black text-amber-400 font-mono">
            {hud.gear}
          </div>
        </div>

        {/* RPM Bar */}
        <div className="mt-2.5 h-2 bg-slate-800 rounded overflow-hidden">
          <div
            className="h-full transition-all duration-75"
            style={{
              width: `${Math.round(hud.rpmRatio * 100)}%`,
              background: 'linear-gradient(90deg, #22c55e 0%, #facc15 62%, #ef4444 100%)'
            }}
          />
        </div>

        {/* DRS Meter */}
        <div className="mt-2.5">
          <div className="flex justify-between text-[11px] font-bold mb-1">
            <span className={hud.drsActive ? 'text-sky-300' : 'text-slate-400'}>
              DRS BOOST (Shift)
            </span>
            <span className={hud.drsActive ? 'text-sky-300' : 'text-slate-300'}>
              {hud.drsActive ? 'ACTIVE' : `${Math.round(hud.drsCharge)}%`}
            </span>
          </div>
          <div className="h-2 bg-slate-800 rounded overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-75"
              style={{ width: `${Math.round(hud.drsCharge)}%` }}
            />
          </div>
        </div>

        {/* Tire Condition Meter */}
        <div className="mt-2">
          <div className="flex justify-between text-[11px] font-bold mb-1">
            <span className="text-slate-400">TIRES</span>
            <span style={{ color: tireColor }}>
              {Math.round(hud.tireHealth)}%{tireStatus}
            </span>
          </div>
          <div className="h-2 bg-slate-800 rounded overflow-hidden">
            <div
              className="h-full transition-all duration-75"
              style={{
                width: `${Math.round(hud.tireHealth)}%`,
                backgroundColor: tireColor
              }}
            />
          </div>
        </div>
      </div>

      {/* Optional On-Screen Touch Controls */}
      {showTouch && (
        <div className="fixed inset-x-0 bottom-4 px-4 flex justify-between items-end pointer-events-none z-20">
          <div className="flex gap-2.5 pointer-events-auto">
            <button
              type="button"
              {...bindTouch('left')}
              className="w-16 h-16 rounded-2xl bg-slate-950/90 active:bg-slate-700 border-2 border-slate-500/70 text-white font-black text-sm shadow-lg"
            >
              LEFT
            </button>
            <button
              type="button"
              {...bindTouch('right')}
              className="w-16 h-16 rounded-2xl bg-slate-950/90 active:bg-slate-700 border-2 border-slate-500/70 text-white font-black text-sm shadow-lg"
            >
              RIGHT
            </button>
          </div>

          <div className="flex gap-2.5 pointer-events-auto mr-0 md:mr-64">
            <button
              type="button"
              {...bindTouch('drs')}
              className="w-14 h-14 rounded-2xl bg-sky-950/90 active:bg-sky-700 border-2 border-sky-400/80 text-sky-200 font-black text-xs shadow-lg"
            >
              DRS
            </button>
            <button
              type="button"
              {...bindTouch('handbrake')}
              className="w-14 h-14 rounded-2xl bg-amber-950/90 active:bg-amber-700 border-2 border-amber-400/80 text-amber-200 font-black text-xs shadow-lg"
            >
              H-BRK
            </button>
            <button
              type="button"
              {...bindTouch('brake')}
              className="w-16 h-16 rounded-2xl bg-rose-950/90 active:bg-rose-700 border-2 border-rose-400/80 text-rose-100 font-black text-xs shadow-lg"
            >
              BRK
            </button>
            <button
              type="button"
              {...bindTouch('gas')}
              className="w-16 h-20 rounded-2xl bg-emerald-950/90 active:bg-emerald-700 border-2 border-emerald-400/80 text-emerald-100 font-black text-sm shadow-lg"
            >
              GAS
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
