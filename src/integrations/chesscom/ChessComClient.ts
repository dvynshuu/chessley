export interface ChessComGameSummary {
  id: string;
  url: string;
  pgn: string;
  timeControl: string;
  endTime: number;
  date: string;
  white: {
    username: string;
    rating: number;
    result: string;
  };
  black: {
    username: string;
    rating: number;
    result: string;
  };
}

export class ChessComClient {
  private static readonly BASE_URL = 'https://api.chess.com/pub';

  /**
   * Retrieves list of monthly archive URLs for a username.
   */
  public static async getArchives(username: string): Promise<string[]> {
    const cleanUser = username.trim().toLowerCase();
    const url = `${this.BASE_URL}/player/${encodeURIComponent(cleanUser)}/games/archives`;

    const res = await fetch(url);
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error(`Chess.com user "${cleanUser}" not found.`);
      }
      throw new Error(`Chess.com API error (${res.status}): ${res.statusText}`);
    }

    const data = await res.json();
    return Array.isArray(data.archives) ? data.archives : [];
  }

  /**
   * Retrieves games from a monthly archive URL.
   */
  public static async getMonthlyGames(archiveUrl: string): Promise<ChessComGameSummary[]> {
    const res = await fetch(archiveUrl);
    if (!res.ok) {
      throw new Error(`Failed to load archive: ${res.statusText}`);
    }

    const data = await res.json();
    const games = Array.isArray(data.games) ? data.games : [];

    return games
      .filter((g: any) => Boolean(g?.pgn))
      .map((g: any) => {
        const dateStr = g.end_time ? new Date(g.end_time * 1000).toISOString().split('T')[0] : '';
        return {
          id: g.url || `chesscom_${g.end_time}`,
          url: g.url || '',
          pgn: g.pgn,
          timeControl: g.time_control || 'Standard',
          endTime: g.end_time || 0,
          date: dateStr,
          white: {
            username: g.white?.username || 'White',
            rating: g.white?.rating || 0,
            result: g.white?.result || '',
          },
          black: {
            username: g.black?.username || 'Black',
            rating: g.black?.rating || 0,
            result: g.black?.result || '',
          },
        };
      })
      .reverse();
  }

  /**
   * Retrieves the most recent games for a given username.
   */
  public static async getRecentGames(username: string, maxGames = 20): Promise<ChessComGameSummary[]> {
    const archives = await this.getArchives(username);
    if (archives.length === 0) {
      return [];
    }

    const latestArchive = archives[archives.length - 1];
    const games = await this.getMonthlyGames(latestArchive);

    if (games.length < maxGames && archives.length > 1) {
      const prevArchive = archives[archives.length - 2];
      const prevGames = await this.getMonthlyGames(prevArchive);
      return [...games, ...prevGames].slice(0, maxGames);
    }

    return games.slice(0, maxGames);
  }
}
