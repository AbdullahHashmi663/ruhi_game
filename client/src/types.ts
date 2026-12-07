export interface User {
  id: number;
  username: string;
  display_name: string;
  avatar_color: string;
  friend_code: string;
  created_at?: string;
}

export interface Friend extends User {
  friendshipId: number;
  is_partner: boolean;
  online: boolean;
}

export interface ChatMessage {
  id: number | string;
  sender_id: number;
  recipient_id?: number | null;
  display_name: string;
  username?: string;
  avatar_color: string;
  content: string;
  created_at: string;
}

export interface GameInfo {
  id: string;
  name: string;
  category: 'board' | 'couples' | 'creative' | 'sports';
  tagline: string;
  players: string;
  /** rough length of one match */
  minutes: number;
  has3D: boolean;
  accent: string;
  emoji: string;
}

export interface RoomMember {
  id: number;
  username: string;
  display_name: string;
  avatar_color: string;
  micOn: boolean;
  camOn: boolean;
  /** false while the member's seat is held during a reconnect grace period */
  connected?: boolean;
}

export interface RoomState {
  code: string;
  hostId: number;
  activeGameId: string;
  /** a competitive match has moves on the board: resetting/switching/leaving forfeits it */
  matchInProgress?: boolean;
  /** running tally for rematches of the current game */
  series: { gameId: string; wins: Record<string, number>; draws: number } | null;
  turnTimerSec: number;
  turnRemainingMs: number | null;
  /** user id allowed to request an undo of the last move, if any */
  canUndo: number | null;
  undoRequestFrom: number | null;
  members: RoomMember[];
  chat: ChatMessage[];
}

export interface InvitePayload {
  from: {
    id: number;
    display_name: string;
    username: string;
    avatar_color: string;
  };
  roomCode: string;
  gameName: string;
  gameEmoji: string;
}

export interface ScoreRow {
  game_id: string;
  wins: number;
  losses: number;
  draws: number;
  opponent_id: number;
  opponent_name: string;
  opponent_username: string;
}

export interface OpponentStats {
  opponentId: number;
  opponentName: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  thisYear: number;
  lastPlayed: string;
  favoriteGame: { gameId: string; played: number } | null;
  currentStreak: { result: 'win' | 'loss' | 'draw'; count: number } | null;
  bestWinStreak: number;
}

export interface FloatingReaction {
  id: string;
  emoji: string;
  from: string;
}
