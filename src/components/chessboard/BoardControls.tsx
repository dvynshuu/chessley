import React, { useEffect, useState } from 'react';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  Settings,
  Download,
} from 'lucide-react';

interface BoardControlsProps {
  currentPly: number;
  totalPlies: number;
  onFirst: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLast: () => void;
  onFlipBoard?: () => void;
  onOpenExport?: () => void;
  onOpenSettings?: () => void;
  autoplayIntervalMs?: number;
  compact?: boolean;
}

export const BoardControls: React.FC<BoardControlsProps> = ({
  currentPly,
  totalPlies,
  onFirst,
  onPrev,
  onNext,
  onLast,
  onFlipBoard,
  onOpenExport,
  onOpenSettings,
  autoplayIntervalMs = 800,
  compact = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    if (currentPly >= totalPlies) {
      setIsPlaying(false);
      return;
    }
    const timer = setInterval(() => {
      onNext();
    }, autoplayIntervalMs);
    return () => clearInterval(timer);
  }, [isPlaying, currentPly, totalPlies, onNext, autoplayIntervalMs]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNext();
      } else if (e.key === 'Home') {
        e.preventDefault();
        onFirst();
      } else if (e.key === 'End') {
        e.preventDefault();
        onLast();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onPrev, onNext, onFirst, onLast]);

  const navBtnStyle = (disabled: boolean): React.CSSProperties => ({
    flex: 1,
    height: compact ? '38px' : '40px',
    backgroundColor: '#363431',
    border: 'none',
    borderRadius: '5px',
    color: disabled ? '#62605d' : '#e7e5e4',
    cursor: disabled ? 'default' : 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  });

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        backgroundColor: '#21201d',
        borderTop: '1px solid #1b1a17',
        padding: compact ? '8px 10px' : '10px 14px',
        width: '100%',
        borderRadius: compact ? '6px' : '0',
      }}
    >
      {onFlipBoard && (
        <button
          type="button"
          onClick={onFlipBoard}
          title="Flip Board"
          aria-label="Flip board"
          style={{
            width: '38px',
            height: compact ? '38px' : '40px',
            backgroundColor: '#2c2a27',
            border: 'none',
            borderRadius: '5px',
            color: '#c3c2c0',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#3c3a37';
            e.currentTarget.style.color = '#ffffff';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#2c2a27';
            e.currentTarget.style.color = '#c3c2c0';
          }}
        >
          <RotateCcw size={16} aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        onClick={onFirst}
        disabled={currentPly === 0}
        title="First Move (Home)"
        aria-label="First move (Home)"
        style={navBtnStyle(currentPly === 0)}
        onMouseEnter={(e) => {
          if (currentPly > 0) e.currentTarget.style.backgroundColor = '#454340';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#363431';
        }}
      >
        <ChevronFirst size={19} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onPrev}
        disabled={currentPly === 0}
        title="Previous Move (←)"
        aria-label="Previous move (Left arrow)"
        style={navBtnStyle(currentPly === 0)}
        onMouseEnter={(e) => {
          if (currentPly > 0) e.currentTarget.style.backgroundColor = '#454340';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#363431';
        }}
      >
        <ChevronLeft size={20} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => setIsPlaying((p) => !p)}
        title="Play / Pause (Space)"
        aria-label={isPlaying ? 'Pause autoplay (Space)' : 'Start autoplay (Space)'}
        style={{
          flex: 1.15,
          height: compact ? '38px' : '40px',
          backgroundColor: isPlaying ? '#ffa459' : '#81b64c',
          border: 'none',
          borderRadius: '5px',
          color: '#ffffff',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: isPlaying ? '0 2px 0 #b86724' : '0 2px 0 #45753c',
        }}
      >
        {isPlaying ? <Pause size={17} aria-hidden="true" /> : <Play size={17} fill="#ffffff" aria-hidden="true" />}
      </button>

      <button
        type="button"
        onClick={onNext}
        disabled={currentPly >= totalPlies}
        title="Next Move (→)"
        aria-label="Next move (Right arrow)"
        style={navBtnStyle(currentPly >= totalPlies)}
        onMouseEnter={(e) => {
          if (currentPly < totalPlies) e.currentTarget.style.backgroundColor = '#454340';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#363431';
        }}
      >
        <ChevronRight size={20} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onLast}
        disabled={currentPly >= totalPlies}
        title="Last Move (End)"
        aria-label="Last move (End)"
        style={navBtnStyle(currentPly >= totalPlies)}
        onMouseEnter={(e) => {
          if (currentPly < totalPlies) e.currentTarget.style.backgroundColor = '#454340';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#363431';
        }}
      >
        <ChevronLast size={19} aria-hidden="true" />
      </button>

      {onOpenExport && (
        <button
          type="button"
          onClick={onOpenExport}
          title="Share / Export PGN"
          aria-label="Share or export PGN"
          style={{
            width: '38px',
            height: compact ? '38px' : '40px',
            backgroundColor: '#2c2a27',
            border: 'none',
            borderRadius: '5px',
            color: '#c3c2c0',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#3c3a37';
            e.currentTarget.style.color = '#ffffff';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#2c2a27';
            e.currentTarget.style.color = '#c3c2c0';
          }}
        >
          <Download size={16} aria-hidden="true" />
        </button>
      )}

      {onOpenSettings && (
        <button
          type="button"
          onClick={onOpenSettings}
          title="Settings"
          aria-label="Settings"
          style={{
            width: '38px',
            height: compact ? '38px' : '40px',
            backgroundColor: '#2c2a27',
            border: 'none',
            borderRadius: '5px',
            color: '#c3c2c0',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#3c3a37';
            e.currentTarget.style.color = '#ffffff';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#2c2a27';
            e.currentTarget.style.color = '#c3c2c0';
          }}
        >
          <Settings size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
