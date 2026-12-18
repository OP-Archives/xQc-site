import { ChevronDown, ChevronUp } from 'lucide-react';
import type { VoteValue } from './types';
import { formatCount } from './ui';

interface Props {
  up: number;
  down: number;
  mine: VoteValue;
  disabled?: boolean;
  onVote: (_value: VoteValue) => void;
}

/** Up and down counts are always shown separately, never folded into one number. */
export default function VoteRail({ up, down, mine, disabled, onVote }: Props) {
  const btn =
    'flex w-full flex-col items-center rounded-md px-1 py-1 transition-colors disabled:cursor-not-allowed disabled:opacity-60';
  return (
    <div className="flex w-14 shrink-0 flex-col items-center gap-1" role="group" aria-label="Vote">
      <button
        className={`${btn} ${mine === 1 ? 'bg-upvote/15 text-upvote' : 'text-text-secondary hover:bg-dark-hover hover:text-upvote'}`}
        aria-pressed={mine === 1}
        aria-label={`Upvote (${up} upvotes)`}
        disabled={disabled}
        onClick={() => onVote(mine === 1 ? 0 : 1)}
      >
        <ChevronUp size={22} strokeWidth={2.5} />
        <span className="text-sm font-semibold tabular-nums">{formatCount(up)}</span>
      </button>
      <button
        className={`${btn} ${mine === -1 ? 'bg-downvote/15 text-downvote' : 'text-text-secondary hover:bg-dark-hover hover:text-downvote'}`}
        aria-pressed={mine === -1}
        aria-label={`Downvote (${down} downvotes)`}
        disabled={disabled}
        onClick={() => onVote(mine === -1 ? 0 : -1)}
      >
        <span className="text-sm font-semibold tabular-nums">{formatCount(down)}</span>
        <ChevronDown size={22} strokeWidth={2.5} />
      </button>
    </div>
  );
}
