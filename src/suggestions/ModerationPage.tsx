import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDebouncedSetter } from '../utils/debounceHelper';
import PaginationControls from '../utils/PaginationControls';
import { GamesAdmin } from './games';
import { useBulkStatus, useGames, useMe, useModActions, useModList, useTeam, useTeamUpdate } from './hooks';
import SuggestionCard from './SuggestionCard';
import type { MeUser, ModAction, ModListParams, ModSort, SuggestionStatus } from './types';
import { AuthBar, Avatar, isModRole, LoginButton, Notice, PageShell, STATUS_META, SubNav, timeAgo } from './ui';

type View = 'reported' | 'hidden' | 'removed' | 'all' | 'activity' | 'games' | 'team';

const SORTS: { key: ModSort; label: string }[] = [
  { key: 'newest', label: 'Newest first' },
  { key: 'oldest', label: 'Oldest first' },
  { key: 'top', label: 'Most upvoted' },
  { key: 'reports', label: 'Most reported' },
  { key: 'changed', label: 'Recently changed' },
];

const STATUS_OPTIONS: { key: ModListParams['status']; label: string }[] = [
  { key: 'all', label: 'Any status' },
  { key: 'open', label: 'Open, planned, in progress' },
  { key: 'closed', label: 'Completed, not planned, duplicate' },
  ...(Object.keys(STATUS_META) as SuggestionStatus[]).map((k) => ({ key: k, label: STATUS_META[k].label })),
];

const field =
  'rounded-md border border-border bg-dark-light px-3 py-2 text-sm text-text-primary focus:border-text-secondary focus:outline-none';

function describe(a: ModAction): string {
  if (a.action.includes('->')) {
    const [from, to] = a.action.split('->') as [SuggestionStatus, SuggestionStatus];
    if (to === 'removed') return 'removed';
    if (from === 'removed') return `restored as ${STATUS_META[to]?.label.toLowerCase() ?? to}`;
    return `marked ${STATUS_META[to]?.label.toLowerCase() ?? to}`;
  }
  const map: Record<string, string> = {
    'auto-hidden': 'hid (too many reports)',
    'reports-dismissed': 'dismissed reports on',
    ban: 'banned',
    shadowban: 'shadowbanned',
    unban: 'unbanned',
    'role:mod': 'made a mod:',
    'role:user': 'removed mod rights from',
    'role:admin': 'made an admin:',
    'game:add': 'added the game',
    'game:move': 'changed the position of',
    'game:rename': 'renamed a game to',
    'game:close': 'closed to new ideas:',
    'game:open': 'reopened to new ideas:',
    'game:delete': 'deleted the game',
    'council:add': 'added to the council:',
    'council:remove': 'removed from the council:',
  };
  if (a.action.startsWith('note:')) return 'updated the note on';
  return map[a.action] ?? a.action;
}

