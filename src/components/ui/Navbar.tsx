import React from 'react';
import {
  Play,
  Pause,
  Upload,
  Award,
  Download,
  Settings,
  RotateCcw,
  Volume2,
  VolumeX,
  Search,
} from 'lucide-react';
import { AnalysisGlobalStatus } from '../../state/analysisStore';
import { ChessleyLogo } from './ChessleyLogo';

interface NavbarProps {
  analysisStatus: AnalysisGlobalStatus;
  progressPercent: number;
  hasAnalyses: boolean;
  soundEnabled: boolean;
  activeSidebarTab: 'analysis' | 'review';
  onSelectSidebarTab: (tab: 'analysis' | 'review') => void;
  onStartAnalysis: () => void;
  onPauseAnalysis: () => void;
  onResumeAnalysis: () => void;
  onOpenImport: () => void;
  onOpenSummary: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  onFlipBoard: () => void;
  onToggleSound: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  analysisStatus,
  progressPercent,
  hasAnalyses,
  soundEnabled,
  activeSidebarTab,
  onSelectSidebarTab,
  onStartAnalysis,
  onPauseAnalysis,
  onResumeAnalysis,
  onOpenImport,
  onOpenSummary,
  onOpenExport,
  onOpenSettings,
  onFlipBoard,
  onToggleSound,
}) => {
  const navItems = [
    {
      id: 'analysis',
      label: 'Analysis',
      icon: Search,
      active: activeSidebarTab === 'analysis',
      onClick: () => onSelectSidebarTab('analysis'),
    },
    {
      id: 'review',
      label: 'Game Review',
      icon: Award,
      active: activeSidebarTab === 'review',
      onClick: () => {
        if (hasAnalyses) {
          onSelectSidebarTab('review');
        } else {
          onStartAnalysis();
        }
      },
    },
    {
      id: 'import',
      label: 'Import',
      icon: Upload,
      active: false,
      onClick: onOpenImport,
    },
    {
      id: 'export',
      label: 'Share / PGN',
      icon: Download,
      active: false,
      onClick: onOpenExport,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      active: false,
      onClick: onOpenSettings,
    },
  ];

  return (
    <>
      {/* ── Desktop Chess.com Left Navigation Rail ── */}
      <aside className="chesscom-left-rail" aria-label="Primary navigation">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* Brand Header */}
          <div style={{ padding: '6px 14px 12px 14px' }}>
            <ChessleyLogo size={32} withWordmark />
          </div>

          {/* Primary Action Button */}
          <div style={{ padding: '0 10px 8px 10px' }}>
            {analysisStatus === 'idle' && (
              <button
                type="button"
                className="chesscom-btn-green"
                onClick={onStartAnalysis}
                aria-label="Start Game Review"
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Play size={14} fill="#ffffff" aria-hidden="true" />
                <span className="rail-label">Review</span>
              </button>
            )}

            {analysisStatus === 'analyzing' && (
              <button
                type="button"
                className="chesscom-btn-dark"
                onClick={onPauseAnalysis}
                aria-label={`Pause analysis at ${progressPercent}%`}
                style={{
                  width: '100%',
                  padding: '9px 8px',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Pause size={14} aria-hidden="true" />
                <span className="rail-label tabular-nums">{progressPercent}%</span>
              </button>
            )}

            {analysisStatus === 'paused' && (
              <button
                type="button"
                className="chesscom-btn-green"
                onClick={onResumeAnalysis}
                aria-label="Resume game review"
                style={{
                  width: '100%',
                  padding: '9px 8px',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Play size={14} fill="#ffffff" aria-hidden="true" />
                <span className="rail-label">Resume</span>
              </button>
            )}

            {analysisStatus === 'complete' && (
              <button
                type="button"
                className="chesscom-btn-green"
                onClick={onOpenSummary}
                aria-label="Open full game report"
                style={{
                  width: '100%',
                  padding: '9px 8px',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Award size={15} aria-hidden="true" />
                <span className="rail-label">Report</span>
              </button>
            )}
          </div>

          {/* Rail Menu Items */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="rail-nav-btn"
                  onClick={item.onClick}
                  aria-current={item.active ? 'page' : undefined}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    width: '100%',
                    padding: '10px 14px',
                    border: 'none',
                    borderLeft: item.active ? '3px solid #81b64c' : '3px solid transparent',
                    backgroundColor: item.active ? '#302e2b' : 'transparent',
                    color: item.active ? '#ffffff' : '#c3c2c0',
                    fontSize: '13px',
                    fontWeight: item.active ? 700 : 600,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                  onMouseEnter={(e) => {
                    if (!item.active) {
                      e.currentTarget.style.backgroundColor = '#2e2c29';
                      e.currentTarget.style.color = '#ffffff';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!item.active) {
                      e.currentTarget.style.backgroundColor = 'transparent';
                      e.currentTarget.style.color = '#c3c2c0';
                    }
                  }}
                >
                  <Icon
                    size={18}
                    color={item.active ? '#81b64c' : '#9e9c99'}
                    aria-hidden="true"
                    style={{ flexShrink: 0 }}
                  />
                  <span className="rail-label">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility Actions */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            borderTop: '1px solid #363431',
            paddingTop: '8px',
          }}
        >
          <button
            type="button"
            className="rail-nav-btn"
            onClick={onFlipBoard}
            title="Flip Board"
            aria-label="Flip board orientation"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              width: '100%',
              padding: '9px 14px',
              border: 'none',
              backgroundColor: 'transparent',
              color: '#9e9c99',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              textAlign: 'left',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#2e2c29';
              e.currentTarget.style.color = '#ffffff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = '#9e9c99';
            }}
          >
            <RotateCcw size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span className="rail-label">Flip Board</span>
          </button>

          <button
            type="button"
            className="rail-nav-btn"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute Sounds' : 'Enable Sounds'}
            aria-label={soundEnabled ? 'Mute board sounds' : 'Enable board sounds'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              width: '100%',
              padding: '9px 14px',
              border: 'none',
              backgroundColor: 'transparent',
              color: '#9e9c99',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              textAlign: 'left',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#2e2c29';
              e.currentTarget.style.color = '#ffffff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = '#9e9c99';
            }}
          >
            {soundEnabled ? (
              <Volume2 size={17} color="#81b64c" aria-hidden="true" style={{ flexShrink: 0 }} />
            ) : (
              <VolumeX size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
            )}
            <span className="rail-label">{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
        </div>
      </aside>

      {/* ── Mobile / Tablet Chess.com Top Bar ── */}
      <header
        className="chesscom-mobile-header"
        style={{
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px',
          paddingTop: 'max(8px, env(safe-area-inset-top, 8px))',
          backgroundColor: '#262421',
          borderBottom: '1px solid #1b1a17',
          position: 'sticky',
          top: 0,
          zIndex: 40,
          gap: '8px',
        }}
      >
        <ChessleyLogo size={30} withWordmark />

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {analysisStatus === 'idle' && (
            <button
              type="button"
              className="chesscom-btn-green"
              onClick={onStartAnalysis}
              aria-label="Start Game Review"
              style={{
                padding: '7px 14px',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Play size={13} fill="#ffffff" aria-hidden="true" />
              <span>Review</span>
            </button>
          )}

          {analysisStatus === 'analyzing' && (
            <button
              type="button"
              className="chesscom-btn-dark"
              onClick={onPauseAnalysis}
              aria-label={`Pause analysis at ${progressPercent}%`}
              style={{
                padding: '7px 12px',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Pause size={13} aria-hidden="true" />
              <span className="tabular-nums">{progressPercent}%</span>
            </button>
          )}

          {analysisStatus === 'paused' && (
            <button
              type="button"
              className="chesscom-btn-green"
              onClick={onResumeAnalysis}
              style={{
                padding: '7px 12px',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Play size={13} fill="#ffffff" aria-hidden="true" />
              <span>Resume</span>
            </button>
          )}

          {analysisStatus === 'complete' && (
            <button
              type="button"
              className="chesscom-btn-green"
              onClick={onOpenSummary}
              style={{
                padding: '7px 12px',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Award size={14} aria-hidden="true" />
              <span>Report</span>
            </button>
          )}

          <button
            type="button"
            className="chesscom-btn-dark"
            onClick={onOpenImport}
            title="Import Game"
            aria-label="Import Game"
            style={{
              padding: '7px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '12px',
            }}
          >
            <Upload size={15} aria-hidden="true" />
            <span className="mobile-btn-label">Import</span>
          </button>

          <button
            type="button"
            className="chesscom-btn-dark"
            onClick={onFlipBoard}
            title="Flip Board"
            aria-label="Flip Board"
            style={{
              width: '34px',
              height: '34px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="chesscom-btn-dark"
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Open Settings"
            style={{
              width: '34px',
              height: '34px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Settings size={15} aria-hidden="true" />
          </button>
        </div>
      </header>
    </>
  );
};
