import { useCouncil } from './hooks';
import { SealGlyph } from './icons';
import type { CouncilVote } from './types';
import { Avatar } from './ui';

/** Shown on a card when council members voted. Names are public by design. */
export function CouncilVotes({
  votes,
  councilUp,
  councilDown,
}: {
  votes?: CouncilVote[];
  councilUp: number;
  councilDown: number;
}) {
  if (councilUp + councilDown === 0) return null;
  const ups = (votes ?? []).filter((v) => v.value === 1);
  const downs = (votes ?? []).filter((v) => v.value === -1);
  const names = (list: CouncilVote[]) => {
    const shown = list.slice(0, 3).map((v) => v.name);
    const extra = list.length - shown.length;
    return shown.join(', ') + (extra > 0 ? ` and ${extra} more` : '');
  };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/70 pt-3 text-xs">
      {councilUp > 0 && (
        <div className="flex items-center gap-2 text-council">
          <SealGlyph size={16} />
          <span className="flex -space-x-1.5">
            {ups.slice(0, 5).map((v) => (
              <Avatar key={v.name} src={v.avatar} name={v.name} size={20} className="ring-2 ring-dark-light" />
            ))}
          </span>
          <span className="font-medium">
            {ups.length > 0
              ? `Backed by ${names(ups)}`
              : `Backed by ${councilUp} council ${councilUp === 1 ? 'member' : 'members'}`}
          </span>
        </div>
      )}
      {councilDown > 0 && (
        <span className="text-text-secondary">
          {downs.length > 0
            ? `Council against: ${names(downs)}`
            : `${councilDown} council ${councilDown === 1 ? 'vote' : 'votes'} against`}
        </span>
      )}
    </div>
  );
}

/** Public roster so viewers know who the council is and what their vote means. */
export function CouncilStrip() {
  const { data } = useCouncil();
  const members = data?.data ?? [];
  if (members.length === 0) return null;
  return (
    <section aria-label="The council" className="mb-6 rounded-xl border border-council/30 bg-council-soft px-4 py-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-council">
        <SealGlyph size={18} />
        The council
      </div>
      <p className="mt-1 text-sm text-text-secondary">
        Hand-picked voters. Each council vote counts {data?.weight ?? ''}× when ideas are ranked, and their names show
        on the ideas they back.
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
        {members.map((m) => (
          <li key={m.login} className="flex items-center gap-1.5 text-sm text-text-primary">
            <Avatar src={m.avatar} name={m.name} size={20} />
            {m.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
