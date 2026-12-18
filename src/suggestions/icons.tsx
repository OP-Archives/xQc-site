interface GlyphProps {
  size?: number;
  className?: string;
}

export function TwitchGlyph({ size = 16, className = '' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
    </svg>
  );
}

/** The council seal: a small laurel-ringed star. */
export function SealGlyph({ size = 14, className = '' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <circle cx="12" cy="12" r="10.5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 1.6" />
      <path d="M12 6.2l1.7 3.6 3.9.5-2.9 2.7.7 3.9L12 15l-3.4 1.9.7-3.9-2.9-2.7 3.9-.5z" fill="currentColor" />
    </svg>
  );
}
