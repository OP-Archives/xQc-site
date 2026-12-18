import { ExternalLink, Play } from 'lucide-react';
import { useState } from 'react';
import { embedFor, PROVIDER_NAMES } from './audio';
import type { Audio } from './types';

/**
 * Click-to-load player. Nothing from the provider loads until someone presses
 * play: no third-party requests for people scrolling past, and a page of 20
 * ideas doesn't spin up 20 iframes.
 */
export default function AudioClip({ audio }: { audio: Audio }) {
  const [open, setOpen] = useState(false);
  const embed = embedFor(audio);
  if (!embed) return null;
  const name = PROVIDER_NAMES[audio.provider];

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full border border-border bg-dark px-3 py-1 text-xs font-medium text-text-primary transition-colors hover:border-text-secondary"
      >
        <Play size={12} fill="currentColor" />
        Voice clip
        <span className="text-text-secondary">{name}</span>
      </button>
    );
  }
  return (
    <div className="mt-3 w-full max-w-md">
      <div
        className={
          embed.video ? 'aspect-video w-full overflow-hidden rounded-lg bg-black' : 'w-full overflow-hidden rounded-lg'
        }
      >
        <iframe
          title={`Voice clip on ${name}`}
          src={embed.src}
          width="100%"
          height={embed.video ? '100%' : embed.height}
          className={embed.video ? 'h-full w-full' : 'block w-full'}
          loading="lazy"
          // No top-navigation, no popups, no forms: the embed can only play itself.
          sandbox="allow-scripts allow-same-origin allow-presentation"
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          style={{ border: 0 }}
        />
      </div>
      <a
        href={embed.openUrl}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        className="mt-1 inline-flex items-center gap-1 text-xs text-text-secondary hover:text-primary"
      >
        Open on {name}
        <ExternalLink size={12} />
      </a>
    </div>
  );
}
