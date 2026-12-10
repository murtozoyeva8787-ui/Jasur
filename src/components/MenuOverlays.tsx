import React from 'react';
import { DifficultyKey, formatTime, HudSnapshot, TEAMS, TRACK_LIST, TRACK_PRESETS, TrackKey } from '../game/types';

interface MenuOverlaysProps {
  hud: HudSnapshot;
  selectedTrack: TrackKey;
  selectedTeam: number;
  selectedDifficulty: DifficultyKey;
  selectedLaps: number;
  onSelectTrack: (track: TrackKey) => void;
  onSelectTeam: (idx: number) => void;
  onSelectDifficulty: (diff: DifficultyKey) => void;
  onSelectLaps: (laps: number) => void;
  onStartRace: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const MenuOverlays: React.FC<MenuOverlaysProps> = ({
  hud,
  selectedTrack,
  selectedTeam,
  selectedDifficulty,
  selectedLaps,
  onSelectTrack,
  onSelectTeam,
  onSelectDifficulty,
  onSelectLaps,
  onStartRace,
  onResume,
  onRestart,
  onMainMenu
}) => {
  if (hud.phase === 'MENU') {
    const activeTrack = TRACK_PRESETS[selectedTrack];
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-slate-950/55">
        <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-slate-950/95 border border-slate-700/80 rounded-2xl p-5 sm:p-6 text-slate-100 shadow-2xl">
          <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3.5">
            <div>
              <div className="text-xs font-extrabold tracking-[0.22em] text-amber-400 uppercase">
                Formula Championship · 3D First-Person Edition
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight mt-0.5 text-white">
                APEX GP
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                4 professional Grand Prix circuits with full cockpit instrumentation, head look-around &amp; pit strategy.
              </p>
            </div>
            <div className="hidden sm:block text-right text-xs text-slate-400 font-mono shrink-0">
              <div className="text-slate-200 font-bold">{activeTrack.name.toUpperCase()}</div>
              <div>{activeTrack.lengthLabel} · {activeTrack.corners} CORNERS</div>
            </div>
          </div>

          {/* Professional Circuit Picker */}
          <div className="mt-4">
            <div className="text-[11px] font-extrabold tracking-widest uppercase text-slate-400 mb-2">
              Select Grand Prix Circuit
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {TRACK_LIST.map((tr) => {
                const active = tr.key === selectedTrack;
                return (
                  <button
                    key={tr.key}
                    type="button"
                    onClick={() => onSelectTrack(tr.key)}
                    className={`flex flex-col justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-800 border-amber-400 text-white shadow-md'
                        : 'bg-slate-900/90 hover:bg-slate-800/80 border-slate-700/70 text-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {tr.country}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: tr.accent }}
                        />
                      </div>
                      <div className="text-xs font-black text-white mt-0.5 truncate">{tr.name}</div>
                      <div className="text-[10px] text-slate-400 leading-snug mt-1 line-clamp-2">
                        {tr.subtitle}
                      </div>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-slate-700/60 flex justify-between text-[10px] font-mono text-amber-300">
                      <span>{tr.lengthLabel}</span>
                      <span>{tr.corners} TURNS</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Constructor Livery Picker */}
          <div className="mt-4">
            <div className="text-[11px] font-extrabold tracking-widest uppercase text-slate-400 mb-2">
              Select Constructor Livery
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TEAMS.map((t, idx) => {
                const active = idx === selectedTeam;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTeam(idx)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-800 border-amber-400 text-white shadow-md'
                        : 'bg-slate-900/90 hover:bg-slate-800/80 border-slate-700/70 text-slate-300'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-xs shrink-0 border border-white/25"
                      style={{ backgroundColor: t.color }}
                    />
                    <span className="text-xs font-bold truncate">{t.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty & Laps */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] font-extrabold tracking-widest uppercase text-slate-400 mb-2">
                AI Difficulty
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['easy', 'medium', 'hard'] as DifficultyKey[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onSelectDifficulty(d)}
                    className={`py-2 rounded-lg border text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                      selectedDifficulty === d
                        ? 'bg-amber-400 border-amber-300 text-slate-950'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-extrabold tracking-widest uppercase text-slate-400 mb-2">
                Race Distance
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[3, 5, 10].map((laps) => (
                  <button
                    key={laps}
                    type="button"
                    onClick={() => onSelectLaps(laps)}
                    className={`py-2 rounded-lg border text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                      selectedLaps === laps
                        ? 'bg-amber-400 border-amber-300 text-slate-950'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                    }`}
                  >
                    {laps} Laps
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartRace}
            className="mt-6 w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-500 active:bg-red-700 text-white font-black text-base tracking-wider uppercase cursor-pointer shadow-lg shadow-red-950/50 transition-colors"
          >
            Start Grand Prix
          </button>

          <div className="mt-4 pt-3 border-t border-slate-800 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[11px] text-slate-400">
            <span><strong className="text-slate-200">WASD / Arrows</strong> Drive</span>
            <span><strong className="text-slate-200">Q / E or Drag</strong> Look Sides</span>
            <span><strong className="text-slate-200">C</strong> Camera / Tire Cam</span>
            <span><strong className="text-slate-200">V</strong> Watch Rival Cars</span>
            <span><strong className="text-slate-200">Shift</strong> DRS Boost</span>
            <span><strong className="text-slate-200">Space</strong> Handbrake</span>
            <span><strong className="text-slate-200">P</strong> Pause</span>
            <span><strong className="text-amber-300">Yellow Pit Box</strong> 3s Fresh Tires</span>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/65">
        <div className="w-full max-w-sm bg-slate-950 border border-slate-700 rounded-2xl p-6 text-center text-slate-100 shadow-2xl">
          <h2 className="text-2xl font-black tracking-tight text-white">RACE PAUSED</h2>
          <p className="text-xs text-slate-400 mt-1">Press P or Resume to return to the grid.</p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-black text-sm tracking-wider uppercase cursor-pointer"
            >
              Resume Race
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-sm uppercase tracking-wider cursor-pointer"
            >
              Restart Grand Prix
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold text-sm uppercase tracking-wider cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'RESULTS') {
    const p1 = hud.leaderboard[0];
    const p2 = hud.leaderboard[1];
    const p3 = hud.leaderboard[2];

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/70">
        <div className="w-full max-w-2xl bg-slate-950 border border-slate-700 rounded-2xl p-6 text-slate-100 shadow-2xl max-h-[92vh] overflow-y-auto">
          <div className="text-center">
            <div className="text-xs font-extrabold tracking-[0.2em] text-amber-400 uppercase">
              Checkered Flag · Final Classification
            </div>
            <h2 className="text-3xl font-black text-white mt-0.5">
              YOU FINISHED P{hud.position}
            </h2>
          </div>

          {/* Podium */}
          <div className="mt-5 grid grid-cols-3 gap-3 items-end">
            {p2 && (
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 text-center h-28 flex flex-col justify-between">
                <div className="text-xs font-black text-slate-300">2ND PLACE</div>
                <div>
                  <div className="text-sm font-black truncate" style={{ color: p2.color }}>
                    {p2.name}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{p2.teamName}</div>
                </div>
              </div>
            )}
            {p1 && (
              <div className="bg-amber-950/50 border-2 border-amber-400 rounded-xl p-3 text-center h-36 flex flex-col justify-between shadow-lg">
                <div className="text-xs font-black text-amber-300">1ST PLACE</div>
                <div>
                  <div className="text-base font-black truncate" style={{ color: p1.color }}>
                    {p1.name}
                  </div>
                  <div className="text-[11px] text-amber-200/80 truncate">{p1.teamName}</div>
                  <div className="text-xs font-mono text-white mt-1">{p1.gapText}</div>
                </div>
              </div>
            )}
            {p3 && (
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 text-center h-24 flex flex-col justify-between">
                <div className="text-xs font-black text-amber-600">3RD PLACE</div>
                <div>
                  <div className="text-sm font-black truncate" style={{ color: p3.color }}>
                    {p3.name}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{p3.teamName}</div>
                </div>
              </div>
            )}
          </div>

          {/* Classification Table */}
          <div className="mt-5 overflow-hidden rounded-xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2 px-3">Pos</th>
                  <th className="py-2 px-3">Driver</th>
                  <th className="py-2 px-3 hidden sm:table-cell">Team</th>
                  <th className="py-2 px-3">Best Lap</th>
                  <th className="py-2 px-3 text-right">Time / Gap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {hud.leaderboard.map((row, i) => (
                  <tr
                    key={row.code + i}
                    className={row.isPlayer ? 'bg-amber-400/15 font-bold text-white' : 'text-slate-300'}
                  >
                    <td className="py-2 px-3 font-mono">P{i + 1}</td>
                    <td className="py-2 px-3 flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span>{row.name}</span>
                    </td>
                    <td className="py-2 px-3 text-slate-400 hidden sm:table-cell">{row.teamName}</td>
                    <td className="py-2 px-3 font-mono tabular-nums">{formatTime(row.bestLap)}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{row.gapText}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-sm uppercase tracking-wider cursor-pointer"
            >
              Race Again
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-sm uppercase tracking-wider cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
