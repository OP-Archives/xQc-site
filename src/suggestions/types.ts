export type SortKey = 'top' | 'net' | 'new';
export type VoteValue = -1 | 0 | 1;
/** Works like a GitHub issue. Everything except "removed" is public. */
export type SuggestionStatus =
  'open' | 'planned' | 'in_progress' | 'completed' | 'not_planned' | 'duplicate' | 'removed';
/** Public filter: a group or one status. "open" = open + planned + in progress. */
export type StatusFilter = 'open' | 'closed' | 'all' | Exclude<SuggestionStatus, 'removed'>;
export type AudioProvider = 'youtube' | 'soundcloud' | 'vocaroo';
export type Role = 'user' | 'mod' | 'admin';
export type UserStatus = 'active' | 'shadowbanned' | 'banned';
export type ReportReason = 'spam' | 'offensive' | 'duplicate' | 'off_topic' | 'other';

export const OPEN_STATUSES: SuggestionStatus[] = ['open', 'planned', 'in_progress'];

export interface Audio {
  provider: AudioProvider;
  ref: string;
  start?: number;
}

export interface CouncilVote {
  name: string;
  avatar: string;
  value: 1 | -1;
}

export interface CouncilMember {
  name: string;
  login: string;
  avatar: string;
}

export interface Suggestion {
  id: string;
  title: string;
  body: string;
  category: string;
  /** Game slug and display name. */
  game: string;
  gameName: string;
  status: SuggestionStatus;
  up: number;
  down: number;
  score: number;
  councilUp: number;
  councilDown: number;
  council?: CouncilVote[];
  audio?: Audio;
  createdAt: string;
  authorName: string;
  authorAvatar: string;
  modNote?: string | null;
  duplicateOf?: { id: string; title: string } | null;
  // moderator-only
  authorId?: string;
  authorLogin?: string;
  authorCreated?: string;
  authorStatus?: UserStatus;
  authorRole?: Role;
  authorCouncil?: boolean;
  hidden?: boolean;
  autoHidden?: boolean;
  reportCount?: number;
  reports?: Partial<Record<ReportReason, number>>;
  changedBy?: string | null;
  changedAt?: string | null;
}

export interface SuggestionsResponse {
  data: Suggestion[];
  meta: { total: number; page: number; pageSize: number };
  counts?: Partial<Record<SuggestionStatus, number>>;
}

export interface MeUser {
  id: string;
  login: string;
  displayName: string;
  avatarUrl: string;
  role: Role;
  council: boolean;
  canVote: boolean;
  canSubmit: boolean;
  voteEligibleAt: string;
  submitEligibleAt: string;
  /** Sub-only posting: ok, none (not subscribed), or unverified (needs a fresh check). */
  subStatus?: 'ok' | 'none' | 'unverified';
}

export interface SuggestionsConfig {
  categories: string[];
  titleMin: number;
  titleMax: number;
  bodyMin: number;
  bodyMax: number;
  pageSize: number;
  councilWeight: number;
  reportThreshold: number;
  turnstileEnabled: boolean;
  subOnly?: boolean;
  subChannel?: string;
}

export interface Game {
  slug: string;
  name: string;
  /** Accepts new ideas. */
  open: boolean;
  /** Public ideas still being considered. */
  ideas: number;
}

export type GameChange =
  | { type: 'add'; name: string }
  | { type: 'update'; slug: string; name?: string; open?: boolean }
  | { type: 'move'; slug: string; direction: 'up' | 'down' }
  | { type: 'delete'; slug: string };

export interface ListParams {
  /** Slug, or '' for every game. */
  game: string;
  sort: SortKey;
  category: string;
  status: StatusFilter;
  council: boolean;
  page: number;
}

export interface NewSuggestionInput {
  game: string;
  title: string;
  body: string;
  category: string;
  audioUrl?: string;
  turnstileToken?: string;
}

export type ModSort = 'newest' | 'oldest' | 'top' | 'reports' | 'changed';

export interface ModListParams {
  status: 'all' | 'open' | 'closed' | SuggestionStatus;
  reported: boolean;
  hidden: boolean;
  q: string;
  game: string;
  sort: ModSort;
  page: number;
}

export interface ModCounts {
  status: Record<SuggestionStatus, number>;
  reported: number;
  hidden: number;
}

export interface ModListResponse {
  data: Suggestion[];
  meta: { total: number; page: number; pageSize: number };
  counts: ModCounts;
}

export interface ModAction {
  id: number;
  actorName: string;
  action: string;
  targetType: 'suggestion' | 'user' | 'game';
  targetId: string;
  targetLabel: string;
  note: string;
  createdAt: string;
}

export interface TeamMember {
  id: string;
  name: string;
  login: string;
  avatar: string;
  role: Role;
  council: boolean;
  status: UserStatus;
}

export interface StatusChange {
  id: string;
  status: SuggestionStatus;
  note?: string;
  from?: SuggestionStatus;
  duplicateOf?: { id: string; title: string };
}
