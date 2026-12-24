import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PaginationControls from '../utils/PaginationControls';
import { CouncilStrip } from './council';
import { GameSwitcher } from './games';
import { useGames, useMe, useMyVotes, useSuggestionsConfig, useSuggestionsList, useVote } from './hooks';
import SuggestionCard from './SuggestionCard';
import type { SortKey, StatusFilter, SuggestionStatus, VoteValue } from './types';
import { AUTH_ERRORS, AuthBar, LoginButton, Notice, PageShell, SubNav, shortDate } from './ui';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'top', label: 'Most upvoted' },
  { key: 'net', label: 'Best score' },
  { key: 'new', label: 'Newest' },
];

const STATUS_TABS: { key: StatusFilter; label: string; covers: SuggestionStatus[] }[] = [
  { key: 'open', label: 'Open', covers: ['open', 'planned', 'in_progress'] },
  { key: 'planned', label: 'Planned', covers: ['planned'] },
  { key: 'in_progress', label: 'In progress', covers: ['in_progress'] },
  { key: 'completed', label: 'Completed', covers: ['completed'] },
  { key: 'not_planned', label: 'Not planned', covers: ['not_planned'] },
  { key: 'duplicate', label: 'Duplicates', covers: ['duplicate'] },
  { key: 'all', label: 'All', covers: ['open', 'planned', 'in_progress', 'completed', 'not_planned', 'duplicate'] },
];
const STATUS_KEYS = STATUS_TABS.map((t) => t.key as string);

type Flash = { tone: 'info' | 'error'; text: string; login?: boolean } | null;

