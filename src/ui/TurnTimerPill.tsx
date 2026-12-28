import { Timer } from 'lucide-react';

interface TurnTimerPillProps {
  secondsLeft: number;
  enabled: boolean;
  paused: boolean;
  className?: string;
}

/**
 * Countdown pill for the active player's turn timer.
 * Amber when <= 10s remain, pulsing crimson when <= 5s remain, muted when paused.
 */
export function TurnTimerPill({ secondsLeft, enabled, paused, className = '' }: TurnTimerPillProps) {
  if (!enabled) return null;
  const safe = Math.max(0, secondsLeft);
  const danger = !paused && safe <= 5;
  const warn = !paused && safe > 5 && safe <= 10;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  const text = minutes > 0 ? `${minutes}:${String(seconds).padStart(2, '0')}` : `${safe}s`;

  return (
    <span
      className={`timer-pill ${danger ? 'timer-danger' : warn ? 'timer-warn' : ''} ${paused ? 'timer-paused' : ''} ${className}`}
      role="timer"
      aria-label={`Turn timer: ${safe} seconds remaining${paused ? ' (paused)' : ''}`}
      title={paused ? 'Turn timer paused' : `Turn timer: ${safe}s remaining`}
    >
      <Timer size={14} />
      <span>{text}</span>
    </span>
  );
}
