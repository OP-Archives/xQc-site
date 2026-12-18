import type { Audio, AudioProvider } from './types';

// Mirrors the server's allowlist (internal/api/audio.go). The server is the
// authority; this copy gives instant feedback in the form and re-checks stored
// ids before an iframe is ever built from them.

export const AUDIO_HELP = 'Voice clips must be a YouTube, SoundCloud or Vocaroo link.';

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const SC_SEG = /^[A-Za-z0-9_-]{1,100}$/;
const SC_SECRET = /^s-[A-Za-z0-9]{1,40}$/;
const VOCAROO_ID = /^[A-Za-z0-9]{6,20}$/;
const YT_TIME = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/;

const SC_RESERVED = new Set([
  'discover',
  'search',
  'you',
  'stream',
  'upload',
  'charts',
  'pages',
  'settings',
  'messages',
  'notifications',
  'people',
  'tags',
  'terms-of-use',
  'mobile',
  'jobs',
  'imprint',
]);
const SC_RESERVED_SECOND = new Set([
  'sets',
  'tracks',
  'likes',
  'reposts',
  'albums',
  'popular-tracks',
  'followers',
  'following',
  'comments',
  'spotlight',
  'toptracks',
]);

export const PROVIDER_NAMES: Record<AudioProvider, string> = {
  youtube: 'YouTube',
  soundcloud: 'SoundCloud',
  vocaroo: 'Vocaroo',
};

function ytStart(t: string | null): number {
  if (!t || t.length > 12) return 0;
  const m = YT_TIME.exec(t);
  if (!m) return 0;
  const total = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return total > 86400 ? 0 : total;
}

export type ParsedAudio = { audio: Audio | null; error: string };

export function parseAudioUrl(input: string): ParsedAudio {
  let raw = input.trim();
  if (!raw) return { audio: null, error: '' };
  if (raw.length > 300 || /[\s\\]/.test(raw)) return { audio: null, error: AUDIO_HELP };
  if (!raw.includes('://')) raw = `https://${raw}`;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { audio: null, error: AUDIO_HELP };
  }
  if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password || u.port) {
    return { audio: null, error: AUDIO_HELP };
  }
  const host = u.hostname
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/^m\./, '');
  const segs = u.pathname.split('/').filter(Boolean);

  if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtu.be') {
    let id = '';
    if (host === 'youtu.be' && segs.length === 1) id = segs[0];
    else if (host !== 'youtu.be' && u.pathname === '/watch') id = u.searchParams.get('v') ?? '';
    else if (host !== 'youtu.be' && segs.length === 2 && ['shorts', 'live', 'embed'].includes(segs[0])) id = segs[1];
    if (!YT_ID.test(id)) return { audio: null, error: "That YouTube link doesn't point to a single video." };
    const start = ytStart(u.searchParams.get('t') ?? u.searchParams.get('start'));
    return { audio: { provider: 'youtube', ref: id, ...(start ? { start } : {}) }, error: '' };
  }
  if (host === 'soundcloud.com') {
    const ok =
      (segs.length === 2 || (segs.length === 3 && SC_SECRET.test(segs[2]))) &&
      SC_SEG.test(segs[0]) &&
      SC_SEG.test(segs[1]) &&
      !SC_RESERVED.has(segs[0].toLowerCase()) &&
      !SC_RESERVED_SECOND.has(segs[1].toLowerCase());
    if (!ok) return { audio: null, error: "That SoundCloud link doesn't point to a single track." };
    return { audio: { provider: 'soundcloud', ref: segs.join('/') }, error: '' };
  }
  if (host === 'on.soundcloud.com' || host === 'soundcloud.app.goo.gl') {
    return { audio: null, error: 'Use the full soundcloud.com/… track link, not a short link.' };
  }
  if (host === 'vocaroo.com' || host === 'voca.ro') {
    const s = segs.length === 2 && segs[0] === 'embed' ? segs.slice(1) : segs;
    if (s.length !== 1 || !VOCAROO_ID.test(s[0])) {
      return { audio: null, error: "That Vocaroo link doesn't point to a recording." };
    }
    return { audio: { provider: 'vocaroo', ref: s[0] }, error: '' };
  }
  return { audio: null, error: AUDIO_HELP };
}

function validRef(a: Audio): boolean {
  switch (a.provider) {
    case 'youtube':
      return YT_ID.test(a.ref);
    case 'vocaroo':
      return VOCAROO_ID.test(a.ref);
    case 'soundcloud': {
      const s = a.ref.split('/');
      return (s.length === 2 || (s.length === 3 && SC_SECRET.test(s[2]))) && SC_SEG.test(s[0]) && SC_SEG.test(s[1]);
    }
    default:
      return false;
  }
}

export interface EmbedInfo {
  src: string;
  height: number;
  video: boolean;
  openUrl: string;
}

/** Builds the iframe URL from a fixed template. Returns null for anything unexpected. */
export function embedFor(a: Audio): EmbedInfo | null {
  if (!validRef(a)) return null;
  const start = Number.isInteger(a.start) && a.start! > 0 && a.start! <= 86400 ? a.start! : 0;
  switch (a.provider) {
    case 'youtube':
      return {
        src: `https://www.youtube-nocookie.com/embed/${a.ref}?autoplay=1&rel=0${start ? `&start=${start}` : ''}`,
        height: 0,
        video: true,
        openUrl: `https://www.youtube.com/watch?v=${a.ref}${start ? `&t=${start}` : ''}`,
      };
    case 'soundcloud': {
      const track = `https://soundcloud.com/${a.ref}`;
      return {
        src:
          `https://w.soundcloud.com/player/?url=${encodeURIComponent(track)}` +
          '&color=%23e0a53a&auto_play=true&hide_related=true&show_comments=false&show_reposts=false&show_teaser=false&visual=false',
        height: 166,
        video: false,
        openUrl: track,
      };
    }
    case 'vocaroo':
      return {
        src: `https://vocaroo.com/embed/${a.ref}?autoplay=1`,
        height: 60,
        video: false,
        openUrl: `https://vocaroo.com/${a.ref}`,
      };
  }
}