export default function SuggestionsPage() {
  const [params, setParams] = useSearchParams();
  const sortParam = params.get('sort');
  const sort: SortKey = sortParam === 'net' || sortParam === 'new' ? sortParam : 'top';
  const game = params.get('game') ?? '';
  const category = params.get('category') ?? '';
  const council = params.get('council') === '1';
  const statusParam = params.get('status') ?? 'open';
  const status = (STATUS_KEYS.includes(statusParam) ? statusParam : 'open') as StatusFilter;
  const page = Math.max(1, Number(params.get('page')) || 1);

  const { data: me } = useMe();
  const user = me?.user ?? null;
  const { data: config } = useSuggestionsConfig();
  const { data: myVotes } = useMyVotes(!!user);
  const list = useSuggestionsList({ game, sort, category, status, council, page });
  const { data: gamesData } = useGames();
  const games = gamesData?.data ?? [];
  const current = game ? games.find((g) => g.slug === game) : games.length === 1 ? games[0] : undefined;
  const heading = current ? `Ideas for ${current.name}` : 'Game ideas';
  const closed = current ? !current.open : games.length > 0 && !games.some((g) => g.open);
  const vote = useVote(!!user?.council);
  const [flash, setFlash] = useState<Flash>(null);

  useEffect(() => {
    document.title = `${heading} - ${import.meta.env.VITE_CHANNEL}`;
  }, [heading]);

  // One-shot login error coming back from the Twitch redirect.
  const authError = params.get('auth_error');
  useEffect(() => {
    if (!authError) return;
    setFlash({ tone: 'error', text: AUTH_ERRORS[authError] ?? AUTH_ERRORS.server });
    setParams(
      (p) => {
        p.delete('auth_error');
        return p;
      },
      { replace: true }
    );
  }, [authError, setParams]);

  const update = (changes: Record<string, string | null>) => {
    setParams((p) => {
      Object.entries(changes).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
      p.delete('page');
      return p;
    });
  };

  const onVote = (id: string, value: VoteValue) => {
    if (!user) {
      setFlash({ tone: 'info', text: 'Log in with Twitch to vote on ideas.', login: true });
      return;
    }
    if (!user.canVote) {
      setFlash({
        tone: 'info',
        text: `Your Twitch account can vote from ${shortDate(user.voteEligibleAt)}. New accounts wait a few days to keep votes fair.`,
      });
      return;
    }
    vote.mutate(
      { id, value },
      { onError: (err) => setFlash({ tone: 'error', text: err.message, login: err.status === 401 }) }
    );
  };

  const items = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;
  const pageSize = list.data?.meta.pageSize ?? config?.pageSize ?? 20;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const preserve: Record<string, string> = {
    ...(game ? { game } : {}),
    ...(sort !== 'top' ? { sort } : {}),
    ...(category ? { category } : {}),
    ...(council ? { council: '1' } : {}),
    ...(status !== 'open' ? { status } : {}),
  };
  const newIdea = game ? `/suggestions/new?game=${encodeURIComponent(game)}` : '/suggestions/new';
  const counts = list.data?.counts;
  const countFor = (covers: SuggestionStatus[]) => covers.reduce((n, st) => n + (counts?.[st] ?? 0), 0);

  return (
    <PageShell scrollKey={`${game}|${sort}|${status}|${category}|${council}|${page}`}>
      <header className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SubNav active="all" />
          <AuthBar />
        </div>
        <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <h1 className="text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">{heading}</h1>
            <p className="mt-2 text-text-secondary">
              Vote on what should go into xQc's {current ? 'game' : 'games'}. The most upvoted ideas rise to the top,
              and mods mark them as planned, completed, or not planned as things move along.
              {config?.subOnly && ` Suggesting is for ${config.subChannel} subs. Voting is open to everyone.`}
            </p>
          </div>
          {closed ? (
            <span className="rounded-md border border-border px-4 py-2 text-sm text-text-secondary">
              Not taking new ideas
            </span>
          ) : (
            <Link
              to={newIdea}
              className="inline-flex items-center gap-1.5 rounded-md bg-text-primary px-4 py-2 text-sm font-semibold text-dark transition-opacity hover:opacity-85"
            >
              <Plus size={16} strokeWidth={2.5} />
              Suggest an idea
            </Link>
          )}
        </div>
      </header>

      {flash && (
        <Notice tone={flash.tone} onDismiss={() => setFlash(null)}>
          <div className="flex flex-wrap items-center gap-3">
            <span>{flash.text}</span>
            {flash.login && <LoginButton />}
          </div>
        </Notice>
      )}

      <GameSwitcher games={games} value={game} onChange={(g) => update({ game: g || null })} />

      <CouncilStrip />

      <nav
        aria-label="Filter by status"
        className="mb-3 flex gap-x-1 overflow-x-auto border-b border-border [scrollbar-width:none]"
      >
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => update({ status: t.key === 'open' ? null : t.key })}
            aria-current={status === t.key ? 'true' : undefined}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-2.5 py-2 text-sm font-medium transition-colors ${
              status === t.key
                ? 'border-text-primary text-text-primary'
                : 'border-transparent text-text-secondary hover:text-primary'
            }`}
          >
            {t.label}
            {counts && (
              <span className="ml-1.5 rounded-full bg-dark-hover px-1.5 py-0.5 text-xs tabular-nums">
                {countFor(t.covers).toLocaleString('en')}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div
          className="flex rounded-lg border border-border bg-dark-light p-0.5"
          role="radiogroup"
          aria-label="Sort ideas"
        >
          {SORTS.map((s) => (
            <button
              key={s.key}
              role="radio"
              aria-checked={sort === s.key}
              onClick={() => update({ sort: s.key === 'top' ? null : s.key })}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                sort === s.key ? 'bg-dark-hover text-primary' : 'text-text-secondary hover:text-primary'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="sugg-category">
          Category
        </label>
        <select
          id="sugg-category"
          value={category}
          onChange={(e) => update({ category: e.target.value || null })}
          className="rounded-lg border border-border bg-dark-light px-3 py-2 text-sm text-text-primary"
        >
          <option value="">All categories</option>
          {(config?.categories ?? []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button
          onClick={() => update({ council: council ? null : '1' })}
          aria-pressed={council}
          className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
            council
              ? 'border-council bg-council-soft text-council'
              : 'border-border text-text-secondary hover:text-primary'
          }`}
        >
          Council picks only
        </button>
        {list.data && (
          <span className="ml-auto text-sm text-text-secondary">
            {total.toLocaleString('en')} {total === 1 ? 'idea' : 'ideas'}
          </span>
        )}
      </div>

      {sort !== 'new' && config && (
        <p className="mb-4 text-xs text-text-secondary">
          Ranking counts each council vote as {config.councilWeight} votes. The numbers on each idea are real head
          counts.
        </p>
      )}

      {list.isError && (
        <Notice tone="error">
          {list.error instanceof Error ? list.error.message : 'Couldn’t load ideas.'}{' '}
          <button className="underline" onClick={() => list.refetch()}>
            Try again
          </button>
        </Notice>
      )}

      {list.isLoading && (
        <div className="space-y-3" aria-busy="true" aria-label="Loading ideas">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl border border-border bg-dark-light" />
          ))}
        </div>
      )}

      {!list.isLoading && !list.isError && items.length === 0 && (
        <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
          <p className="font-medium text-text-primary">
            {council
              ? 'The council hasn’t backed any ideas here yet.'
              : status !== 'open' && status !== 'all'
                ? `No ideas marked ${STATUS_TABS.find((t) => t.key === status)?.label.toLowerCase()} yet.`
                : category
                  ? `No ideas in ${category} yet.`
                  : 'No ideas yet.'}
          </p>
          <p className="mt-1 text-sm text-text-secondary">
            {council
              ? 'Check back after they’ve voted, or browse everything.'
              : closed
                ? 'This game isn’t taking new ideas right now.'
                : 'Be the first to suggest one.'}
          </p>
          {(council || !closed) && (
            <Link to={council ? '/suggestions' : newIdea} className="mt-4 inline-block text-sm font-semibold underline">
              {council ? 'Browse all ideas' : 'Suggest an idea'}
            </Link>
          )}
        </div>
      )}

      {items.length > 0 && (
        <ol className={`space-y-3 transition-opacity ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
          {items.map((s) => (
            <li key={s.id}>
              <SuggestionCard
                s={s}
                me={user}
                showGame={!game && games.length > 1}
                mine={myVotes?.votes[s.id] ?? 0}
                onVote={(v) => onVote(s.id, v)}
              />
            </li>
          ))}
        </ol>
      )}

      {totalPages > 1 && (
        <div className="mt-6">
          <PaginationControls page={page} totalPages={totalPages} preserveParams={preserve} />
        </div>
      )}
    </PageShell>
  );
}