function Activity() {
  const actions = useModActions(true);
  const items = actions.data?.pages.flatMap((p) => p.data) ?? [];
  if (actions.isLoading) return <div className="h-40 animate-pulse rounded-xl bg-dark-light" />;
  if (actions.isError) return <Notice tone="error">{actions.error.message}</Notice>;
  if (items.length === 0) return <p className="text-text-secondary">No moderation activity yet.</p>;
  return (
    <div>
      <ol className="divide-y divide-border rounded-xl border border-border bg-dark-light">
        {items.map((a) => (
          <li key={a.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-4 py-3 text-sm">
            <span className="font-semibold text-text-primary">{a.actorName}</span>
            <span className="text-text-secondary">{describe(a)}</span>
            {a.targetType === 'suggestion' ? (
              <Link to={`/suggestions/${a.targetId}`} className="min-w-0 font-medium text-text-primary hover:underline">
                {a.targetLabel}
              </Link>
            ) : (
              <span className="font-medium text-text-primary">{a.targetLabel}</span>
            )}
            {a.note && <span className="text-text-secondary">“{a.note}”</span>}
            <time
              className="ml-auto text-xs text-text-secondary"
              dateTime={a.createdAt}
              title={new Date(a.createdAt).toLocaleString()}
            >
              {timeAgo(a.createdAt)}
            </time>
          </li>
        ))}
      </ol>
      {actions.hasNextPage && (
        <button
          onClick={() => actions.fetchNextPage()}
          disabled={actions.isFetchingNextPage}
          className="mt-3 text-sm font-semibold underline disabled:opacity-50"
        >
          {actions.isFetchingNextPage ? 'Loading…' : 'Show older'}
        </button>
      )}
    </div>
  );
}

function Team() {
  const team = useTeam(true);
  const update = useTeamUpdate();
  const [login, setLogin] = useState('');
  const [asMod, setAsMod] = useState(true);
  const [asCouncil, setAsCouncil] = useState(false);
  const [done, setDone] = useState('');
  const members = team.data?.data ?? [];

  return (
    <div className="space-y-6">
      <form
        className="rounded-xl border border-border bg-dark-light p-4"
        onSubmit={(e) => {
          e.preventDefault();
          setDone('');
          update.mutate(
            { login: login.trim(), ...(asMod ? { mod: true } : {}), ...(asCouncil ? { council: true } : {}) },
            {
              onSuccess: (r) => {
                setDone(`${r.name} updated.`);
                setLogin('');
              },
            }
          );
        }}
      >
        <p className="mb-3 font-semibold text-text-primary">Add someone</p>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="team-login" className="sr-only">
            Twitch username
          </label>
          <input
            id="team-login"
            className={`${field} min-w-0 flex-1`}
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            placeholder="Twitch username"
            autoComplete="off"
          />
          <label className="flex items-center gap-1.5 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={asMod}
              onChange={(e) => setAsMod(e.target.checked)}
              className="accent-white"
            />
            Mod
          </label>
          <label className="flex items-center gap-1.5 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={asCouncil}
              onChange={(e) => setAsCouncil(e.target.checked)}
              className="accent-white"
            />
            Council
          </label>
          <button
            type="submit"
            disabled={update.isPending || login.trim().length < 3 || (!asMod && !asCouncil)}
            className="rounded-md bg-text-primary px-3 py-2 text-sm font-semibold text-dark disabled:opacity-40"
          >
            Add
          </button>
        </div>
        {update.isError && <p className="mt-2 text-sm text-red-300">{update.error.message}</p>}
        {done && <p className="mt-2 text-sm text-upvote">{done}</p>}
        <p className="mt-3 text-xs text-text-secondary">
          Works even if they’ve never logged in. Admins can only be added from the server.
        </p>
      </form>

      {team.isLoading && <div className="h-32 animate-pulse rounded-xl bg-dark-light" />}
      {team.isError && <Notice tone="error">{team.error.message}</Notice>}
      {members.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-dark-light">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <Avatar src={m.avatar} name={m.name} size={28} />
              <div className="min-w-0">
                <div className="font-medium text-text-primary">{m.name}</div>
                <div className="text-xs text-text-secondary">{m.login}</div>
              </div>
              <div className="flex gap-1.5">
                {m.role !== 'user' && (
                  <span className="rounded bg-dark-hover px-2 py-0.5 text-xs font-semibold text-text-primary">
                    {m.role === 'admin' ? 'Admin' : 'Mod'}
                  </span>
                )}
                {m.council && (
                  <span className="rounded bg-council-soft px-2 py-0.5 text-xs font-semibold text-council">
                    Council
                  </span>
                )}
                {m.status !== 'active' && (
                  <span className="rounded bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">
                    {m.status}
                  </span>
                )}
              </div>
              <div className="ml-auto flex gap-2">
                {m.role !== 'admin' && (
                  <button
                    disabled={update.isPending}
                    onClick={() => update.mutate({ login: m.login, mod: m.role !== 'mod' })}
                    className="rounded border border-border px-2 py-1 text-xs font-medium text-text-primary hover:bg-dark-hover"
                  >
                    {m.role === 'mod' ? 'Remove mod' : 'Make mod'}
                  </button>
                )}
                <button
                  disabled={update.isPending}
                  onClick={() => update.mutate({ login: m.login, council: !m.council })}
                  className="rounded border border-border px-2 py-1 text-xs font-medium text-text-primary hover:bg-dark-hover"
                >
                  {m.council ? 'Remove from council' : 'Add to council'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BulkBar({ ids, from, onDone }: { ids: string[]; from?: SuggestionStatus; onDone: (_msg: string) => void }) {
  const bulk = useBulkStatus();
  const [removing, setRemoving] = useState(false);
  const [note, setNote] = useState('');
  const run = (status: SuggestionStatus, n = '') =>
    bulk.mutate(
      { ids, status, note: n, from },
      {
        onSuccess: (r) =>
          onDone(
            `${r.changed} ${r.changed === 1 ? 'idea' : 'ideas'} marked ${STATUS_META[status].label.toLowerCase()}.` +
              (r.skipped ? ` ${r.skipped} skipped (another mod changed them first).` : '')
          ),
      }
    );
  return (
    <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-dark-light px-3 py-2 text-sm shadow-lg">
      <span className="font-semibold text-text-primary">{ids.length} selected</span>
      {!removing ? (
        <>
          <button
            onClick={() => setRemoving(true)}
            className="rounded bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-500"
          >
            Remove…
          </button>
          <button
            disabled={bulk.isPending}
            onClick={() => run('not_planned')}
            className="rounded border border-border px-2.5 py-1 font-medium text-text-primary hover:bg-dark-hover"
          >
            Not planned
          </button>
          <button
            disabled={bulk.isPending}
            onClick={() => run('open')}
            className="rounded border border-border px-2.5 py-1 font-medium text-text-primary hover:bg-dark-hover"
          >
            Reopen
          </button>
        </>
      ) : (
        <form
          className="flex flex-1 flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run('removed', note.trim());
          }}
        >
          {['Spam', 'Offensive or hateful', 'Not about the game'].map((p) => (
            <button
              type="button"
              key={p}
              onClick={() => setNote(p)}
              className="rounded border border-border px-2 py-0.5 text-xs text-text-secondary hover:text-primary"
            >
              {p}
            </button>
          ))}
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reason the authors will see"
            aria-label="Removal reason"
            className="min-w-0 flex-1 rounded border border-border bg-dark px-2 py-1 text-sm text-text-primary"
          />
          <button
            type="submit"
            disabled={bulk.isPending || note.trim().length < 3}
            className="rounded bg-red-600 px-2.5 py-1 font-semibold text-white disabled:opacity-40"
          >
            Remove {ids.length}
          </button>
          <button type="button" onClick={() => setRemoving(false)} className="text-text-secondary hover:text-primary">
            Cancel
          </button>
        </form>
      )}
      {bulk.isError && <span className="text-red-300">{bulk.error.message}</span>}
    </div>
  );
}

function IdeaQueue({ view, me }: { view: 'reported' | 'hidden' | 'removed' | 'all'; me: MeUser }) {
  const [params, setParams] = useSearchParams();
  const statusParam = (params.get('status') ?? 'all') as ModListParams['status'];
  const sortParam = params.get('sort') as ModSort | null;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const q = params.get('q') ?? '';
  const game = params.get('game') ?? '';
  const games = useGames().data?.data ?? [];
  const [search, setSearch] = useState(q);
  const [flash, setFlash] = useState('');

  const listParams: ModListParams = {
    status: view === 'removed' ? 'removed' : view === 'all' ? statusParam : 'all',
    reported: view === 'reported',
    hidden: view === 'hidden',
    q: view === 'all' ? q : '',
    game: view === 'all' ? game : '',
    sort: sortParam ?? (view === 'reported' ? 'reports' : 'newest'),
    page,
  };
  const list = useModList(listParams, true);
  const key = JSON.stringify(listParams);
  const [sel, setSel] = useState<{ key: string; ids: string[] }>({ key, ids: [] });
  const selected = sel.key === key ? sel.ids : [];
  const toggle = (id: string, on: boolean) =>
    setSel({ key, ids: on ? [...selected, id] : selected.filter((x) => x !== id) });

  const setParam = useDebouncedSetter((v: string) => {
    setParams((p) => {
      if (v.trim()) p.set('q', v.trim());
      else p.delete('q');
      p.delete('page');
      return p;
    });
  }, 400);
  const update = (k: string, v: string | null) =>
    setParams((p) => {
      if (v) p.set(k, v);
      else p.delete(k);
      p.delete('page');
      return p;
    });

  const items = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (list.data?.meta.pageSize ?? 25)));
  const preserve: Record<string, string> = { view };
  params.forEach((v, k) => {
    if (k !== 'page' && k !== 'view') preserve[k] = v;
  });
  const empty: Record<typeof view, string> = {
    reported: 'Nothing reported. Nice.',
    hidden: 'No hidden ideas.',
    removed: 'Nothing has been removed.',
    all: 'No ideas match.',
  };

  return (
    <div>
      {view === 'all' && (
        <div className="mb-4 flex flex-wrap gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              className={`${field} w-full pl-9`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setParam(e.target.value);
              }}
              placeholder="Search titles, descriptions or usernames"
              aria-label="Search ideas"
            />
          </div>
          {games.length > 1 && (
            <select
              className={field}
              value={game}
              onChange={(e) => update('game', e.target.value || null)}
              aria-label="Game"
            >
              <option value="">Any game</option>
              {games.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
          <select
            className={field}
            value={statusParam}
            onChange={(e) => update('status', e.target.value === 'all' ? null : e.target.value)}
            aria-label="Status"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            className={field}
            value={listParams.sort}
            onChange={(e) => update('sort', e.target.value)}
            aria-label="Sort"
          >
            {SORTS.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}
      {view === 'reported' && (
        <p className="mb-4 text-sm text-text-secondary">
          Ideas people reported. Keep them (dismiss the reports) or change their status. Anything that hit the report
          limit is hidden until you decide.
        </p>
      )}
      {view === 'hidden' && (
        <p className="mb-4 text-sm text-text-secondary">
          Hidden from the public, either by reports or because the author is shadowbanned.
        </p>
      )}

      {flash && <Notice onDismiss={() => setFlash('')}>{flash}</Notice>}
      {selected.length > 0 && (
        <BulkBar
          ids={selected}
          from={listParams.status === 'removed' ? 'removed' : undefined}
          onDone={(m) => {
            setFlash(m);
            setSel({ key, ids: [] });
          }}
        />
      )}
      {list.isError && <Notice tone="error">{list.error.message}</Notice>}
      {list.isLoading && <div className="h-40 animate-pulse rounded-xl bg-dark-light" />}
      {!list.isLoading && items.length === 0 && (
        <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-text-secondary">
          {empty[view]}
        </div>
      )}
      {items.length > 0 && (
        <>
          <label className="mb-2 flex items-center gap-2 text-xs text-text-secondary">
            <input
              type="checkbox"
              className="accent-white"
              checked={selected.length === items.length}
              onChange={(e) => setSel({ key, ids: e.target.checked ? items.map((s) => s.id) : [] })}
            />
            Select all on this page ({items.length} of {total.toLocaleString('en')})
          </label>
          <ol className={`space-y-3 ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
            {items.map((s) => (
              <li key={s.id}>
                <SuggestionCard
                  s={s}
                  me={me}
                  modView
                  showGame={games.length > 1}
                  selected={selected.includes(s.id)}
                  onSelect={(on) => toggle(s.id, on)}
                />
              </li>
            ))}
          </ol>
        </>
      )}
      {totalPages > 1 && (
        <div className="mt-6">
          <PaginationControls page={page} totalPages={totalPages} preserveParams={preserve} />
        </div>
      )}
    </div>
  );
}

export default function ModerationPage() {
  const { data: meData, isLoading } = useMe();
  const me = meData?.user ?? null;
  const isMod = isModRole(me?.role);
  const [params, setParams] = useSearchParams();
  const counts = useModList(
    { status: 'all', reported: true, hidden: false, q: '', game: '', sort: 'reports', page: 1 },
    isMod
  ).data?.counts;
  const viewParam = params.get('view') as View | null;
  const views: { key: View; label: string; count?: number }[] = [
    { key: 'reported', label: 'Reported', count: counts?.reported },
    { key: 'hidden', label: 'Hidden', count: counts?.hidden },
    { key: 'removed', label: 'Removed', count: counts?.status.removed },
    { key: 'all', label: 'All ideas' },
    { key: 'activity', label: 'Activity' },
    ...(me?.role === 'admin'
      ? [
          { key: 'games' as View, label: 'Games' },
          { key: 'team' as View, label: 'Team' },
        ]
      : []),
  ];
  const view: View = views.some((v) => v.key === viewParam) ? viewParam! : 'reported';

  useEffect(() => {
    document.title = `Moderation - ${import.meta.env.VITE_CHANNEL}`;
  }, []);

  let content;
  if (isLoading) content = <div className="h-40 animate-pulse rounded-xl bg-dark-light" />;
  else if (!me)
    content = (
      <div className="rounded-xl border border-border bg-dark-light p-6">
        <p className="mb-4 text-text-primary">Log in to moderate ideas.</p>
        <LoginButton />
      </div>
    );
  else if (!isMod) content = <Notice>This page is for moderators.</Notice>;
  else if (view === 'activity') content = <Activity />;
  else if (view === 'games') content = <GamesAdmin />;
  else if (view === 'team') content = <Team />;
  else content = <IdeaQueue key={view} view={view} me={me} />;

  return (
    <PageShell scrollKey={view}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <SubNav active="mod" />
        <AuthBar />
      </header>
      <h1 className="mb-1 text-3xl font-bold tracking-tight text-text-primary">Moderation</h1>
      <p className="mb-5 text-text-secondary">
        Ideas go live when posted. Triage them here, or use Manage on any idea in the public list.
      </p>
      {isMod && (
        <nav
          aria-label="Moderation sections"
          className="mb-5 flex gap-x-1 overflow-x-auto border-b border-border [scrollbar-width:none]"
        >
          {views.map((v) => (
            <button
              key={v.key}
              onClick={() => setParams(v.key === 'reported' ? {} : { view: v.key })}
              aria-current={view === v.key ? 'page' : undefined}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
                view === v.key
                  ? 'border-text-primary text-text-primary'
                  : 'border-transparent text-text-secondary hover:text-primary'
              }`}
            >
              {v.label}
              {v.count !== undefined && (
                <span
                  className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                    v.key === 'reported' && v.count > 0 ? 'bg-red-500/20 text-red-200' : 'bg-dark-hover'
                  }`}
                >
                  {v.count}
                </span>
              )}
            </button>
          ))}
        </nav>
      )}
      {content}
    </PageShell>
  );
}
