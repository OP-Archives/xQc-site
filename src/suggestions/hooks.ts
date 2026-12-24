import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import {
  ApiError,
  bulkSetStatus,
  changeGame,
  createSuggestion,
  dismissReports,
  getConfig,
  getCouncil,
  getGames,
  getMe,
  getModActions,
  getModList,
  getMySuggestions,
  getMyVotes,
  getSuggestion,
  getTeam,
  listSuggestions,
  logout,
  reportSuggestion,
  setSuggestionStatus,
  setUserStatus,
  setVote,
  updateTeam,
} from './suggestions-client';
import type {
  Game,
  GameChange,
  ListParams,
  ModListParams,
  ModListResponse,
  ReportReason,
  StatusChange,
  Suggestion,
  SuggestionStatus,
  SuggestionsResponse,
  UserStatus,
  VoteValue,
} from './types';

// The app-wide QueryClient sets throwOnError:true (errors go to the ErrorBoundary).
// Suggestion errors are normal (logged out, rate limited) and are shown inline instead.
const inline = { throwOnError: false, retry: false } as const;

export const KEY = {
  me: ['suggestions', 'me'],
  votes: ['suggestions', 'votes'],
  list: ['suggestions', 'list'],
  one: ['suggestions', 'one'],
  mine: ['suggestions', 'mine'],
  mod: ['suggestions', 'mod'],
  config: ['suggestions', 'config'],
  council: ['suggestions', 'council'],
  games: ['suggestions', 'games'],
  actions: ['suggestions', 'mod-actions'],
  team: ['suggestions', 'team'],
} as const;

export function useMe() {
  return useQuery({ queryKey: KEY.me, queryFn: getMe, staleTime: 60_000, ...inline });
}

export function useSuggestionsConfig() {
  return useQuery({ queryKey: KEY.config, queryFn: getConfig, staleTime: 10 * 60_000, ...inline });
}

export function useCouncil() {
  return useQuery({ queryKey: KEY.council, queryFn: getCouncil, staleTime: 5 * 60_000, ...inline });
}

export function useGames() {
  return useQuery({ queryKey: KEY.games, queryFn: getGames, staleTime: 60_000, ...inline });
}

/** The answer is the new list, so the public (cached) one isn't refetched. */
export function useGameAdmin() {
  const qc = useQueryClient();
  return useMutation<{ data: Game[] }, ApiError, GameChange>({
    mutationFn: changeGame,
    onSuccess: (res) => {
      qc.setQueryData(KEY.games, res);
      qc.invalidateQueries({ queryKey: KEY.actions });
    },
  });
}

export function useSuggestionsList(params: ListParams) {
  return useQuery({
    queryKey: [...KEY.list, params],
    queryFn: ({ signal }) => listSuggestions(params, signal),
    placeholderData: keepPreviousData,
    // Counts are cached ~15s server-side; refetching sooner would make an
    // optimistic vote snap back to the older number.
    staleTime: 60_000,
    refetchOnMount: false,
    throwOnError: false,
    retry: 1,
  });
}

export function useSuggestion(id: string) {
  return useQuery({
    queryKey: [...KEY.one, id],
    queryFn: ({ signal }) => getSuggestion(id, signal).then((r) => r.data),
    staleTime: 30_000,
    ...inline,
  });
}

export function useMyVotes(enabled: boolean) {
  return useQuery({ queryKey: KEY.votes, queryFn: getMyVotes, enabled, staleTime: 5 * 60_000, ...inline });
}

export function useMySuggestions(enabled: boolean) {
  return useQuery({ queryKey: KEY.mine, queryFn: getMySuggestions, enabled, staleTime: 0, ...inline });
}

export function useModList(params: ModListParams, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY.mod, params],
    queryFn: ({ signal }) => getModList(params, signal),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000, // new reports show up while a mod keeps the page open
    ...inline,
  });
}

export function useModActions(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: KEY.actions,
    queryFn: ({ pageParam }) => getModActions(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.data.length === 50 ? last.data[last.data.length - 1].id : undefined),
    enabled,
    staleTime: 0,
    ...inline,
  });
}

export function useTeam(enabled: boolean) {
  return useQuery({ queryKey: KEY.team, queryFn: getTeam, enabled, staleTime: 0, ...inline });
}

/** Applies a change to one idea everywhere it is cached (lists, idea page, mod lists). */
function patchIdea(qc: QueryClient, id: string, patch: (_s: Suggestion) => Suggestion) {
  const fix = (s: Suggestion) => (s.id === id ? patch(s) : s);
  qc.setQueriesData<SuggestionsResponse>({ queryKey: KEY.list }, (old) =>
    old ? { ...old, data: old.data.map(fix) } : old
  );
  qc.setQueriesData<ModListResponse>({ queryKey: KEY.mod }, (old) => (old ? { ...old, data: old.data.map(fix) } : old));
  qc.setQueriesData<Suggestion>({ queryKey: KEY.one }, (old) => (old ? fix(old) : old));
}

type VoteCtx = {
  votes?: { votes: Record<string, VoteValue> };
  lists: [QueryKey, SuggestionsResponse | undefined][];
  ones: [QueryKey, Suggestion | undefined][];
};

