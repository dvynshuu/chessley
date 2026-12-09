import React, { useState, useEffect } from 'react';
import { ChessComClient, ChessComGameSummary } from '../../integrations/chesscom/ChessComClient';
import { FEATURED_GAMES, FeaturedGame, GameResolver } from '../../integrations/chesscom/GameResolver';
import { ChessGameModel } from '../../chess/ChessGame';
import { PieceColor } from '../../chess/types';
import { X, Search, FileText, Globe, Star, ArrowRight, Loader2 } from 'lucide-react';

interface GameImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadPgn: (
    pgn: string,
    source: 'chesscom' | 'pgn' | 'manual',
    preferredOrientation?: PieceColor
  ) => void;
}

type ImportTab = 'username' | 'pgn' | 'url' | 'featured';

export const GameImportModal: React.FC<GameImportModalProps> = ({
  isOpen,
  onClose,
  onLoadPgn,
}) => {
  const [tab, setTab] = useState<ImportTab>('featured');
  const [username, setUsername] = useState('hikaru');
  const [searchedUser, setSearchedUser] = useState('');
  const [gameUrl, setGameUrl] = useState('');
  const [pgnInput, setPgnInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedGames, setFetchedGames] = useState<ChessComGameSummary[]>([]);
  const [urlGames, setUrlGames] = useState<ChessComGameSummary[]>([]);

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

  const tryValidateAndLoad = (
    rawPgn: string,
    source: 'chesscom' | 'pgn' | 'manual',
    preferredOrientation: PieceColor = 'w'
  ) => {
    try {
      // Validate parse before committing and closing modal
      ChessGameModel.parsePgn(rawPgn, source);
      onLoadPgn(rawPgn, source, preferredOrientation);
      setError(null);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not parse PGN or FEN. Please check the notation and try again.');
    }
  };

  const handleFetchUserGames = async () => {
    const clean = username.trim();
    if (!clean) {
      setError('Please enter a Chess.com username.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const games = await ChessComClient.getRecentGames(clean, 15);
      if (games.length === 0) {
        setError(`No recent games found for “${clean}”.`);
      }
      setSearchedUser(clean.toLowerCase());
      setFetchedGames(games);
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch games from Chess.com');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResolveUrl = async () => {
    if (!gameUrl.trim()) {
      setError('Please enter a Lichess game URL or Chess.com member URL.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setUrlGames([]);
    try {
      const res = await GameResolver.resolveUrl(gameUrl);
      if (res.kind === 'pgn') {
        tryValidateAndLoad(res.pgn, res.source, 'w');
      } else {
        setSearchedUser(res.username.toLowerCase());
        setUrlGames(res.games);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not resolve URL.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadPgnSubmit = () => {
    if (!pgnInput.trim()) {
      setError('Please paste a valid PGN or FEN.');
      return;
    }
    tryValidateAndLoad(pgnInput.trim(), 'pgn', 'w');
  };

  const handleFeaturedSelect = (featured: FeaturedGame) => {
    tryValidateAndLoad(featured.pgn, 'pgn', 'w');
  };

  const handleChessComGameSelect = (g: ChessComGameSummary) => {
    const orientation: PieceColor =
      searchedUser && g.black.username.toLowerCase() === searchedUser ? 'b' : 'w';
    tryValidateAndLoad(g.pgn, 'chesscom', orientation);
  };

  const renderGameList = (games: ChessComGameSummary[], headerText: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '320px', overflowY: 'auto' }}>
      <div style={{ fontSize: '12px', color: '#9e9c99', fontWeight: 600 }}>{headerText}</div>
      {games.map((g) => (
        <button
          key={g.id}
          type="button"
          aria-label={`Select game ${g.white.username} versus ${g.black.username}`}
          onClick={() => handleChessComGameSelect(g)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            backgroundColor: '#302e2b',
            borderRadius: '6px',
            border: '1px solid #3c3a37',
            cursor: 'pointer',
            textAlign: 'left',
            width: '100%',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = '#81b64c';
            e.currentTarget.style.backgroundColor = '#363431';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = '#3c3a37';
            e.currentTarget.style.backgroundColor = '#302e2b';
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
              {g.white.username} ({g.white.rating || '?'}) vs {g.black.username} ({g.black.rating || '?'})
            </div>
            <div className="tabular-nums" style={{ fontSize: '11px', color: '#9e9c99', marginTop: '2px' }}>
              {g.date} • {g.timeControl} •{' '}
              {g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '1/2-1/2'}
            </div>
          </div>
          <span
            style={{
              padding: '4px 10px',
              backgroundColor: '#81b64c',
              borderRadius: '4px',
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: 700,
              flexShrink: 0,
              marginLeft: '12px',
            }}
          >
            Review
          </span>
        </button>
      ))}
    </div>
  );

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
        zIndex: 50,
        padding: '16px',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-modal-title"
        style={{
          width: '100%',
          maxWidth: '660px',
          maxHeight: '90vh',
          backgroundColor: '#262421',
          borderRadius: '8px',
          border: '1px solid #3c3a37',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.75)',
          color: '#ffffff',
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
          <h2 id="import-modal-title" style={{ fontSize: '17px', fontWeight: 800, margin: 0 }}>
            Load Game
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            style={{
              background: 'none',
              border: 'none',
              color: '#9e9c99',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#363431';
              e.currentTarget.style.color = '#ffffff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = '#9e9c99';
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Game import sources"
          style={{
            display: 'flex',
            overflowX: 'auto',
            borderBottom: '1px solid #363431',
            backgroundColor: '#21201d',
            scrollbarWidth: 'none',
          }}
        >
          {[
            { id: 'featured' as const, label: 'Featured Games', icon: Star },
            { id: 'username' as const, label: 'Chess.com', icon: Search },
            { id: 'pgn' as const, label: 'Paste PGN / FEN', icon: FileText },
            { id: 'url' as const, label: 'Game URL', icon: Globe },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active}
                aria-controls={`tabpanel-${t.id}`}
                onClick={() => {
                  setTab(t.id);
                  setError(null);
                }}
                style={{
                  flex: '1 0 auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '11px 14px',
                  whiteSpace: 'nowrap',
                  backgroundColor: active ? '#262421' : 'transparent',
                  border: 'none',
                  borderBottom: active ? '3px solid #81b64c' : '3px solid transparent',
                  color: active ? '#ffffff' : '#9e9c99',
                  fontSize: '13px',
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer',
                }}
              >
                <Icon size={15} color={active ? '#81b64c' : '#9e9c99'} aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`tabpanel-${tab}`}
          aria-labelledby={`tab-${tab}`}
          style={{
            padding: '18px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          {error && (
            <div
              role="alert"
              aria-live="polite"
              style={{
                padding: '10px 14px',
                backgroundColor: 'rgba(250, 65, 45, 0.16)',
                border: '1px solid #fa412d',
                borderRadius: '6px',
                fontSize: '13px',
                color: '#ffb4aa',
              }}
            >
              {error}
            </div>
          )}

          {tab === 'featured' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '13px', color: '#c3c2c0' }}>
                Select a classic masterpiece for instant Stockfish 19 Game Review:
              </div>

              {FEATURED_GAMES.map((fg) => (
                <button
                  key={fg.title}
                  type="button"
                  aria-label={`Load featured game: ${fg.title} (${fg.year})`}
                  onClick={() => handleFeaturedSelect(fg)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '13px 15px',
                    backgroundColor: '#302e2b',
                    borderRadius: '6px',
                    border: '1px solid #3c3a37',
                    cursor: 'pointer',
                    textAlign: 'left',
                    width: '100%',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#81b64c';
                    e.currentTarget.style.backgroundColor = '#363431';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#3c3a37';
                    e.currentTarget.style.backgroundColor = '#302e2b';
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#ffffff' }}>
                      {fg.title} ({fg.year})
                    </div>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#96bc4b', marginTop: '2px' }}>
                      {fg.white} vs {fg.black} • {fg.subtitle}
                    </div>
                    <div style={{ fontSize: '12px', color: '#c3c2c0', marginTop: '4px' }}>
                      {fg.description}
                    </div>
                  </div>
                  <ArrowRight size={18} color="#81b64c" aria-hidden="true" style={{ flexShrink: 0, marginLeft: '12px' }} />
                </button>
              ))}
            </div>
          )}

          {tab === 'username' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label htmlFor="import-username" className="sr-only">
                Chess.com Username
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  id="import-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter Chess.com username (e.g. hikaru, magnuscarlsen)…"
                  onKeyDown={(e) => e.key === 'Enter' && handleFetchUserGames()}
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    backgroundColor: '#363431',
                    border: '1px solid #484541',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '13px',
                  }}
                />
                <button
                  type="button"
                  className="chesscom-btn-green"
                  aria-label="Fetch games from Chess.com archives"
                  onClick={handleFetchUserGames}
                  disabled={isLoading}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '10px 18px',
                    fontSize: '13px',
                    opacity: isLoading ? 0.7 : 1,
                  }}
                >
                  {isLoading ? (
                    <Loader2 size={16} className="spin" aria-hidden="true" />
                  ) : (
                    <Search size={16} aria-hidden="true" />
                  )}
                  Fetch Games
                </button>
              </div>

              {fetchedGames.length > 0 &&
                renderGameList(fetchedGames, 'Recent games from Chess.com archives:')}
            </div>
          )}

          {tab === 'pgn' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label htmlFor="import-pgn" className="sr-only">
                PGN or FEN Content
              </label>
              <textarea
                id="import-pgn"
                name="pgn"
                autoComplete="off"
                spellCheck={false}
                value={pgnInput}
                onChange={(e) => setPgnInput(e.target.value)}
                placeholder="Paste your PGN or FEN here (e.g. 1. e4 e5 2. Nf3 Nc6 3. Bb5…)…"
                rows={8}
                style={{
                  width: '100%',
                  padding: '12px',
                  backgroundColor: '#363431',
                  border: '1px solid #484541',
                  borderRadius: '6px',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontFamily: "'JetBrains Mono', monospace",
                  resize: 'vertical',
                }}
              />
              <button
                type="button"
                className="chesscom-btn-green"
                onClick={handleLoadPgnSubmit}
                style={{
                  padding: '10px 20px',
                  fontSize: '13px',
                  alignSelf: 'flex-end',
                }}
              >
                Load Game
              </button>
            </div>
          )}

          {tab === 'url' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label htmlFor="import-url" className="sr-only">
                Game or Profile URL
              </label>
              <div style={{ fontSize: '13px', color: '#c3c2c0' }}>
                Paste a Lichess game URL or a Chess.com member profile URL:
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  id="import-url"
                  name="gameUrl"
                  type="url"
                  autoComplete="off"
                  spellCheck={false}
                  value={gameUrl}
                  onChange={(e) => setGameUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleResolveUrl()}
                  placeholder="https://lichess.org/abcdefgh or https://www.chess.com/member/hikaru"
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    backgroundColor: '#363431',
                    border: '1px solid #484541',
                    borderRadius: '6px',
                    color: '#ffffff',
                    fontSize: '13px',
                  }}
                />
                <button
                  type="button"
                  className="chesscom-btn-green"
                  onClick={handleResolveUrl}
                  disabled={isLoading}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '10px 18px',
                    fontSize: '13px',
                    opacity: isLoading ? 0.7 : 1,
                  }}
                >
                  {isLoading ? (
                    <Loader2 size={16} className="spin" aria-hidden="true" />
                  ) : (
                    <Globe size={16} aria-hidden="true" />
                  )}
                  Load URL
                </button>
              </div>
              <div style={{ fontSize: '12px', color: '#9e9c99', lineHeight: 1.45 }}>
                Supports direct Lichess game imports and Chess.com player profile links. For individual Chess.com game links, search either player’s username on the Chess.com tab.
              </div>

              {urlGames.length > 0 &&
                renderGameList(urlGames, `Recent games for ${searchedUser}:`)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
