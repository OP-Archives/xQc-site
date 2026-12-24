import {
  CalendarClock,
  CheckCircle2,
  CircleDot,
  CircleSlash,
  Clock,
  Copy,
  EyeOff,
  Hammer,
  LogOut,
  X,
} from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type SimpleBarCore from 'simplebar-core';
import SimpleBar from 'simplebar-react';
import Footer from '../utils/Footer';
import { useLogout, useMe } from './hooks';
import { TwitchGlyph } from './icons';
import { loginUrl } from './suggestions-client';
import { OPEN_STATUSES, type SuggestionStatus } from './types';

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31536000],
  ['month', 2592000],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
];
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(iso: string): string {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  for (const [unit, secs] of UNITS) {
    if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
  }
  return 'just now';
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export function formatCount(n: number): string {
  return Math.abs(n) >= 10000 ? compact.format(n) : n.toLocaleString('en');
}

export function PageShell({ children, scrollKey }: { children: ReactNode; scrollKey?: string }) {
  const ref = useRef<SimpleBarCore | null>(null);
  useEffect(() => {
    ref.current?.getScrollElement()?.scrollTo({ top: 0 });
  }, [scrollKey]);
  return (
    <SimpleBar ref={ref} className="min-h-0 h-full w-full">
      <div className="px-4 py-6 md:px-6 md:py-10 w-full">
        <div className="mx-auto w-full max-w-3xl">{children}</div>
      </div>
      <Footer />
    </SimpleBar>
  );
}

// Twitch avatars only ever come from Twitch's CDN; anything else falls back to an initial.
const AVATAR_HOST = 'https://static-cdn.jtvnw.net/';

export function Avatar({
  src,
  name,
  size = 24,
  className = '',
}: {
  src?: string;
  name: string;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size };
  if (src && src.startsWith(AVATAR_HOST)) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        className={`shrink-0 rounded-full bg-dark-hover object-cover ${className}`}
        style={style}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-dark-hover text-[10px] font-semibold text-text-secondary ${className}`}
      style={style}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export const STATUS_META: Record<SuggestionStatus, { label: string; cls: string; Icon: typeof Clock }> = {
  open: { label: 'Open', cls: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30', Icon: CircleDot },
  planned: { label: 'Planned', cls: 'bg-sky-500/15 text-sky-300 ring-sky-400/30', Icon: CalendarClock },
  in_progress: { label: 'In progress', cls: 'bg-amber-500/15 text-amber-200 ring-amber-400/30', Icon: Hammer },
  completed: { label: 'Completed', cls: 'bg-violet-500/15 text-violet-300 ring-violet-400/30', Icon: CheckCircle2 },
  not_planned: { label: 'Not planned', cls: 'bg-zinc-500/20 text-zinc-300 ring-zinc-400/30', Icon: CircleSlash },
  duplicate: { label: 'Duplicate', cls: 'bg-zinc-500/20 text-zinc-300 ring-zinc-400/30', Icon: Copy },
  removed: { label: 'Removed', cls: 'bg-red-500/15 text-red-300 ring-red-400/30', Icon: EyeOff },
};

export const isClosed = (s: SuggestionStatus) => !OPEN_STATUSES.includes(s);

export function StatusBadge({ status, size = 'sm' }: { status: SuggestionStatus; size?: 'sm' | 'lg' }) {
  const m = STATUS_META[status];
  if (!m) return null;
  const sz = size === 'lg' ? 'gap-1.5 px-2.5 py-1 text-sm' : 'gap-1 px-2 py-0.5 text-xs';
  return (
    <span className={`inline-flex items-center rounded-full font-semibold ring-1 ring-inset ${sz} ${m.cls}`}>
      <m.Icon size={size === 'lg' ? 15 : 12} strokeWidth={2.5} aria-hidden />
      {m.label}
    </span>
  );
}

export function Notice({
  tone = 'info',
  children,
  onDismiss,
}: {
  tone?: 'info' | 'error';
  children: ReactNode;
  onDismiss?: () => void;
}) {
  const cls =
    tone === 'error' ? 'border-red-500/40 bg-red-500/10 text-red-100' : 'border-border bg-dark-light text-text-primary';
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`mb-4 flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${cls}`}
    >
      <div className="min-w-0">{children}</div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100 focus-visible:outline-2"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

export function LoginButton({
  label = 'Log in with Twitch',
  next,
  checkSub,
}: {
  label?: string;
  next?: string;
  checkSub?: boolean;
}) {
  const location = useLocation();
  const target = next ?? `${location.pathname}${location.search}`;
  return (
    <a
      href={loginUrl(target, checkSub)}
      className="inline-flex items-center gap-2 rounded-md bg-[#9146ff] px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-[#7c3aed] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9146ff]"
    >
      <TwitchGlyph size={16} />
      {label}
    </a>
  );
}

export function AuthBar() {
  const { data, isLoading } = useMe();
  const logout = useLogout();
  if (isLoading) return <div className="h-8 w-36 animate-pulse rounded-md bg-dark-light" />;
  const user = data?.user;
  if (!user) return <LoginButton />;
  return (
    <div className="flex items-center gap-2 text-sm">
      <Avatar src={user.avatarUrl} name={user.displayName} size={28} />
      <span className="font-medium text-text-primary">{user.displayName}</span>
      {user.council && (
        <span className="rounded bg-council-soft px-1.5 py-0.5 text-xs font-medium text-council">Council</span>
      )}
      <button
        onClick={() => logout.mutate()}
        className="ml-1 rounded p-1.5 text-text-secondary transition-colors hover:bg-dark-hover hover:text-primary"
        aria-label="Log out"
        title="Log out"
      >
        <LogOut size={16} />
      </button>
    </div>
  );
}

export const isModRole = (role?: string) => role === 'mod' || role === 'admin';

export function SubNav({ active }: { active: 'all' | 'mine' | 'mod' }) {
  const { data } = useMe();
  const user = data?.user;
  const isMod = isModRole(user?.role);
  const item = (to: string, label: string, key: string) => (
    <Link
      to={to}
      aria-current={active === key ? 'page' : undefined}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
        active === key ? 'bg-dark-hover text-primary' : 'text-text-secondary hover:text-primary'
      }`}
    >
      {label}
    </Link>
  );
  return (
    <nav className="flex flex-wrap gap-1" aria-label="Suggestions sections">
      {item('/suggestions', 'All ideas', 'all')}
      {user && item('/suggestions/mine', 'My ideas', 'mine')}
      {isMod && item('/suggestions/mod', 'Moderation', 'mod')}
    </nav>
  );
}

export const AUTH_ERRORS: Record<string, string> = {
  denied: 'Twitch login was cancelled.',
  state: 'Your login took too long. Try logging in again.',
  twitch: "Twitch didn't respond. Try logging in again in a moment.",
  server: 'Something went wrong while logging you in. Try again.',
  banned: "This account can't use suggestions.",
  sub: "You're logged in, but Twitch couldn't confirm your sub. Try again in a moment.",
};

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' });
}
