import { useCallback, useEffect, useRef, useState } from 'react';
import { HUD } from './components/HUD';
import { MenuOverlays } from './components/MenuOverlays';
import { RaceEngine } from './game/engine';
import { DifficultyKey, HudSnapshot, TrackKey } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'MENU',
  trackKey: 'costa',
  position: 8,
  lap: 1,
  totalLaps: 3,
  currentLapTime: 0,
  bestLapTime: Infinity,
  speedKmh: 0,
  gear: 'N',
  rpmRatio: 0.16,
  drsCharge: 100,
  drsActive: false,
  tireHealth: 100,
  inPitStop: false,
  pitTimer: 0,
  litLights: 0,
  lightsGreen: false,
  showLights: false,
  bannerText: null,
  cameraMode: 'cockpit',
  watchTargetName: null,
  inSlipstream: false,
  gForceLat: 0,
  skillFeed: [],
  totalScore: 0,
  leaderboard: [],
  minimapDots: []
};

export default function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RaceEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedTrack, setSelectedTrack] = useState<TrackKey>('costa');
  const [selectedTeam, setSelectedTeam] = useState(0);
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyKey>('medium');
  const [selectedLaps, setSelectedLaps] = useState(3);
  const [muted, setMuted] = useState(false);
  const [showTouch, setShowTouch] = useState(
    () => typeof window !== 'undefined' && 'ontouchstart' in window && window.innerWidth < 960
  );

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const engine = new RaceEngine(container, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      engine.setKey(e.code, true);

      if (e.code === 'KeyP' && !e.repeat) {
        const phase = engine.getPhase();
        if (phase === 'RACING' || phase === 'COUNTDOWN') {
          engine.pause();
        } else if (phase === 'PAUSED') {
          engine.resume();
        }
      } else if (e.code === 'KeyC' && !e.repeat) {
        const phase = engine.getPhase();
        if (phase !== 'MENU') {
          engine.cycleCamera();
        }
      } else if (e.code === 'KeyV' && !e.repeat) {
        const phase = engine.getPhase();
        if (phase !== 'MENU') {
          engine.cycleWatchCar();
        }
      } else if (e.code === 'KeyM' && !e.repeat) {
        setMuted((prev) => {
          const next = !prev;
          engine.setMuted(next);
          return next;
        });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.setKey(e.code, false);
    };

    const onBlur = () => {
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'ShiftLeft', 'ShiftRight'].forEach(
        (code) => engine.setKey(code, false)
      );
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectTrack = useCallback(
    (trackKey: TrackKey) => {
      setSelectedTrack(trackKey);
      engineRef.current?.setTrack(trackKey, selectedTeam);
    },
    [selectedTeam]
  );

  const handleStartRace = useCallback(() => {
    engineRef.current?.startRace(selectedTeam, selectedDifficulty, selectedLaps, selectedTrack);
  }, [selectedTeam, selectedDifficulty, selectedLaps, selectedTrack]);

  const handleResume = useCallback(() => {
    engineRef.current?.resume();
  }, []);

  const handleMainMenu = useCallback(() => {
    engineRef.current?.showMenu();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pause();
  }, []);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCamera();
  }, []);

  const handleCycleWatch = useCallback(() => {
    engineRef.current?.cycleWatchCar();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleTouch = useCallback(() => {
    setShowTouch((prev) => !prev);
  }, []);

  const handleTouchInput = useCallback(
    (key: 'left' | 'right' | 'gas' | 'brake' | 'drs' | 'handbrake', active: boolean) => {
      engineRef.current?.setTouch(key, active);
    },
    []
  );

  const showHud = hud.phase === 'COUNTDOWN' || hud.phase === 'RACING' || hud.phase === 'PAUSED';

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      <div ref={hostRef} className="fixed inset-0 w-full h-full" />

      {showHud && (
        <HUD
          hud={hud}
          track={engineRef.current?.track ?? null}
          muted={muted}
          showTouch={showTouch}
          onToggleMute={handleToggleMute}
          onToggleTouch={handleToggleTouch}
          onCycleCamera={handleCycleCamera}
          onCycleWatch={handleCycleWatch}
          onPause={handlePause}
          onTouchInput={handleTouchInput}
        />
      )}

      <MenuOverlays
        hud={hud}
        selectedTrack={selectedTrack}
        selectedTeam={selectedTeam}
        selectedDifficulty={selectedDifficulty}
        selectedLaps={selectedLaps}
        onSelectTrack={handleSelectTrack}
        onSelectTeam={setSelectedTeam}
        onSelectDifficulty={setSelectedDifficulty}
        onSelectLaps={setSelectedLaps}
        onStartRace={handleStartRace}
        onResume={handleResume}
        onRestart={handleStartRace}
        onMainMenu={handleMainMenu}
      />
    </div>
  );
}
