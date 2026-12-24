import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useGames, useMe, useMyVotes, useSuggestion, useVote } from './hooks';
import SuggestionCard from './SuggestionCard';
import type { VoteValue } from './types';
import { AuthBar, LoginButton, Notice, PageShell, shortDate, SubNav } from './ui';

/** One idea, with a shareable link. Duplicates point here. */
export default function IdeaPage() {
  const { id = '' } = useParams();
  const { data: me } = useMe();
  const user = me?.user ?? null;
  const idea = useSuggestion(id);
  const { data: myVotes } = useMyVotes(!!user);
  const multi = (useGames().data?.data.length ?? 0) > 1;
  const vote = useVote(!!user?.council);
  const [flash, setFlash] = useState<{ text: string; login?: boolean } | null>(null);

  useEffect(() => {
    if (idea.data) document.title = `${idea.data.title} - Ideas for ${idea.data.gameName}`;
  }, [idea.data]);

  const onVote = (value: VoteValue) => {
    if (!user) return setFlash({ text: 'Log in with Twitch to vote on ideas.', login: true });
    if (!user.canVote)
      return setFlash({ text: `Your Twitch account can vote from ${shortDate(user.voteEligibleAt)}.` });
    vote.mutate({ id, value }, { onError: (err) => setFlash({ text: err.message, login: err.status === 401 }) });
  };

  return (
    <PageShell>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <SubNav active="all" />
        <AuthBar />
      </header>
      <Link
        to={multi && idea.data ? `/suggestions?game=${idea.data.game}` : '/suggestions'}
        className="mb-4 inline-flex items-center gap-1 text-sm text-text-secondary hover:text-primary"
      >
        <ArrowLeft size={16} />
        {multi && idea.data ? `Ideas for ${idea.data.gameName}` : 'All ideas'}
      </Link>
      {flash && (
        <Notice onDismiss={() => setFlash(null)}>
          <div className="flex flex-wrap items-center gap-3">
            <span>{flash.text}</span>
            {flash.login && <LoginButton />}
          </div>
        </Notice>
      )}
      {idea.isLoading && <div className="h-48 animate-pulse rounded-xl bg-dark-light" />}
      {idea.isError && (
        <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
          <p className="font-medium text-text-primary">{idea.error.message}</p>
          <Link to="/suggestions" className="mt-3 inline-block text-sm font-semibold underline">
            Browse all ideas
          </Link>
        </div>
      )}
      {idea.data && (
        <SuggestionCard s={idea.data} me={user} standalone mine={myVotes?.votes[id] ?? 0} onVote={onVote} />
      )}
    </PageShell>
  );
}
