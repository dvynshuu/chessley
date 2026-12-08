import React, { useEffect, useState } from 'react';
import { ChessleyLogo } from './ChessleyLogo';

interface SplashScreenProps {
  onComplete?: () => void;
  minDurationMs?: number;
  forceShow?: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  minDurationMs = 1500,
  forceShow = false,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [progress, setProgress] = useState(18);
  const [statusText, setStatusText] = useState('Starting Stockfish 19 Engine…');

  useEffect(() => {
    const hasSeen = sessionStorage.getItem('chessley_splash_viewed');
    if (hasSeen && !forceShow) {
      if (onComplete) onComplete();
      return;
    }

    setIsVisible(true);

    const step1 = setTimeout(() => {
      setProgress(58);
      setStatusText('Loading Chessboard & Evaluation Engine…');
    }, minDurationMs * 0.32);

    const step2 = setTimeout(() => {
      setProgress(100);
      setStatusText('Ready for Game Review');
    }, minDurationMs * 0.78);

    const finishTimer = setTimeout(() => {
      dismiss();
    }, minDurationMs + 250);

    return () => {
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(finishTimer);
    };
  }, [minDurationMs, forceShow, onComplete]);

  const dismiss = () => {
    sessionStorage.setItem('chessley_splash_viewed', 'true');
    setIsFadingOut(true);
    setTimeout(() => {
      setIsVisible(false);
      if (onComplete) onComplete();
    }, 320);
  };

  useEffect(() => {
    if (!isVisible) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        dismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <div
      role="dialog"
      aria-label="Chessley Startup Screen"
      onClick={dismiss}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: '#302e2b',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        opacity: isFadingOut ? 0 : 1,
        transition: 'opacity 0.3s ease',
        pointerEvents: isFadingOut ? 'none' : 'auto',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: '20px',
          right: '24px',
          fontSize: '12px',
          fontWeight: 600,
          color: '#c3c2c0',
          padding: '6px 12px',
          borderRadius: '6px',
          backgroundColor: '#262421',
          border: '1px solid #3c3a37',
        }}
      >
        Click or press Space to skip
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '18px',
          maxWidth: '380px',
          width: '90%',
          textAlign: 'center',
        }}
      >
        <ChessleyLogo size={76} />

        <div>
          <h1
            style={{
              fontSize: '30px',
              fontWeight: 800,
              letterSpacing: '-0.4px',
              margin: 0,
              fontFamily: "'Montserrat', 'Inter', sans-serif",
              color: '#ffffff',
            }}
          >
            Chessley
          </h1>
          <div style={{ fontSize: '13px', fontWeight: 600, color: '#9e9c99', marginTop: '4px' }}>
            Game Review &amp; Stockfish 19 Analysis
          </div>
        </div>

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
          <div
            style={{
              width: '100%',
              height: '6px',
              backgroundColor: '#21201d',
              borderRadius: '4px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${progress}%`,
                height: '100%',
                backgroundColor: '#81b64c',
                borderRadius: '4px',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
          <div
            className="tabular-nums"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12px',
              color: '#9e9c99',
            }}
          >
            <span>{statusText}</span>
            <span style={{ color: '#81b64c', fontWeight: 700 }}>{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
