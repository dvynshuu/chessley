import React, { useState, useEffect } from 'react';
import { X, Copy, Check, FileText, Code, Download } from 'lucide-react';
import { ChessGame, MoveAnalysis } from '../../chess/types';
import { exportAnnotatedPgn, exportRawPgn } from '../../chess/PgnParser';

interface ExportModalProps {
  game: ChessGame;
  analyses: Record<number, MoveAnalysis>;
  currentFen: string;
  isOpen: boolean;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  game,
  analyses,
  currentFen,
  isOpen,
  onClose,
}) => {
  const [copiedType, setCopiedType] = useState<string | null>(null);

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

  const annotatedPgn = exportAnnotatedPgn(game, analyses);
  const rawPgn = exportRawPgn(game);
  const jsonExport = JSON.stringify({ game, analyses, exportedAt: new Date().toISOString() }, null, 2);

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Fallback copy via temporary textarea if clipboard permission unavailable
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedType(type);
        setTimeout(() => setCopiedType(null), 2000);
      } finally {
        ta.remove();
      }
    }
  };

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const slug = `${game.white.name}-vs-${game.black.name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'chessley-game';

  const renderRow = (
    title: string,
    subtitle: string,
    keyId: string,
    payload: string,
    icon: React.ReactNode,
    ariaLabel: string,
    downloadSpec?: { filename: string; mime: string }
  ) => {
    const isCopied = copiedType === keyId;
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 14px',
          backgroundColor: '#302e2b',
          borderRadius: '6px',
          border: '1px solid #3c3a37',
          gap: '12px',
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
            {icon}
            {title}
          </div>
          <div
            style={{
              fontSize: '11px',
              color: '#9e9c99',
              marginTop: '2px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {subtitle}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          {downloadSpec && (
            <button
              type="button"
              className="chesscom-btn-dark"
              aria-label={`Download ${title}`}
              title={`Download ${downloadSpec.filename}`}
              onClick={() => downloadFile(payload, downloadSpec.filename, downloadSpec.mime)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 10px',
                fontSize: '12px',
              }}
            >
              <Download size={14} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="chesscom-btn-green"
            aria-live="polite"
            aria-label={ariaLabel}
            onClick={() => void copyToClipboard(payload, keyId)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '7px 12px',
              fontSize: '12px',
            }}
          >
            {isCopied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {isCopied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    );
  };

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
        aria-labelledby="export-modal-title"
        style={{
          width: '100%',
          maxWidth: '560px',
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
          <h2 id="export-modal-title" style={{ fontSize: '17px', fontWeight: 800, margin: 0 }}>
            Share &amp; Export
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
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

        <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {renderRow(
            'Annotated PGN',
            'Includes Stockfish evaluations and move classification notes',
            'annotated',
            annotatedPgn,
            <FileText size={16} color="#81b64c" aria-hidden="true" />,
            'Copy annotated PGN to clipboard',
            { filename: `${slug}-annotated.pgn`, mime: 'application/x-chess-pgn' }
          )}
          {renderRow(
            'Raw PGN',
            'Original game moves and headers',
            'raw',
            rawPgn,
            <FileText size={16} color="#f7c631" aria-hidden="true" />,
            'Copy raw PGN to clipboard',
            { filename: `${slug}.pgn`, mime: 'application/x-chess-pgn' }
          )}
          {renderRow(
            'JSON Analysis Dump',
            'Full evaluation metrics for every ply',
            'json',
            jsonExport,
            <Code size={16} color="#c3c2c0" aria-hidden="true" />,
            'Copy JSON analysis to clipboard',
            { filename: `${slug}-analysis.json`, mime: 'application/json' }
          )}
          {renderRow(
            'Current FEN',
            currentFen,
            'fen',
            currentFen,
            <FileText size={16} color="#5c8bb0" aria-hidden="true" />,
            'Copy current FEN to clipboard'
          )}
        </div>
      </div>
    </div>
  );
};
