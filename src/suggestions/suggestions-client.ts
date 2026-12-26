import type {
  CouncilMember,
  Game,
  GameChange,
  ListParams,
  MeUser,
  ModAction,
  ModListParams,
  ModListResponse,
  ReportReason,
  SuggestionStatus,
  TeamMember,
  UserStatus,
  NewSuggestionInput,
  Suggestion,
  SuggestionsConfig,
  SuggestionsResponse,
  VoteValue,
} from './types';

// Default: same site, nginx routes /api/ to the suggestions service.
// If the API runs on a subdomain, set VITE_SUGGESTIONS_API_BASE=https://api.xqc.wtf/api
const API = (import.meta.env.VITE_SUGGESTIONS_API_BASE || '/api').replace(/\/$/, '');
const CREDENTIALS: RequestCredentials = API.startsWith('http') ? 'include' : 'same-origin';

export class ApiError extends Error {
  status: number;
  retryAfter?: number;
  constructor(status: number, message: string, retryAfter?: number) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = init.method ?? 'GET';
  const headers: Record<string, string> = {};
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers['X-Requested-With'] = 'xqc-suggestions'; // CSRF guard, checked by the server
  }
  let res: Response;
  try {
    res = await fetch(API + path, { ...init, method, headers, credentials: CREDENTIALS });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError(0, "Couldn't reach the server. Check your connection and try again.");
  }
  if (res.status === 204) return undefined as T;
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON error page (e.g. nginx 502) */
  }
  if (!res.ok) {
    const msg = (body as { error?: string } | null)?.error;
    const retry = Number(res.headers.get('Retry-After')) || undefined;
    throw new ApiError(res.status, msg ?? 'Something went wrong. Try again in a moment.', retry);
  }
  return body as T;
}

/** checkSub also asks Twitch whether the user is subscribed (needed to post ideas). */
export const loginUrl = (next: string, checkSub = false) =>
  `${API}/auth/twitch/login?next=${encodeURIComponent(next)}${checkSub ? '&sub=1' : ''}`;

export const getConfig = () => request<SuggestionsConfig>('/config');

export const getCouncil = () => request<{ data: CouncilMember[]; weight: number }>('/council');

export const getGames = () => request<{ data: Game[] }>('/games');

/** Admin only. Every change answers with the updated list. */
export const changeGame = (c: GameChange) => {
  const action = c.type === 'move' || c.type === 'delete' ? `/${c.type}` : '';
  const at = c.type === 'add' ? '' : `/${encodeURIComponent(c.slug)}${action}`;
  const body =
    c.type === 'add'
      ? { name: c.name }
      : c.type === 'update'
        ? { name: c.name, open: c.open }
        : c.type === 'move'
          ? { direction: c.direction }
          : undefined;
  return request<{ data: Game[] }>(`/admin/games${at}`, {
    method: 'POST',
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
};

export const getMe = () => request<{ user: MeUser | null }>('/me');

export const getMyVotes = () => request<{ votes: Record<string, VoteValue> }>('/me/votes');

export const getMySuggestions = () => request<{ data: Suggestion[] }>('/me/suggestions');

export const logout = () => request<void>('/auth/logout', { method: 'POST' });

export function listSuggestions({ game, sort, category, status, council, page }: ListParams, signal?: AbortSignal) {
  // Fixed parameter set and order so the nginx cache key stays stable.
  const q = new URLSearchParams({ sort, page: String(page) });
  if (category) q.set('category', category);
  if (status) q.set('status', status);
  if (council) q.set('council', '1');
  const base = game ? `/games/${encodeURIComponent(game)}/suggestions` : '/suggestions';
  return request<SuggestionsResponse>(`${base}?${q.toString()}`, { signal });
}

export const getSuggestion = (id: string, signal?: AbortSignal) =>
  request<{ data: Suggestion }>(`/suggestions/${encodeURIComponent(id)}`, { signal });

export const createSuggestion = (input: NewSuggestionInput) =>
  request<{ id: string; status: string }>('/suggestions', { method: 'POST', body: JSON.stringify(input) });

export const setVote = (id: string, value: VoteValue) =>
  request<{ value: VoteValue }>(`/suggestions/${encodeURIComponent(id)}/vote`, {
    method: 'PUT',
    body: JSON.stringify({ value }),
  });

export const reportSuggestion = (id: string, reason: ReportReason) =>
  request<{ ok: boolean }>(`/suggestions/${encodeURIComponent(id)}/report`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });

// ---- moderation ----

export function getModList({ status, reported, hidden, q, game, sort, page }: ModListParams, signal?: AbortSignal) {
  const p = new URLSearchParams({ status, sort, page: String(page) });
  if (reported) p.set('reported', '1');
  if (hidden) p.set('hidden', '1');
  if (q) p.set('q', q);
  if (game) p.set('game', game);
  return request<ModListResponse>(`/mod/suggestions?${p.toString()}`, { signal });
}

export const setSuggestionStatus = (
  id: string,
  status: SuggestionStatus,
  opts: { note?: string; from?: SuggestionStatus; duplicateOf?: string } = {}
) =>
  request<{ status: SuggestionStatus }>(`/mod/suggestions/${encodeURIComponent(id)}/status`, {
    method: 'POST',
    body: JSON.stringify({
      status,
      note: opts.note ?? '',
      ...(opts.from ? { from: opts.from } : {}),
      ...(opts.duplicateOf ? { duplicateOf: opts.duplicateOf } : {}),
    }),
  });

export const bulkSetStatus = (ids: string[], status: SuggestionStatus, note = '', from?: SuggestionStatus) =>
  request<{ changed: number; skipped: number }>('/mod/suggestions/bulk', {
    method: 'POST',
    body: JSON.stringify({ ids, status, note, ...(from ? { from } : {}) }),
  });

export const dismissReports = (id: string) =>
  request<void>(`/mod/suggestions/${encodeURIComponent(id)}/dismiss-reports`, { method: 'POST' });

export const setUserStatus = (id: string, status: UserStatus, reason = '') =>
  request<{ status: UserStatus }>(`/mod/users/${encodeURIComponent(id)}/status`, {
    method: 'POST',
    body: JSON.stringify({ status, reason }),
  });

export const getModActions = (before?: number) =>
  request<{ data: ModAction[] }>(`/mod/actions${before ? `?before=${before}` : ''}`);

export const getTeam = () => request<{ data: TeamMember[] }>('/admin/team');

export const updateTeam = (login: string, changes: { mod?: boolean; council?: boolean }) =>
  request<{ id: string; name: string }>('/admin/team', { method: 'POST', body: JSON.stringify({ login, ...changes }) });
