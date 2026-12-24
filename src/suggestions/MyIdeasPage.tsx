import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGames, useMe, useMySuggestions } from './hooks';
import SuggestionCard from './SuggestionCard';
import type { SuggestionStatus } from './types';
import { AuthBar, LoginButton, Notice, PageShell, STATUS_META, SubNav } from './ui';

export default function MyIdeasPage() {
  const { data: me, isLoading: meLoading } = useMe();
  const user = me?.user ?? null;
  const mine = useMySuggestions(!!user);
  const multi = (useGames().data?.data.length ?? 0) > 1;
  const [filter, setFilter] = useState<SuggestionStatus | 'all'>('all');
  const all = mine.data?.data ?? [];
  const shown = filter === 'all' ? all : all.filter((s) => s.status === filter);
  const present = (Object.keys(STATUS_META) as SuggestionStatus[]).filter((st) => all.some((s) => s.status === st));

  useEffect(() => {
    document.title = `My ideas - ${import.meta.env.VITE_CHANNEL}`;
  }, []);

  let content;
  if (meLoading || (user && mine.isLoading)) {
    content = <div className="h-40 animate-pulse rounded-xl bg-dark-light" />;
  } else if (!user) {
    content = (
      <div className="rounded-xl border border-border bg-dark-light p-6">
        <p className="mb-4 text-text-primary">Log in to see the ideas you’ve sent.</p>
        <LoginButton />
      </div>
    );
  } else if (mine.isError) {
    content = <Notice tone="error">{mine.error.message}</Notice>;
  } else if ((mine.data?.data ?? []).length === 0) {
    content = (
      <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
        <p className="font-medium text-text-primary">You haven’t suggested anything yet.</p>
        <Link to="/suggestions/new" className="mt-3 inline-block text-sm font-semibold underline">
          Suggest an idea
        </Link>
      </div>
    );
  } else {
    content = (
      <>
        {present.length > 1 && (
          <div className="mb-4 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Filter my ideas">
            {(['all', ...present] as const).map((st) => (
              <button
                key={st}
                role="radio"
                aria-checked={filter === st}
                onClick={() => setFilter(st)}
                className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                  filter === st ? 'bg-text-primary text-dark' : 'bg-dark-light text-text-secondary hover:text-primary'
                }`}
              >
                {st === 'all' ? 'All' : STATUS_META[st].label}{' '}
                <span className="tabular-nums opacity-70">
                  {st === 'all' ? all.length : all.filter((s) => s.status === st).length}
                </span>
              </button>
            ))}
          </div>
        )}
        <ol className="space-y-3">
          {shown.map((s) => (
            <li key={s.id}>
              <SuggestionCard s={s} showGame={multi} />
            </li>
          ))}
        </ol>
      </>
    );
  }

  return (
    <PageShell>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <SubNav active="mine" />
        <AuthBar />
      </header>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-text-primary">My ideas</h1>
      {content}
    </PageShell>
  );
}
