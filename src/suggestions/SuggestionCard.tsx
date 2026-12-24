import { Copy, Lock, Settings2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import AudioClip from './AudioClip';
import { CouncilVotes } from './council';
import { SealGlyph } from './icons';
import ManagePanel from './ManagePanel';
import ReportMenu from './ReportMenu';
import type { MeUser, Suggestion, VoteValue } from './types';
import { Avatar, isClosed, isModRole, STATUS_META, StatusBadge, timeAgo } from './ui';
import VoteRail from './VoteRail';

interface Props {
  s: Suggestion;
  me?: MeUser | null;
  mine?: VoteValue;
  onVote?: (_value: VoteValue) => void;
  footer?: ReactNode;
  /** Moderation page: show hidden/report flags, who changed it, author tools. */
  modView?: boolean;
  /** Idea page: no link on the title, body never clamped. */
  standalone?: boolean;
  /** Name the game (when the list mixes several). */
  showGame?: boolean;
  selected?: boolean;
  onSelect?: (_on: boolean) => void;
}

const NOTE_LABEL: Partial<Record<Suggestion['status'], string>> = {
  planned: 'Planned',
  in_progress: 'Update',
  completed: 'Completed',
  not_planned: 'Not planned',
  duplicate: 'Duplicate',
  removed: 'Removed',
  open: 'Mod note',
};

export default function SuggestionCard({
  s,
  me,
  mine = 0,
  onVote,
  footer,
  modView,
  standalone,
  showGame,
  selected,
  onSelect,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [managing, setManaging] = useState(false);
  const backed = s.councilUp > 0;
  const closed = isClosed(s.status);
  const long = !standalone && (s.body.length > 280 || s.body.split('\n').length > 4);
  const isMod = !!me && isModRole(me.role);
  const dim = closed && !modView;

  return (
    <article
      className={`relative flex gap-3 rounded-xl border bg-dark-light p-3 sm:gap-4 sm:p-4 ${
        backed ? 'border-council/40' : 'border-border'
      } ${selected ? 'ring-2 ring-text-secondary/60' : ''}`}
    >
      {backed && <span aria-hidden className="absolute inset-y-3 left-0 w-[3px] rounded-r bg-council" />}
      {onSelect && (
        <input
          type="checkbox"
          checked={!!selected}
          onChange={(e) => onSelect(e.target.checked)}
          aria-label={`Select “${s.title}”`}
          className="mt-1 h-4 w-4 shrink-0 accent-white"
        />
      )}
      {onVote && (
        <div className="flex flex-col items-center">
          <VoteRail up={s.up} down={s.down} mine={mine} disabled={closed} onVote={onVote} />
          {closed && (
            <span className="mt-1 flex items-center gap-0.5 text-[10px] text-text-secondary" title="Voting is closed">
              <Lock size={10} /> closed
            </span>
          )}
        </div>
      )}
      <div className={`min-w-0 flex-1 ${dim ? 'opacity-90' : ''}`}>
        <div className="flex flex-wrap items-center gap-2">
          {(s.status !== 'open' || modView) && <StatusBadge status={s.status} />}
          {backed && (
            <span className="inline-flex items-center gap-1 rounded-full bg-council-soft px-2 py-0.5 text-xs font-semibold text-council">
              <SealGlyph size={13} />
              Council pick
            </span>
          )}
          {modView && s.autoHidden && (
            <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">
              Hidden by reports
            </span>
          )}
          {modView && s.hidden && (
            <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">
              Hidden: author shadowbanned
            </span>
          )}
          {modView && !!s.reportCount && !s.autoHidden && (
            <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-200">
              {s.reportCount} {s.reportCount === 1 ? 'report' : 'reports'}
            </span>
          )}
        </div>

        <h2
          className={`mt-1.5 text-base font-semibold leading-snug break-words ${dim ? 'text-text-secondary' : 'text-text-primary'}`}
        >
          {standalone ? (
            s.title
          ) : (
            <Link to={`/suggestions/${s.id}`} className="hover:underline">
              {s.title}
            </Link>
          )}
        </h2>
        <p
          className={`mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-text-secondary ${
            long && !expanded ? 'line-clamp-4' : ''
          }`}
        >
          {s.body}
        </p>
        {long && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 text-xs font-medium text-text-primary hover:underline"
          >
            {expanded ? 'Show less' : 'Read more'}
          </button>
        )}

        {s.status === 'duplicate' && s.duplicateOf && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-text-secondary">
            <Copy size={14} aria-hidden />
            Duplicate of{' '}
            <Link to={`/suggestions/${s.duplicateOf.id}`} className="font-medium text-text-primary underline">
              {s.duplicateOf.title}
            </Link>
          </p>
        )}
        {s.modNote && (
          <div
            className={`mt-3 rounded-md border-l-2 bg-dark px-3 py-2 text-sm ${
              s.status === 'removed' ? 'border-red-400 text-red-100' : 'border-text-secondary/50 text-text-primary'
            }`}
          >
            <span className="font-semibold">{NOTE_LABEL[s.status] ?? STATUS_META[s.status].label}: </span>
            {s.modNote}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-text-secondary">
          {showGame && <span className="font-semibold text-text-primary">{s.gameName}</span>}
          <span className="rounded bg-dark-hover px-2 py-0.5 font-medium text-text-primary">{s.category}</span>
          <span className="inline-flex items-center gap-1.5">
            <Avatar src={s.authorAvatar} name={s.authorName} size={16} />
            {s.authorName}
          </span>
          <time dateTime={s.createdAt} title={new Date(s.createdAt).toLocaleString()}>
            {timeAgo(s.createdAt)}
          </time>
          {s.audio && <AudioClip audio={s.audio} />}
          <span className="ml-auto flex items-center gap-1">
            {me && !modView && s.status !== 'removed' && <ReportMenu id={s.id} />}
            {isMod && !modView && (
              <button
                onClick={() => setManaging((v) => !v)}
                aria-expanded={managing}
                className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs font-medium text-text-secondary hover:bg-dark-hover hover:text-primary"
              >
                <Settings2 size={12} />
                Manage
              </button>
            )}
          </span>
        </div>

        {modView && s.changedAt && (
          <p className="mt-2 text-xs text-text-secondary">
            Last changed by {s.changedBy ?? 'a mod'} {timeAgo(s.changedAt)}
          </p>
        )}

        <CouncilVotes votes={s.council} councilUp={s.councilUp} councilDown={s.councilDown} />
        {isMod && (managing || modView) && me && (
          <ManagePanel key={`${s.id}:${s.status}`} s={s} me={me} onDone={() => setManaging(false)} />
        )}
        {footer}
      </div>
    </article>
  );
}
