import { useState } from 'react';
import { useDebouncedSetter } from '../utils/debounceHelper';
import { useDismissReports, useModList, useSetStatus, useUserStatus } from './hooks';
import { REPORT_REASONS } from './ReportMenu';
import type { MeUser, Suggestion, SuggestionStatus, UserStatus } from './types';
import { Notice, STATUS_META, StatusBadge, shortDate } from './ui';

const CHOICES: { status: SuggestionStatus; label: string }[] = [
  { status: 'open', label: 'Open' },
  { status: 'planned', label: 'Planned' },
  { status: 'in_progress', label: 'In progress' },
  { status: 'completed', label: 'Completed' },
  { status: 'not_planned', label: 'Not planned' },
  { status: 'duplicate', label: 'Duplicate' },
  { status: 'removed', label: 'Remove' },
];

const PRESETS: Partial<Record<SuggestionStatus, string[]>> = {
  removed: ['Spam', 'Offensive or hateful', 'Not about the game', 'Low effort or joke', 'Personal information'],
  not_planned: ['Out of scope for the game', 'Not technically possible', 'Conflicts with the game’s direction'],
  completed: ['Added in the latest update'],
};

const NOTE_HINT: Partial<Record<SuggestionStatus, string>> = {
  removed: 'Reason (required). Only the author and mods see it.',
  not_planned: 'Why it won’t happen (optional, shown publicly)',
  duplicate: 'Optional note, shown publicly',
};

const field =
  'w-full rounded-md border border-border bg-dark px-3 py-1.5 text-sm text-text-primary placeholder:text-muted focus:border-text-secondary focus:outline-none';