/** Optimistic voting. `asCouncil` also moves the council counters so the badge updates instantly. */
export function useVote(asCouncil: boolean) {
  const qc = useQueryClient();
  return useMutation<unknown, ApiError, { id: string; value: VoteValue }, VoteCtx>({
    mutationFn: ({ id, value }) => setVote(id, value),
    // Retry only transient failures, with jitter so a crowd doesn't retry in lockstep.
    retry: (count, err) => count < 2 && (err.status === 0 || err.status >= 500),
    retryDelay: (count) => 400 * 2 ** count + Math.random() * 400,
    onMutate: async ({ id, value }) => {
      await qc.cancelQueries({ queryKey: KEY.votes });
      const votes = qc.getQueryData<{ votes: Record<string, VoteValue> }>(KEY.votes);
      const lists = qc.getQueriesData<SuggestionsResponse>({ queryKey: KEY.list });
      const ones = qc.getQueriesData<Suggestion>({ queryKey: KEY.one });
      const prev: VoteValue = votes?.votes[id] ?? 0;
      const delta = (target: VoteValue) => (value === target ? 1 : 0) - (prev === target ? 1 : 0);
      qc.setQueryData<{ votes: Record<string, VoteValue> }>(KEY.votes, (old) => ({
        votes: { ...(old?.votes ?? {}), [id]: value },
      }));
      patchIdea(qc, id, (s) => {
        const up = s.up + delta(1);
        const down = s.down + delta(-1);
        return {
          ...s,
          up,
          down,
          score: up - down,
          ...(asCouncil ? { councilUp: s.councilUp + delta(1), councilDown: s.councilDown + delta(-1) } : {}),
        };
      });
      return { votes, lists, ones };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.votes) qc.setQueryData(KEY.votes, ctx.votes);
      ctx?.lists.forEach(([key, data]) => qc.setQueryData(key, data));
      ctx?.ones.forEach(([key, data]) => qc.setQueryData(key, data));
      if (err.status === 401) qc.invalidateQueries({ queryKey: KEY.me });
    },
  });
}

export function useReport() {
  return useMutation<{ ok: boolean }, ApiError, { id: string; reason: ReportReason }>({
    mutationFn: ({ id, reason }) => reportSuggestion(id, reason),
  });
}

export function useSubmitSuggestion() {
  const qc = useQueryClient();
  return useMutation<{ id: string; status: string }, ApiError, Parameters<typeof createSuggestion>[0]>({
    mutationFn: createSuggestion,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY.mine });
      qc.invalidateQueries({ queryKey: KEY.list });
    },
  });
}

/**
 * Status changes are patched into every cached copy right away. Refetching the
 * public list wouldn't help: nginx serves it from a 15s cache shared by everyone.
 */
export function useSetStatus() {
  const qc = useQueryClient();
  return useMutation<{ status: SuggestionStatus }, ApiError, StatusChange>({
    mutationFn: ({ id, status, note, from, duplicateOf }) =>
      setSuggestionStatus(id, status, { note, from, duplicateOf: duplicateOf?.id }),
    onSuccess: (_res, { id, status, note, duplicateOf }) => {
      patchIdea(qc, id, (s) => ({
        ...s,
        status,
        modNote: note || null,
        duplicateOf: status === 'duplicate' ? (duplicateOf ?? null) : null,
        reportCount: 0,
        reports: undefined,
        autoHidden: false,
        changedBy: 'you',
        changedAt: new Date().toISOString(),
      }));
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEY.mod });
      qc.invalidateQueries({ queryKey: KEY.actions });
      qc.invalidateQueries({ queryKey: KEY.one });
    },
  });
}

export function useBulkStatus() {
  const qc = useQueryClient();
  return useMutation<
    { changed: number; skipped: number },
    ApiError,
    { ids: string[]; status: SuggestionStatus; note?: string; from?: SuggestionStatus }
  >({
    mutationFn: ({ ids, status, note, from }) => bulkSetStatus(ids, status, note, from),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEY.mod });
      qc.invalidateQueries({ queryKey: KEY.actions });
    },
  });
}

export function useDismissReports() {
  const qc = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: dismissReports,
    onSuccess: (_r, id) => patchIdea(qc, id, (s) => ({ ...s, reportCount: 0, reports: undefined, autoHidden: false })),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEY.mod });
      qc.invalidateQueries({ queryKey: KEY.actions });
    },
  });
}

export function useUserStatus() {
  const qc = useQueryClient();
  return useMutation<{ status: UserStatus }, ApiError, { id: string; status: UserStatus; reason?: string }>({
    mutationFn: ({ id, status, reason }) => setUserStatus(id, status, reason),
    onSuccess: (_r, { id, status }) => {
      const fix = (s: Suggestion) =>
        s.authorId === id ? { ...s, authorStatus: status, hidden: status !== 'active' } : s;
      qc.setQueriesData<ModListResponse>({ queryKey: KEY.mod }, (old) =>
        old ? { ...old, data: old.data.map(fix) } : old
      );
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEY.mod });
      qc.invalidateQueries({ queryKey: KEY.actions });
    },
  });
}

export function useTeamUpdate() {
  const qc = useQueryClient();
  return useMutation<{ id: string; name: string }, ApiError, { login: string; mod?: boolean; council?: boolean }>({
    mutationFn: ({ login, ...changes }) => updateTeam(login, changes),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEY.team });
      qc.invalidateQueries({ queryKey: KEY.council });
      qc.invalidateQueries({ queryKey: KEY.actions });
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSettled: () => {
      qc.setQueryData(KEY.me, { user: null });
      qc.removeQueries({ queryKey: KEY.votes });
      qc.removeQueries({ queryKey: KEY.mine });
      qc.removeQueries({ queryKey: KEY.mod });
    },
  });
}
