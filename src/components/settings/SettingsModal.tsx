import React, { useEffect } from 'react';
import { X, Sliders, Palette, Volume2, VolumeX, Eye } from 'lucide-react';
import { useSettingsStore, BoardTheme } from '../../state/settingsStore';
import { EngineMode } from '../../engine/stockfish/EngineTypes';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const BOARD_THEME_OPTIONS: Array<{ id: BoardTheme; label: string; light: string; dark: string }> = [
  { id: 'tournament', label: 'Green', light: '#eeeed2', dark: '#769656' },
  { id: 'wood', label: 'Brown', light: '#f0d9b5', dark: '#b58863' },
  { id: 'midnight', label: 'Blue', light: '#eae9d2', dark: '#4b7399' },
  { id: 'dark', label: 'Slate', light: '#dee3e6', dark: '#8ca2ad' },
  { id: 'glass', label: 'Walnut', light: '#d8c3a5', dark: '#8c6239' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const {
    boardTheme,
    engineMode,
    depth,
    multiPv,
    showArrows,
    soundEnabled,
    setBoardTheme,
    setEngineMode,
    setDepth,
    setMultiPv,
    setShowArrows,
    setSoundEnabled,
  } = useSettingsStore();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 55,
        padding: '16px',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        style={{
          width: '100%',
          maxWidth: '500px',
          maxHeight: '90vh',
          backgroundColor: '#262421',
          borderRadius: '8px',
          border: '1px solid #3c3a37',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.75)',
          color: '#ffffff',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            backgroundColor: '#21201d',
            borderBottom: '1px solid #1b1a17',
          }}
        >
          <h2 id="settings-modal-title" style={{ fontSize: '17px', fontWeight: 800, margin: 0 }}>
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            style={{
              background: 'none',
              border: 'none',
              color: '#9e9c99',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '4px',
              display: 'flex',
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Board Theme Swatches */}
          <div>
            <div
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#c3c2c0',
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Palette size={15} color="#81b64c" aria-hidden="true" />
              <span>Board Theme</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
              {BOARD_THEME_OPTIONS.map((t) => {
                const isActive = boardTheme === t.id;
                return (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => setBoardTheme(t.id)}
                    aria-pressed={isActive}
                    style={{
                      padding: '8px 4px',
                      backgroundColor: isActive ? '#363431' : '#302e2b',
                      border: isActive ? '2px solid #81b64c' : '1px solid #3c3a37',
                      borderRadius: '6px',
                      color: isActive ? '#ffffff' : '#c3c2c0',
                      fontSize: '11px',
                      fontWeight: isActive ? 700 : 600,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '3px',
                        overflow: 'hidden',
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gridTemplateRows: '1fr 1fr',
                      }}
                    >
                      <div style={{ backgroundColor: t.light }} />
                      <div style={{ backgroundColor: t.dark }} />
                      <div style={{ backgroundColor: t.dark }} />
                      <div style={{ backgroundColor: t.light }} />
                    </div>
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Engine Strength */}
          <div>
            <div
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#c3c2c0',
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sliders size={15} color="#81b64c" aria-hidden="true" />
                <span>Stockfish 19 Engine Strength</span>
              </span>
              {engineMode === 'custom' && (
                <span className="tabular-nums" style={{ fontSize: '11px', color: '#81b64c' }}>
                  Custom (Depth {depth})
                </span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
              {(['fast', 'balanced', 'deep', 'max'] as EngineMode[]).map((mode) => {
                const isActive = engineMode === mode;
                return (
                  <button
                    type="button"
                    key={mode}
                    onClick={() => setEngineMode(mode)}
                    aria-pressed={isActive}
                    style={{
                      padding: '8px',
                      backgroundColor: isActive ? '#81b64c' : '#302e2b',
                      border: isActive ? '1px solid #95c65f' : '1px solid #3c3a37',
                      borderRadius: '6px',
                      color: isActive ? '#ffffff' : '#c3c2c0',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      textTransform: 'capitalize',
                    }}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>

            <div style={{ marginTop: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                <label htmlFor="settings-depth-slider" style={{ color: '#c3c2c0', cursor: 'pointer' }}>
                  Engine Depth (10 – 30)
                </label>
                <span className="tabular-nums" style={{ fontWeight: 700, color: '#81b64c' }}>
                  {depth}
                </span>
              </div>
              <input
                id="settings-depth-slider"
                type="range"
                min={10}
                max={30}
                value={depth}
                onChange={(e) => setDepth(parseInt(e.target.value, 10))}
                aria-label="Target engine calculation depth"
                style={{ width: '100%', accentColor: '#81b64c', cursor: 'pointer' }}
              />
            </div>

            <div style={{ marginTop: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                <span style={{ color: '#c3c2c0' }}>Engine Lines (MultiPV)</span>
                <span className="tabular-nums" style={{ fontWeight: 700, color: '#81b64c' }}>
                  {multiPv}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {[1, 2, 3].map((count) => {
                  const isActive = multiPv === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setMultiPv(count)}
                      style={{
                        padding: '7px',
                        backgroundColor: isActive ? '#81b64c' : '#302e2b',
                        border: isActive ? '1px solid #95c65f' : '1px solid #3c3a37',
                        borderRadius: '6px',
                        color: isActive ? '#ffffff' : '#c3c2c0',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {count} Line{count > 1 ? 's' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Toggles */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#c3c2c0' }}>
              Board Preferences
            </div>

            <label
              htmlFor="settings-show-arrows"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
            >
              <span style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Eye size={16} color="#9e9c99" aria-hidden="true" />
                Show Best Move &amp; Mistake Arrows
              </span>
              <input
                id="settings-show-arrows"
                type="checkbox"
                checked={showArrows}
                onChange={(e) => setShowArrows(e.target.checked)}
                style={{ accentColor: '#81b64c', transform: 'scale(1.15)', cursor: 'pointer' }}
              />
            </label>

            <label
              htmlFor="settings-sound-enabled"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
            >
              <span style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {soundEnabled ? (
                  <Volume2 size={16} color="#81b64c" aria-hidden="true" />
                ) : (
                  <VolumeX size={16} color="#797774" aria-hidden="true" />
                )}
                Board Move Sounds
              </span>
              <input
                id="settings-sound-enabled"
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                style={{ accentColor: '#81b64c', transform: 'scale(1.15)', cursor: 'pointer' }}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