function DuplicatePicker({
  selfId,
  game,
  value,
  onChange,
}: {
  selfId: string;
  game: string;
  value: { id: string; title: string } | null;
  onChange: (_v: { id: string; title: string } | null) => void;
}) {
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const debounced = useDebouncedSetter(setQ, 300);
  const results = useModList(
    { status: 'all', reported: false, hidden: false, q, game, sort: 'top', page: 1 },
    q.trim().length >= 2
  );
  const options = (results.data?.data ?? []).filter(
    (x) => x.id !== selfId && x.status !== 'removed' && x.status !== 'duplicate'
  );

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-dark px-3 py-2 text-sm">
        <span className="min-w-0 truncate text-text-primary">
          Original: <span className="font-medium">{value.title}</span>
        </span>
        <button onClick={() => onChange(null)} className="shrink-0 text-xs text-text-secondary underline">
          Change
        </button>
      </div>
    );
  }
  return (
    <div>
      <input
        className={field}
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          debounced(e.target.value);
        }}
        placeholder="Search for the original idea by title"
        aria-label="Search for the original idea"
      />
      {q.trim().length >= 2 && (
        <ul className="mt-1 max-h-48 overflow-auto rounded-md border border-border bg-dark">
          {results.isLoading && <li className="px-3 py-2 text-xs text-text-secondary">Searching…</li>}
          {!results.isLoading && options.length === 0 && (
            <li className="px-3 py-2 text-xs text-text-secondary">No matching ideas.</li>
          )}
          {options.slice(0, 8).map((o) => (
            <li key={o.id}>
              <button
                onClick={() => onChange({ id: o.id, title: o.title })}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-dark-hover"
              >
                <span className="min-w-0 truncate text-text-primary">{o.title}</span>
                <span className="shrink-0 text-xs tabular-nums text-text-secondary">▲ {o.up}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function accountAge(iso?: string): string {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return days >= 365 ? `${Math.floor(days / 365)} yr old account` : `${days} day old account`;
}

/** Mirrors the server rule: mods act on regular users; admins also on mods and council. */
function canActOn(me: MeUser, s: Suggestion) {
  if (!s.authorId || s.authorId === me.id || s.authorRole === 'admin') return false;
  if (me.role === 'admin') return true;
  return s.authorRole === 'user' && !s.authorCouncil;
}

function AuthorActions({ s, me }: { s: Suggestion; me: MeUser }) {
  const userStatus = useUserStatus();
  const [confirm, setConfirm] = useState<UserStatus | null>(null);
  if (!s.authorId) return null;
  const status = s.authorStatus ?? 'active';
  const allowed = canActOn(me, s);
  const LABEL: Record<UserStatus, string> = { active: 'Unban', shadowbanned: 'Shadowban', banned: 'Ban' };
  const HELP: Record<UserStatus, string> = {
    active: 'Their ideas and votes count again.',
    shadowbanned: 'They can keep posting, but nobody else sees their ideas and their votes don’t count.',
    banned: 'They can’t log in to post or vote.',
  };
  const options: UserStatus[] = status === 'active' ? ['shadowbanned', 'banned'] : ['active'];
  return (
    <div className="mt-3 rounded-md border border-border/70 bg-dark/50 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-text-secondary">
        <span>
          Author: <span className="text-text-primary">{s.authorLogin}</span>
        </span>
        {s.authorCreated && <span title={shortDate(s.authorCreated)}>{accountAge(s.authorCreated)}</span>}
        {status !== 'active' && (
          <span className="rounded bg-red-500/15 px-1.5 py-0.5 font-medium text-red-300">
            {status === 'banned' ? 'Banned' : 'Shadowbanned'}
          </span>
        )}
        {s.authorRole !== 'user' && <span className="rounded bg-dark-hover px-1.5 py-0.5">{s.authorRole}</span>}
        {s.authorCouncil && <span className="rounded bg-council-soft px-1.5 py-0.5 text-council">council</span>}
      </div>
      {allowed && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {confirm ? (
            <>
              <span className="text-text-primary">
                {LABEL[confirm]} {s.authorName}? {HELP[confirm]}
              </span>
              <button
                disabled={userStatus.isPending}
                onClick={() =>
                  userStatus.mutate({ id: s.authorId!, status: confirm }, { onSuccess: () => setConfirm(null) })
                }
                className="rounded bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {LABEL[confirm]}
              </button>
              <button onClick={() => setConfirm(null)} className="px-1 text-text-secondary hover:text-primary">
                Cancel
              </button>
            </>
          ) : (
            options.map((o) => (
              <button
                key={o}
                onClick={() => setConfirm(o)}
                className="rounded border border-border px-2 py-1 font-medium text-text-primary hover:bg-dark-hover"
              >
                {LABEL[o]} author
              </button>
            ))
          )}
          {userStatus.isError && <span className="text-red-300">{userStatus.error.message}</span>}
        </div>
      )}
    </div>
  );
}

export default function ManagePanel({ s, me, onDone }: { s: Suggestion; me: MeUser; onDone?: () => void }) {
  const [target, setTarget] = useState<SuggestionStatus>(s.status);
  const [note, setNote] = useState(s.modNote ?? '');
  const [dup, setDup] = useState<{ id: string; title: string } | null>(s.duplicateOf ?? null);
  const setStatus = useSetStatus();
  const dismiss = useDismissReports();

  const trimmed = note.trim();
  const changed =
    target !== s.status || trimmed !== (s.modNote ?? '') || (target === 'duplicate' && dup?.id !== s.duplicateOf?.id);
  const valid =
    (target !== 'removed' || trimmed.length >= 3) && (target !== 'duplicate' || !!dup) && trimmed.length <= 300;

  const save = () =>
    setStatus.mutate(
      {
        id: s.id,
        status: target,
        note: trimmed,
        from: s.status,
        ...(target === 'duplicate' && dup ? { duplicateOf: dup } : {}),
      },
      { onSuccess: () => onDone?.() }
    );

  return (
    <div className="mt-3 rounded-lg border border-border bg-dark-hover/40 p-3">
      {!!s.reportCount && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-red-500/10 px-3 py-2 text-xs text-red-100">
          <span>
            {s.reportCount} {s.reportCount === 1 ? 'report' : 'reports'}
            {s.reports &&
              `: ${REPORT_REASONS.filter((r) => s.reports?.[r.key])
                .map((r) => `${r.label.toLowerCase()} (${s.reports?.[r.key]})`)
                .join(', ')}`}
            {s.autoHidden && '. Hidden from the public until you decide.'}
          </span>
          <button
            disabled={dismiss.isPending}
            onClick={() => dismiss.mutate(s.id)}
            className="rounded border border-red-300/40 px-2 py-1 font-semibold hover:bg-red-500/10 disabled:opacity-50"
          >
            Keep it, dismiss reports
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Set status">
        {CHOICES.map((c) => {
          const M = STATUS_META[c.status];
          const on = target === c.status;
          return (
            <button
              key={c.status}
              role="radio"
              aria-checked={on}
              onClick={() => setTarget(c.status)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition-colors ${
                on ? `${M.cls} ring-2 ring-current` : 'text-text-secondary ring-border hover:text-primary'
              }`}
            >
              <M.Icon size={12} strokeWidth={2.5} aria-hidden />
              {c.label}
            </button>
          );
        })}
      </div>

      {target === 'duplicate' && (
        <div className="mt-3">
          <DuplicatePicker selfId={s.id} game={s.game} value={dup} onChange={setDup} />
        </div>
      )}

      <div className="mt-3">
        {PRESETS[target] && (
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            {PRESETS[target]!.map((p) => (
              <button
                key={p}
                onClick={() => setNote(p)}
                className="rounded border border-border px-2 py-0.5 text-xs text-text-secondary hover:text-primary"
              >
                {p}
              </button>
            ))}
          </div>
        )}
        <input
          className={field}
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
          placeholder={NOTE_HINT[target] ?? 'Note shown with the status (optional)'}
          aria-label="Mod note"
        />
      </div>

      {setStatus.isError && (
        <div className="mt-3">
          <Notice tone="error">{setStatus.error.message}</Notice>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          disabled={!changed || !valid || setStatus.isPending}
          onClick={save}
          className={`rounded-md px-3 py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
            target === 'removed'
              ? 'bg-red-600 text-white hover:bg-red-500'
              : 'bg-text-primary text-dark hover:opacity-85'
          }`}
        >
          {setStatus.isPending ? 'Saving…' : target === 'removed' ? 'Remove idea' : 'Save'}
        </button>
        {target !== s.status && (
          <span className="flex items-center gap-1.5 text-xs text-text-secondary">
            <StatusBadge status={s.status} />→<StatusBadge status={target} />
          </span>
        )}
      </div>

      <AuthorActions s={s} me={me} />
    </div>
  );
}
