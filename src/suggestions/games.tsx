import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { useGameAdmin, useGames } from './hooks';
import type { Game } from './types';
import { Notice } from './ui';

const chip = (on: boolean) =>
  `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
    on
      ? 'border-text-primary bg-text-primary text-dark'
      : 'border-border bg-dark-light text-text-secondary hover:text-primary'
  }`;

/** Pick a game on the public list. Hidden while there's only one. */
export function GameSwitcher({
  games,
  value,
  onChange,
}: {
  games: Game[];
  value: string;
  onChange: (_slug: string) => void;
}) {
  if (games.length < 2) return null;
  return (
    <nav aria-label="Choose a game" className="mb-6 flex gap-2 overflow-x-auto [scrollbar-width:none]">
      <button className={chip(!value)} aria-current={!value ? 'true' : undefined} onClick={() => onChange('')}>
        All suggestions
      </button>
      {games.map((g) => (
        <button
          key={g.slug}
          className={chip(value === g.slug)}
          aria-current={value === g.slug ? 'true' : undefined}
          onClick={() => onChange(g.slug)}
        >
          {g.name}
          <span className="text-xs tabular-nums opacity-70">{g.ideas.toLocaleString('en')}</span>
        </button>
      ))}
    </nav>
  );
}

const field =
  'rounded-md border border-border bg-dark px-3 py-2 text-sm text-text-primary focus:border-text-secondary focus:outline-none';
const small =
  'rounded border border-border px-2 py-1 text-xs font-medium text-text-primary hover:bg-dark-hover disabled:opacity-40';

function GameRow({ g, canUp, canDown }: { g: Game; canUp: boolean; canDown: boolean }) {
  const admin = useGameAdmin();
  const [name, setName] = useState<string | null>(null);
  return (
    <li className="px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        {name === null ? (
          <div className="min-w-0">
            <div className="font-medium text-text-primary">{g.name}</div>
            <div className="text-xs text-text-secondary">
              {g.ideas.toLocaleString('en')} open {g.ideas === 1 ? 'idea' : 'ideas'}
              {!g.open && ', not taking new ones'}
            </div>
          </div>
        ) : (
          <form
            className="flex min-w-0 flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              admin.mutate({ type: 'update', slug: g.slug, name: name.trim() }, { onSuccess: () => setName(null) });
            }}
          >
            <input
              autoFocus
              className={`${field} min-w-0 flex-1`}
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              aria-label="Game name"
            />
            <button type="submit" className={small} disabled={admin.isPending || name.trim().length < 2}>
              Save
            </button>
            <button type="button" className={small} onClick={() => setName(null)}>
              Cancel
            </button>
          </form>
        )}
        {name === null && (
          <div className="ml-auto flex flex-wrap gap-2">
            <button
              className={small}
              disabled={!canUp || admin.isPending}
              aria-label={`Move ${g.name} up`}
              title="Move up"
              onClick={() => admin.mutate({ type: 'move', slug: g.slug, direction: 'up' })}
            >
              <ArrowUp size={14} />
            </button>
            <button
              className={small}
              disabled={!canDown || admin.isPending}
              aria-label={`Move ${g.name} down`}
              title="Move down"
              onClick={() => admin.mutate({ type: 'move', slug: g.slug, direction: 'down' })}
            >
              <ArrowDown size={14} />
            </button>
            <button className={small} onClick={() => setName(g.name)}>
              Rename
            </button>
            <button
              className={small}
              disabled={admin.isPending}
              onClick={() => admin.mutate({ type: 'update', slug: g.slug, open: !g.open })}
            >
              {g.open ? 'Close to new ideas' : 'Reopen'}
            </button>
            {g.ideas === 0 && (
              <button
                className={small}
                disabled={admin.isPending}
                onClick={() => admin.mutate({ type: 'delete', slug: g.slug })}
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>
      {admin.isError && <p className="mt-2 text-red-300">{admin.error.message}</p>}
    </li>
  );
}

/** Moderation page, admins only. */
export function GamesAdmin() {
  const games = useGames();
  const add = useGameAdmin();
  const [name, setName] = useState('');
  return (
    <div className="space-y-6">
      <form
        className="rounded-xl border border-border bg-dark-light p-4"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate({ type: 'add', name: name.trim() }, { onSuccess: () => setName('') });
        }}
      >
        <label htmlFor="game-name" className="mb-3 block font-semibold text-text-primary">
          Add a game
        </label>
        <div className="flex gap-3">
          <input
            id="game-name"
            className={`${field} min-w-0 flex-1`}
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder="Game name"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={add.isPending || name.trim().length < 2}
            className="rounded-md bg-text-primary px-3 py-2 text-sm font-semibold text-dark disabled:opacity-40"
          >
            Add
          </button>
        </div>
        {add.isError && <p className="mt-2 text-sm text-red-300">{add.error.message}</p>}
        <p className="mt-3 text-xs text-text-secondary">
          Closing a game stops new ideas. The ones already posted stay up and people can still vote on them. Use the
          arrows to set the order people see. New games go last.
        </p>
      </form>
      {games.isLoading && <div className="h-32 animate-pulse rounded-xl bg-dark-light" />}
      {games.isError && <Notice tone="error">{games.error.message}</Notice>}
      {games.data && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-dark-light">
          {games.data.data.map((g, i, all) => (
            // Closed games are always listed after open ones, so moves stay within each group.
            <GameRow key={g.slug} g={g} canUp={all[i - 1]?.open === g.open} canDown={all[i + 1]?.open === g.open} />
          ))}
        </ul>
      )}
    </div>
  );
}
