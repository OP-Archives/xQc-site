import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { parseAudioUrl, PROVIDER_NAMES } from './audio';
import AudioClip from './AudioClip';
import { useGames, useMe, useSubmitSuggestion, useSuggestionsConfig } from './hooks';
import Turnstile from './Turnstile';
import { AUTH_ERRORS, AuthBar, LoginButton, Notice, PageShell, shortDate, SubNav } from './ui';

const TURNSTILE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

const field =
  'w-full rounded-lg border border-border bg-dark px-3 py-2 text-sm text-text-primary placeholder:text-muted focus:border-text-secondary focus:outline-none';

function Counter({ n, min, max }: { n: number; min: number; max: number }) {
  const bad = n > max || (n > 0 && n < min);
  return (
    <span className={`text-xs tabular-nums ${bad ? 'text-red-300' : 'text-text-secondary'}`}>{`${n}/${max}`}</span>
  );
}

export default function SubmitPage() {
  const { data: me, isLoading: meLoading } = useMe();
  const { data: config } = useSuggestionsConfig();
  const submit = useSubmitSuggestion();
  const user = me?.user ?? null;

  const [params, setParams] = useSearchParams();
  const gamesQuery = useGames();
  const openGames = (gamesQuery.data?.data ?? []).filter((g) => g.open);
  const [picked, setPicked] = useState(params.get('game') ?? '');
  const game = openGames.find((g) => g.slug === picked)?.slug ?? (openGames.length === 1 ? openGames[0].slug : '');
  const subChannel = config?.subChannel ?? 'xQc';

  // Coming back from Twitch with an error: show it once.
  const [authError, setAuthError] = useState('');
  const authParam = params.get('auth_error');
  useEffect(() => {
    if (!authParam) return;
    setAuthError(AUTH_ERRORS[authParam] ?? AUTH_ERRORS.server);
    setParams(
      (p) => {
        p.delete('auth_error');
        return p;
      },
      { replace: true }
    );
  }, [authParam, setParams]);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [token, setToken] = useState('');
  const onToken = useCallback((t: string) => setToken(t), []);

  useEffect(() => {
    document.title = `Suggest an idea - ${import.meta.env.VITE_CHANNEL}`;
  }, []);

  const limits = config ?? { titleMin: 5, titleMax: 80, bodyMin: 20, bodyMax: 1000, categories: [] as string[] };
  const parsed = parseAudioUrl(audioUrl);
  const needsTurnstile = !!config?.turnstileEnabled && !!TURNSTILE_KEY;
  const t = title.trim().length;
  const b = body.trim().length;
  const ready =
    t >= limits.titleMin &&
    t <= limits.titleMax &&
    b >= limits.bodyMin &&
    b <= limits.bodyMax &&
    !!category &&
    !!game &&
    !parsed.error &&
    (!needsTurnstile || !!token);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready || submit.isPending) return;
    submit.mutate({
      game,
      title: title.trim(),
      body: body.trim(),
      category,
      ...(audioUrl.trim() ? { audioUrl: audioUrl.trim() } : {}),
      ...(needsTurnstile ? { turnstileToken: token } : {}),
    });
  };

  let content;
  if (meLoading || gamesQuery.isLoading) {
    content = <div className="h-64 animate-pulse rounded-xl bg-dark-light" />;
  } else if (!user) {
    content = (
      <div className="rounded-xl border border-border bg-dark-light p-6">
        <p className="font-medium text-text-primary">Log in with Twitch to suggest an idea.</p>
        <p className="mt-1 text-sm text-text-secondary">
          {config?.subOnly
            ? `Suggesting is for ${subChannel} subs, so Twitch will ask to let us see if you’re subscribed. Voting is open to everyone.`
            : 'We only use your Twitch name and picture. No email, no posting.'}
        </p>
        <div className="mt-4">
          <LoginButton checkSub={config?.subOnly} />
        </div>
      </div>
    );
  } else if (!user.canSubmit) {
    content = (
      <Notice>
        Your Twitch account can submit ideas from {shortDate(user.submitEligibleAt)}. New accounts wait a while to keep
        spam out. You can still browse and vote.
      </Notice>
    );
  } else if (user.subStatus === 'none') {
    content = (
      <div className="rounded-xl border border-border bg-dark-light p-6">
        <p className="font-medium text-text-primary">Suggesting ideas is for {subChannel} subs.</p>
        <p className="mt-1 text-sm text-text-secondary">
          Twitch says {user.displayName} isn’t subscribed right now. Gifted and Prime subs count too. You can still vote
          on every idea.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <a
            href={`https://www.twitch.tv/subs/${subChannel.toLowerCase()}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-md bg-text-primary px-4 py-1.5 text-sm font-semibold text-dark hover:opacity-85"
          >
            Subscribe on Twitch
          </a>
          <LoginButton label="Check again" checkSub />
        </div>
      </div>
    );
  } else if (user.subStatus === 'unverified') {
    content = (
      <div className="rounded-xl border border-border bg-dark-light p-6">
        <p className="font-medium text-text-primary">Confirm your sub to suggest an idea.</p>
        <p className="mt-1 text-sm text-text-secondary">
          Suggesting is for {subChannel} subs. Twitch will tell us whether you’re subscribed and bring you right back.
        </p>
        <div className="mt-4">
          <LoginButton label="Check my sub" checkSub />
        </div>
      </div>
    );
  } else if (gamesQuery.isError) {
    content = <Notice tone="error">{gamesQuery.error.message}</Notice>;
  } else if (openGames.length === 0) {
    content = <Notice>No game is taking new ideas right now. You can still vote on the ones already posted.</Notice>;
  } else if (submit.isSuccess) {
    content = (
      <div className="rounded-xl border border-border bg-dark-light p-6">
        <div className="flex items-center gap-2 font-semibold text-text-primary">
          <CheckCircle2 size={20} className="text-upvote" />
          Your idea is live
        </div>
        <p className="mt-2 text-sm text-text-secondary">
          Anyone can vote on it now. It can take a few seconds to show in the main list.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
          <Link to={`/suggestions/${submit.data?.id ?? ''}`} className="underline">
            View your idea
          </Link>
          <button
            className="underline"
            onClick={() => {
              setTitle('');
              setBody('');
              setAudioUrl('');
              setToken('');
              submit.reset();
            }}
          >
            Suggest another
          </button>
        </div>
      </div>
    );
  } else {
    content = (
      <form
        onSubmit={onSubmit}
        className="space-y-5 rounded-xl border border-border bg-dark-light p-4 sm:p-6"
        noValidate
      >
        {submit.isError && <Notice tone="error">{submit.error.message}</Notice>}

        {openGames.length > 1 && (
          <div>
            <label htmlFor="sg-game" className="mb-1.5 block text-sm font-medium text-text-primary">
              Game
            </label>
            <select id="sg-game" className={field} value={game} onChange={(e) => setPicked(e.target.value)}>
              <option value="" disabled>
                Pick one
              </option>
              {openGames.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label htmlFor="sg-title" className="text-sm font-medium text-text-primary">
              Title
            </label>
            <Counter n={t} min={limits.titleMin} max={limits.titleMax} />
          </div>
          <input
            id="sg-title"
            className={field}
            value={title}
            maxLength={limits.titleMax + 20}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a drift mode for the mountain roads"
            autoComplete="off"
          />
        </div>

        <div>
          <label htmlFor="sg-category" className="mb-1.5 block text-sm font-medium text-text-primary">
            Category
          </label>
          <select id="sg-category" className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="" disabled>
              Pick one
            </option>
            {limits.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label htmlFor="sg-body" className="text-sm font-medium text-text-primary">
              Describe the idea
            </label>
            <Counter n={b} min={limits.bodyMin} max={limits.bodyMax} />
          </div>
          <textarea
            id="sg-body"
            className={`${field} min-h-36 resize-y`}
            value={body}
            maxLength={limits.bodyMax + 50}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What should happen, and why would it make the game better?"
          />
          <p className="mt-1 text-xs text-text-secondary">Plain text only. Links go in the voice clip field below.</p>
        </div>

        <div>
          <label htmlFor="sg-audio" className="mb-1.5 block text-sm font-medium text-text-primary">
            Voice clip <span className="font-normal text-text-secondary">(optional)</span>
          </label>
          <input
            id="sg-audio"
            className={field}
            value={audioUrl}
            onChange={(e) => setAudioUrl(e.target.value)}
            placeholder="youtube.com/…, soundcloud.com/…, or vocaroo.com/…"
            inputMode="url"
            autoComplete="off"
            aria-describedby="sg-audio-help"
            aria-invalid={!!parsed.error}
          />
          <p id="sg-audio-help" className={`mt-1 text-xs ${parsed.error ? 'text-red-300' : 'text-text-secondary'}`}>
            {parsed.error ||
              (parsed.audio
                ? `${PROVIDER_NAMES[parsed.audio.provider]} clip found. Press play to check it.`
                : 'Pitch it out loud. Record one free at vocaroo.com, or link a YouTube or SoundCloud clip.')}
          </p>
          {parsed.audio && (
            <div className="mt-2">
              <AudioClip key={`${parsed.audio.provider}:${parsed.audio.ref}`} audio={parsed.audio} />
            </div>
          )}
        </div>

        {needsTurnstile && <Turnstile siteKey={TURNSTILE_KEY!} onToken={onToken} />}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-text-secondary">
            Your idea goes live right away. Spam, slurs, and off-topic posts get removed.
          </p>
          <button
            type="submit"
            disabled={!ready || submit.isPending}
            className="rounded-md bg-text-primary px-4 py-2 text-sm font-semibold text-dark transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submit.isPending ? 'Posting…' : 'Post idea'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <PageShell>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <SubNav active="all" />
        <AuthBar />
      </header>
      <Link
        to="/suggestions"
        className="mb-4 inline-flex items-center gap-1 text-sm text-text-secondary hover:text-primary"
      >
        <ArrowLeft size={16} />
        All ideas
      </Link>
      <h1 className="mb-1 text-3xl font-bold tracking-tight text-text-primary">Suggest an idea</h1>
      <p className="mb-6 text-text-secondary">
        One idea per post, up to 3 a day. Check the list first: duplicates get closed.
      </p>
      {authError && (
        <Notice tone="error" onDismiss={() => setAuthError('')}>
          {authError}
        </Notice>
      )}
      {content}
    </PageShell>
  );
}
