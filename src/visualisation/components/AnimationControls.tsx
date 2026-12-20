import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
} from 'lucide-react';
import { PLAYBACK_SPEEDS, type SimulationEngineApi } from '../hooks/useSimulationEngine';
import type { PlaybackSpeed } from '../types/visualiser';

interface AnimationControlsProps<TState> {
  engine: SimulationEngineApi<TState>;
  compact?: boolean;
  onResetCustom?: () => void;
}

export function AnimationControls<TState>({
  engine,
  compact = false,
  onResetCustom,
}: AnimationControlsProps<TState>) {
  const {
    currentIndex,
    totalSteps,
    isPlaying,
    speed,
    togglePlay,
    nextStep,
    prevStep,
    restart,
    replay,
    seekTo,
    setSpeed,
    reset,
  } = engine;

  const maxIndex = Math.max(0, totalSteps - 1);

  return (
    <div
      className="rounded-[14px] border border-[#DCE4DF] bg-white p-2.5 sm:p-4 space-y-2 sm:space-y-3"
      aria-label="Simulation playback controls"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={restart}
            disabled={currentIndex === 0}
            aria-label="Restart to step 0"
            title="Restart"
            className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-[9px] border border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <SkipBack className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={prevStep}
            disabled={currentIndex <= 0}
            aria-label="Previous step"
            title="Previous Step"
            className="inline-flex items-center justify-center w-9 h-9 rounded-[9px] border border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <StepBack className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            disabled={totalSteps <= 1}
            aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
            className="cta-lime inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-[9px] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={nextStep}
            disabled={currentIndex >= maxIndex}
            aria-label="Next step"
            title="Next Step"
            className="inline-flex items-center justify-center w-9 h-9 rounded-[9px] border border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <StepForward className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={replay}
            disabled={totalSteps <= 1}
            aria-label="Replay simulation from beginning"
            title="Replay"
            className="hidden sm:inline-flex items-center gap-1 px-2.5 h-9 rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs font-semibold text-[#14213D] hover:border-[#086B57] disabled:opacity-40 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
            {!compact ? <span>Replay</span> : null}
          </button>

          <button
            type="button"
            onClick={() => {
              reset();
              onResetCustom?.();
            }}
            aria-label="Reset simulation"
            className="inline-flex items-center gap-1 px-2 sm:px-2.5 h-9 rounded-[9px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#52615D] hover:text-[#14213D] hover:border-[#086B57] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono font-bold text-[#14213D] tabular-nums whitespace-nowrap">
            {totalSteps === 0 ? 0 : currentIndex + 1} / {totalSteps}
          </span>
          <label className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono text-[#52615D]">
            <span>Speed</span>
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value) as PlaybackSpeed)}
              className="rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 text-xs font-mono font-bold text-[#14213D] min-h-[34px]"
            >
              {PLAYBACK_SPEEDS.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}x
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {totalSteps > 1 ? (
        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline text-[10px] font-mono uppercase text-[#52615D] shrink-0">
            Timeline
          </span>
          <input
            type="range"
            min={0}
            max={maxIndex}
            step={1}
            value={Math.min(currentIndex, maxIndex)}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Seek simulation timeline"
            className="w-full accent-[#086B57] cursor-pointer"
          />
          <select
            aria-label="Playback speed mobile"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value) as PlaybackSpeed)}
            className="sm:hidden rounded-[7px] border border-[#DCE4DF] bg-[#F9FAF7] px-1.5 py-0.5 text-[11px] font-mono font-bold text-[#14213D] shrink-0"
          >
            {PLAYBACK_SPEEDS.map((sp) => (
              <option key={sp} value={sp}>
                {sp}x
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  );
}
