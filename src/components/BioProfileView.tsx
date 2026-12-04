import {
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  Code2,
  Coffee,
  Copy,
  Flame,
  Gamepad2,
  Headphones,
  Heart,
  MapPin,
  MessageSquare,
  Radio,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BACKGROUND_PRESETS, SOCIAL_PLATFORM_LABELS } from '../data/defaultProfile';
import type {
  BioProfile,
  GuestbookEntry,
  MusicCycleMode,
  ReactionIcon,
  StatusIcon,
} from '../types/bio';
import type { AudioPlaybackState } from '../utils/audioEngine';
import {
  calculatePollPercentages,
  formatCountdown,
  hexToRgba,
  isCopyOnlySocial,
  parseBioPhrases,
  sanitizeLinkUrl,
} from '../utils/profileUtils';
import { CursorTrailCanvas, EffectsCanvas } from './EffectsCanvas';
import { MusicPlayerBar } from './MusicPlayerBar';
import { SiteLinkBadgeIcon, SocialPlatformIcon } from './SocialIcons';

interface BioProfileViewProps {
  profile: BioProfile;
  entered: boolean;
  onEnter: () => void;
  playback: AudioPlaybackState;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSelectTrack: (index: number) => void;
  onCycleModeChange: (mode: MusicCycleMode) => void;
  onTrackLinkClick: (linkId: string) => void;
  onReact: (reactionId: string) => void;
  onVotePoll: (optionId: string) => Promise<void>;
  votedPollOptionId: string | null;
  guestbookEntries: GuestbookEntry[];
  onAddGuestbookEntry: (author: string, message: string) => Promise<string | null>;
  onDeleteGuestbookEntry: (entryId: string) => Promise<void>;
  isOwnerAuthenticated: boolean;
  isEditorOpen: boolean;
}

function StatusGlyph({ icon, className }: { icon: StatusIcon; className?: string }) {
  switch (icon) {
    case 'gamepad':
      return <Gamepad2 className={className} aria-hidden="true" />;
    case 'code':
      return <Code2 className={className} aria-hidden="true" />;
    case 'coffee':
      return <Coffee className={className} aria-hidden="true" />;
    case 'radio':
      return <Radio className={className} aria-hidden="true" />;
    case 'headphones':
    default:
      return <Headphones className={className} aria-hidden="true" />;
  }
}

function ReactionGlyph({ icon, className }: { icon: ReactionIcon; className?: string }) {
  switch (icon) {
    case 'heart':
      return <Heart className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'headphones':
      return <Headphones className={className} aria-hidden="true" />;
    case 'flame':
    default:
      return <Flame className={className} aria-hidden="true" />;
  }
}

export function BioProfileView({
  profile,
  entered,
  onEnter,
  playback,
  onTogglePlay,
  onSeek,
  onVolumeChange,
  onPrevTrack,
  onNextTrack,
  onSelectTrack,
  onCycleModeChange,
  onTrackLinkClick,
  onReact,
  onVotePoll,
  votedPollOptionId,
  guestbookEntries,
  onAddGuestbookEntry,
  onDeleteGuestbookEntry,
  isOwnerAuthenticated,
  isEditorOpen,
}: BioProfileViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [typedText, setTypedText] = useState(profile.bio);
  const [bgFailed, setBgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [spotlight, setSpotlight] = useState({ x: 0, y: 0, active: false });
  const [recentReactionId, setRecentReactionId] = useState<string | null>(null);
  const [pollSubmitting, setPollSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [guestbookOpen, setGuestbookOpen] = useState(false);
  const [gbAuthor, setGbAuthor] = useState('');
  const [gbMessage, setGbMessage] = useState('');
  const [gbSubmitting, setGbSubmitting] = useState(false);
  const [gbError, setGbError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const bioPhrases = useMemo(() => parseBioPhrases(profile.bio), [profile.bio]);

  const activePreset = useMemo(
    () => BACKGROUND_PRESETS.find((p) => p.id === profile.background.presetId),
    [profile.background.presetId],
  );

  const backgroundImageUrl =
    profile.background.mode === 'preset'
      ? activePreset?.imageUrl
      : profile.background.customUrl || activePreset?.imageUrl;

  const backgroundGradient =
    profile.background.mode === 'preset' && activePreset?.gradient
      ? activePreset.gradient
      : 'radial-gradient(circle at 30% 20%, #1c1c21 0%, #09090b 65%, #050507 100%)';

  useEffect(() => {
    setBgFailed(false);
  }, [backgroundImageUrl]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile.avatarUrl]);

  // Live countdown ticker
  useEffect(() => {
    if (!profile.countdown.enabled || !profile.countdown.targetIso) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [profile.countdown.enabled, profile.countdown.targetIso]);

  // Typewriter bio effect (cycles cleanly across | or newline-separated phrases)
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!profile.effects.typewriterBio || reducedMotion || bioPhrases.length === 0) {
      setTypedText(bioPhrases[0] ?? profile.bio);
      return;
    }
    if (!entered) {
      setTypedText('');
      return;
    }

    if (bioPhrases.length === 1) {
      const target = bioPhrases[0];
      setTypedText('');
      let idx = 0;
      const timer = window.setInterval(() => {
        idx += 1;
        setTypedText(target.slice(0, idx));
        if (idx >= target.length) {
          window.clearInterval(timer);
        }
      }, 24);
      return () => window.clearInterval(timer);
    }

    let cancelled = false;
    let timeoutId: number | null = null;
    let phraseIdx = 0;
    let charIdx = 0;
    let direction: 'typing' | 'pausing' | 'deleting' = 'typing';
    setTypedText('');

    const step = () => {
      if (cancelled) return;
      const phrase = bioPhrases[phraseIdx] ?? '';
      if (direction === 'typing') {
        charIdx += 1;
        setTypedText(phrase.slice(0, charIdx));
        if (charIdx >= phrase.length) {
          direction = 'pausing';
          timeoutId = window.setTimeout(step, 1900);
        } else {
          timeoutId = window.setTimeout(step, 26);
        }
      } else if (direction === 'pausing') {
        direction = 'deleting';
        timeoutId = window.setTimeout(step, 18);
      } else {
        charIdx = Math.max(0, charIdx - 1);
        setTypedText(phrase.slice(0, charIdx));
        if (charIdx === 0) {
          phraseIdx = (phraseIdx + 1) % bioPhrases.length;
          direction = 'typing';
          timeoutId = window.setTimeout(step, 260);
        } else {
          timeoutId = window.setTimeout(step, 15);
        }
      }
    };

    timeoutId = window.setTimeout(step, 120);
    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [entered, bioPhrases, profile.bio, profile.effects.typewriterBio]);

  const handleCopyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may be restricted in headless contexts; still show feedback
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();

    if (profile.effects.cardSpotlight) {
      setSpotlight({
        x: Math.round(e.clientX - rect.left),
        y: Math.round(e.clientY - rect.top),
        active: true,
      });
    }

    if (!profile.effects.cardTilt) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-y * 6).toFixed(2)),
      ry: Number((x * 6).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    if (tilt.rx !== 0 || tilt.ry !== 0) {
      setTilt({ rx: 0, ry: 0 });
    }
    if (spotlight.active) {
      setSpotlight((prev) => ({ ...prev, active: false }));
    }
  };

  const handleTriggerReaction = (reactionId: string) => {
    onReact(reactionId);
    setRecentReactionId(reactionId);
    window.setTimeout(() => {
      setRecentReactionId((prev) => (prev === reactionId ? null : prev));
    }, 700);
  };

  const handlePollVote = async (optionId: string) => {
    if (votedPollOptionId || pollSubmitting) return;
    setPollSubmitting(true);
    try {
      await onVotePoll(optionId);
    } finally {
      setPollSubmitting(false);
    }
  };

  const handleGuestbookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const author = gbAuthor.trim();
    const message = gbMessage.trim();
    if (!author || !message) {
      setGbError('Enter both a name and a short note.');
      return;
    }
    setGbError(null);
    setGbSubmitting(true);
    const err = await onAddGuestbookEntry(author, message);
    setGbSubmitting(false);
    if (err) {
      setGbError(err);
      return;
    }
    setGbAuthor('');
    setGbMessage('');
  };

  const visibleBio = profile.effects.typewriterBio ? typedText : profile.bio;
  const showTypewriterCaret =
    profile.effects.typewriterBio &&
    (bioPhrases.length > 1 || typedText.length < (bioPhrases[0] ?? profile.bio).length);

  const showSplash = profile.enterSplash.enabled && !entered && !isEditorOpen;
  const isTransparentCard = profile.effects.cardOpacity <= 0.02;

  const fontClass =
    profile.effects.fontStyle === 'serif'
      ? 'font-serif'
      : profile.effects.fontStyle === 'mono'
        ? 'font-mono'
        : profile.effects.fontStyle === 'sans'
          ? 'font-sans'
          : 'font-display';

  const avatarRadiusClass =
    profile.effects.avatarShape === 'circle'
      ? 'rounded-full'
      : profile.effects.avatarShape === 'square'
        ? 'rounded-none'
        : 'rounded-xl';

  const usesGradientUsername =
    profile.effects.usernameEffect === 'shimmer' ||
    profile.effects.usernameEffect === 'rainbow';

  const usernameEffectClass =
    profile.effects.usernameEffect === 'shimmer'
      ? 'name-shimmer'
      : profile.effects.usernameEffect === 'rainbow'
        ? 'name-rainbow'
        : profile.effects.usernameEffect === 'glitch'
          ? 'name-glitch'
          : '';

  const countdownParts = useMemo(
    () =>
      profile.countdown.enabled
        ? formatCountdown(profile.countdown.targetIso, nowMs)
        : null,
    [profile.countdown.enabled, profile.countdown.targetIso, nowMs],
  );

  const pollStats = useMemo(
    () => calculatePollPercentages(profile.poll.options),
    [profile.poll.options],
  );

  return (
    <div
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden px-4 pt-20 pb-12 sm:px-6 sm:py-20"
      data-testid="bio-stage"
      data-entered={entered ? 'true' : 'false'}
    >
      {/* Background Layer */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        style={{ background: backgroundGradient }}
        aria-hidden="true"
      >
        {backgroundImageUrl && !bgFailed && (
          <img
            src={backgroundImageUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="h-full w-full scale-105 object-cover transition-[filter] duration-300"
            style={{
              filter: `blur(${profile.background.blur}px)`,
            }}
          />
        )}
        <div
          className="absolute inset-0 bg-black transition-opacity duration-300"
          style={{ opacity: profile.background.dim }}
        />
      </div>

      {/* Weather Particles */}
      <EffectsCanvas
        weather={profile.effects.weather}
        accentColor={profile.effects.accentColor}
      />

      {/* Screen Post-Processing Overlays */}
      {profile.effects.overlay === 'crt' && (
        <div
          className="overlay-crt pointer-events-none fixed inset-0 z-20 opacity-50"
          data-testid="screen-overlay-crt"
          aria-hidden="true"
        />
      )}
      {profile.effects.overlay === 'grain' && (
        <div
          className="overlay-grain pointer-events-none fixed inset-0 z-20 opacity-75"
          data-testid="screen-overlay-grain"
          aria-hidden="true"
        />
      )}
      {profile.effects.overlay === 'grid' && (
        <div
          className="overlay-grid pointer-events-none fixed inset-0 z-20 opacity-65"
          data-testid="screen-overlay-grid"
          aria-hidden="true"
        />
      )}
      {profile.effects.overlay === 'vhs' && (
        <div
          className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
          data-testid="screen-overlay-vhs"
          aria-hidden="true"
        >
          <div className="overlay-crt absolute inset-0 opacity-30" />
          <div className="overlay-vhs-bar absolute inset-x-0 h-10" />
        </div>
      )}
      {profile.effects.overlay !== 'none' && (
        <div
          className="pointer-events-none fixed inset-0 z-20"
          style={{
            background:
              'radial-gradient(circle at center, transparent 48%, rgba(0,0,0,0.68) 100%)',
          }}
          aria-hidden="true"
        />
      )}

      {/* Pointer Trail */}
      <CursorTrailCanvas
        enabled={profile.effects.cursorTrail && (entered || isEditorOpen)}
        accentColor={profile.effects.accentColor}
      />

      {/* Click-to-Enter Splash Overlay */}
      {showSplash && (
        <button
          type="button"
          onClick={onEnter}
          data-testid="enter-splash-button"
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-zinc-950/85 px-6 text-center backdrop-blur-xl transition-opacity duration-300 focus-visible:outline-2 focus-visible:outline-white"
        >
          <span
            className={`${fontClass} text-2xl font-semibold tracking-tight sm:text-3xl`}
            style={{ color: profile.effects.titleColor }}
          >
            {profile.enterSplash.promptText || 'click anywhere to enter'}
          </span>
          <span className="mt-2 text-sm text-zinc-400">
            Tap or click to reveal profile and start audio
          </span>
        </button>
      )}

      {/* Main Bio Card (supports 0% completely transparent floating layout & custom tint) */}
      <main
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        data-testid="bio-card"
        data-transparent={isTransparentCard ? 'true' : 'false'}
        className={`relative z-20 w-full max-w-[580px] rounded-2xl p-6 transition-transform duration-200 ease-out sm:p-8 ${
          profile.effects.cardBorder ? 'border border-white/12' : 'border border-transparent'
        } ${isTransparentCard ? '' : 'shadow-2xl'}`}
        style={{
          backgroundColor: isTransparentCard
            ? 'transparent'
            : hexToRgba(profile.effects.cardColor, profile.effects.cardOpacity),
          backdropFilter:
            profile.effects.cardBlur > 0
              ? `blur(${profile.effects.cardBlur}px)`
              : undefined,
          WebkitBackdropFilter:
            profile.effects.cardBlur > 0
              ? `blur(${profile.effects.cardBlur}px)`
              : undefined,
          boxShadow: profile.effects.cardBorderGlow
            ? `0 0 36px ${profile.effects.accentColor}26, inset 0 0 0 1px ${profile.effects.accentColor}40`
            : undefined,
          transform: profile.effects.cardTilt
            ? `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : undefined,
        }}
      >
        {profile.effects.cardSpotlight && (
          <div
            data-testid="card-spotlight-glare"
            className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
            style={{
              opacity: spotlight.active ? 1 : 0,
              background: `radial-gradient(360px circle at ${spotlight.x}px ${spotlight.y}px, ${hexToRgba(
                profile.effects.accentColor,
                0.15,
              )}, rgba(255, 255, 255, 0.06) 34%, transparent 72%)`,
            }}
            aria-hidden="true"
          />
        )}

        {/* Profile Header */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div
            className={`relative h-20 w-20 shrink-0 overflow-hidden border border-white/15 bg-zinc-900 sm:h-24 sm:w-24 ${avatarRadiusClass}`}
          >
            {profile.avatarUrl && !avatarFailed ? (
              <img
                src={profile.avatarUrl}
                alt={`${profile.displayName} avatar`}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className={`flex h-full w-full items-center justify-center bg-zinc-900 ${fontClass} text-2xl font-semibold`}
                style={{ color: profile.effects.titleColor }}
              >
                {(profile.displayName || 'M').slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1
                data-testid="bio-display-name"
                className={`${fontClass} text-3xl font-bold tracking-tight sm:text-4xl ${usernameEffectClass}`}
                style={{
                  color: usesGradientUsername ? undefined : profile.effects.titleColor,
                  textShadow:
                    profile.effects.usernameEffect === 'glow' ||
                    (profile.effects.usernameGlow &&
                      profile.effects.usernameEffect === 'none')
                      ? `0 0 24px ${profile.effects.accentColor}70`
                      : undefined,
                }}
              >
                {profile.displayName}
              </h1>
              {profile.handle && (
                <span
                  className="font-mono text-sm drop-shadow"
                  style={{ color: profile.effects.mutedColor }}
                >
                  {profile.handle}
                </span>
              )}
            </div>

            <div
              className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs drop-shadow"
              style={{ color: profile.effects.mutedColor }}
            >
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{profile.location}</span>
                </span>
              )}
              {profile.location && <span aria-hidden="true">·</span>}
              <span className="tabular-nums">
                {profile.viewsCount.toLocaleString()} views
              </span>
            </div>

            {profile.statusWidget.enabled && profile.statusWidget.text.trim() && (
              <div
                data-testid="status-widget"
                className="mt-2.5 flex items-center gap-2 text-xs font-medium"
                style={{ color: profile.effects.bioColor }}
              >
                <span style={{ color: profile.effects.accentColor }}>
                  <StatusGlyph icon={profile.statusWidget.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">{profile.statusWidget.text}</span>
              </div>
            )}
          </div>
        </div>

        {/* Bio Statement */}
        {profile.bio && (
          <p
            aria-label={bioPhrases.join(' · ')}
            data-testid="bio-description"
            className="mt-5 min-h-[1.75rem] text-[15px] leading-relaxed drop-shadow sm:text-base"
            style={{ color: profile.effects.bioColor }}
          >
            {visibleBio}
            {showTypewriterCaret && (
              <span
                className="ml-0.5 inline-block h-4 w-[2px] translate-y-[2px] animate-pulse"
                style={{ backgroundColor: profile.effects.bioColor }}
                aria-hidden="true"
              />
            )}
          </p>
        )}

        {/* Live Countdown Widget */}
        {countdownParts && (
          <section
            aria-label="Event countdown"
            data-testid="countdown-widget"
            className={`mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/12 px-4 py-3 ${
              isTransparentCard ? 'bg-black/25 backdrop-blur-sm' : 'bg-white/[0.04]'
            }`}
          >
            <span
              className="text-xs font-medium uppercase tracking-wider"
              style={{ color: profile.effects.mutedColor }}
            >
              {profile.countdown.label || 'Countdown'}
            </span>
            {countdownParts.expired ? (
              <span
                className="font-mono text-sm font-semibold"
                style={{ color: profile.effects.accentColor }}
              >
                Live now
              </span>
            ) : (
              <span
                className="font-mono text-sm font-semibold tabular-nums"
                style={{ color: profile.effects.titleColor }}
              >
                {String(countdownParts.days).padStart(2, '0')}d :{' '}
                {String(countdownParts.hours).padStart(2, '0')}h :{' '}
                {String(countdownParts.minutes).padStart(2, '0')}m :{' '}
                {String(countdownParts.seconds).padStart(2, '0')}s
              </span>
            )}
          </section>
        )}

        {/* Social Icon Row */}
        {profile.socials.length > 0 && (
          <nav
            aria-label="Social media links"
            data-testid="social-links-row"
            className="mt-6 flex flex-wrap items-center gap-2.5"
          >
            {profile.socials.map((social) => {
              const label =
                social.label?.trim() || SOCIAL_PLATFORM_LABELS[social.platform];
              const copyOnly = isCopyOnlySocial(social.platform, social.value);
              const safeHref = copyOnly
                ? null
                : sanitizeLinkUrl(social.value, social.platform);

              if (copyOnly) {
                const isCopied = copiedId === social.id;
                return (
                  <button
                    key={social.id}
                    type="button"
                    onClick={() => void handleCopyText(social.id, social.value)}
                    aria-label={`Copy ${label} handle ${social.value}`}
                    title={isCopied ? `Copied ${social.value}` : `Copy ${label}: ${social.value}`}
                    className="group relative flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-black/25 px-3 text-zinc-200 backdrop-blur-sm transition-colors duration-150 hover:border-white/25 hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {isCopied ? (
                      <>
                        <Check
                          className="h-4 w-4"
                          style={{ color: profile.effects.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium whitespace-nowrap">
                          Copied {social.value}
                        </span>
                      </>
                    ) : (
                      <>
                        <SocialPlatformIcon platform={social.platform} className="h-5 w-5" />
                        <Copy className="h-3.5 w-3.5 opacity-60 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                      </>
                    )}
                  </button>
                );
              }

              return (
                <a
                  key={social.id}
                  href={safeHref ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Visit ${label}`}
                  title={label}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-black/25 text-zinc-200 backdrop-blur-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <SocialPlatformIcon platform={social.platform} className="h-5 w-5" />
                </a>
              );
            })}
          </nav>
        )}

        {/* 1-Click Copy Tags (CashApp, Wallets, Friend Codes) */}
        {profile.copyTags.length > 0 && (
          <div
            data-testid="copy-tags-row"
            className="mt-4 flex flex-wrap items-center gap-2"
          >
            {profile.copyTags.map((tag) => {
              const isCopied = copiedId === tag.id;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => void handleCopyText(tag.id, tag.value)}
                  title={`Copy ${tag.label}: ${tag.value}`}
                  className={`inline-flex h-9 items-center gap-2 rounded-lg border border-white/12 px-3 text-xs transition-colors hover:border-white/30 hover:bg-white/10 whitespace-nowrap shrink-0 ${
                    isTransparentCard ? 'bg-black/25 backdrop-blur-sm' : 'bg-white/[0.04]'
                  }`}
                  style={{ color: profile.effects.bioColor }}
                >
                  {isCopied ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5"
                        style={{ color: profile.effects.accentColor }}
                        aria-hidden="true"
                      />
                      <span>Copied {tag.label}</span>
                    </>
                  ) : (
                    <>
                      <span style={{ color: profile.effects.mutedColor }}>{tag.label}:</span>
                      <span className="font-mono">{tag.value}</span>
                      <Copy className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Music Player */}
        {profile.music.enabled && (
          <div className="mt-6">
            <MusicPlayerBar
              music={profile.music}
              playback={playback}
              accentColor={profile.effects.accentColor}
              titleColor={profile.effects.titleColor}
              mutedColor={profile.effects.mutedColor}
              showVisualizer={profile.effects.audioVisualizer}
              transparentCard={isTransparentCard}
              onTogglePlay={onTogglePlay}
              onSeek={onSeek}
              onVolumeChange={onVolumeChange}
              onPrevTrack={onPrevTrack}
              onNextTrack={onNextTrack}
              onSelectTrack={onSelectTrack}
              onCycleModeChange={onCycleModeChange}
            />
          </div>
        )}

        {/* Site Links Stack */}
        {profile.siteLinks.length > 0 && (
          <nav
            aria-label="Featured site links"
            data-testid="site-links-list"
            className="mt-6 flex flex-col gap-2.5"
          >
            {profile.siteLinks.map((link) => {
              const safeUrl = sanitizeLinkUrl(link.url) ?? '#';
              return (
                <a
                  key={link.id}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onTrackLinkClick(link.id)}
                  className={`group flex min-h-[56px] items-center gap-3.5 rounded-xl border border-white/12 px-4 py-3 transition-all duration-150 hover:border-white/28 hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    isTransparentCard ? 'bg-black/25 backdrop-blur-sm' : 'bg-white/[0.04]'
                  }`}
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-zinc-200 transition-colors group-hover:border-white/25"
                    style={{ color: profile.effects.accentColor }}
                  >
                    <SiteLinkBadgeIcon icon={link.icon} className="h-4 w-4" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div
                      className="truncate text-sm font-medium"
                      style={{ color: profile.effects.titleColor }}
                    >
                      {link.title}
                    </div>
                    {link.subtitle && (
                      <div
                        className="truncate text-xs"
                        style={{ color: profile.effects.mutedColor }}
                      >
                        {link.subtitle}
                      </div>
                    )}
                  </div>

                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    style={{ color: profile.effects.mutedColor }}
                    aria-hidden="true"
                  />
                </a>
              );
            })}
          </nav>
        )}

        {/* Visitor Vibe Reactions */}
        {profile.reactionsEnabled && profile.reactions.length > 0 && (
          <section
            aria-label="Visitor vibe reactions"
            data-testid="reactions-row"
            className="mt-6 flex flex-wrap items-center gap-2"
          >
            {profile.reactions.map((reaction) => {
              const justClicked = recentReactionId === reaction.id;
              return (
                <button
                  key={reaction.id}
                  type="button"
                  onClick={() => handleTriggerReaction(reaction.id)}
                  data-testid="reaction-button"
                  className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
                    isTransparentCard
                      ? 'bg-black/25 backdrop-blur-sm'
                      : 'bg-white/[0.04]'
                  } ${
                    justClicked
                      ? 'scale-[1.03] border-white/40 bg-white/12'
                      : 'border-white/12 hover:border-white/25 hover:bg-white/[0.08]'
                  }`}
                  style={{
                    color: profile.effects.titleColor,
                    borderColor: justClicked ? profile.effects.accentColor : undefined,
                  }}
                >
                  <span style={{ color: profile.effects.accentColor }}>
                    <ReactionGlyph icon={reaction.icon} className="h-3.5 w-3.5" />
                  </span>
                  <span>{reaction.label}</span>
                  <span
                    className="font-mono text-[11px] tabular-nums"
                    style={{ color: profile.effects.mutedColor }}
                  >
                    {reaction.count.toLocaleString()}
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {/* Live Visitor Poll */}
        {profile.poll.enabled &&
          profile.poll.question.trim() &&
          profile.poll.options.length >= 2 && (
            <section
              aria-label="Visitor poll"
              data-testid="visitor-poll"
              className={`mt-6 rounded-xl border border-white/12 p-4 ${
                isTransparentCard ? 'bg-black/25 backdrop-blur-sm' : 'bg-white/[0.03]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BarChart3
                    className="h-4 w-4 shrink-0"
                    style={{ color: profile.effects.accentColor }}
                    aria-hidden="true"
                  />
                  <h2
                    className="text-sm font-medium leading-snug"
                    style={{ color: profile.effects.titleColor }}
                  >
                    {profile.poll.question}
                  </h2>
                </div>
                <span
                  className="shrink-0 font-mono text-[11px] tabular-nums"
                  style={{ color: profile.effects.mutedColor }}
                >
                  {pollStats.total} {pollStats.total === 1 ? 'vote' : 'votes'}
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {profile.poll.options.map((opt) => {
                  const pct = pollStats.percentages[opt.id] ?? 0;
                  const isChosen = votedPollOptionId === opt.id;
                  const showResults = Boolean(votedPollOptionId);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(votedPollOptionId) || pollSubmitting}
                      onClick={() => void handlePollVote(opt.id)}
                      data-testid="poll-option"
                      className={`relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                        isChosen
                          ? 'border-white/35 bg-white/[0.08]'
                          : 'border-white/10 bg-black/25 hover:border-white/25 hover:bg-white/[0.06]'
                      } disabled:cursor-default`}
                    >
                      {showResults && (
                        <div
                          className="pointer-events-none absolute inset-y-0 left-0 transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: hexToRgba(
                              profile.effects.accentColor,
                              isChosen ? 0.28 : 0.14,
                            ),
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className="relative z-10 flex items-center gap-2 font-medium"
                        style={{ color: profile.effects.titleColor }}
                      >
                        {isChosen && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: profile.effects.accentColor }}
                            aria-hidden="true"
                          />
                        )}
                        <span>{opt.text}</span>
                      </span>
                      {showResults && (
                        <span
                          className="relative z-10 shrink-0 font-mono text-[11px] tabular-nums"
                          style={{ color: profile.effects.mutedColor }}
                        >
                          {pct}%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

        {/* Visitor Guestbook / Notes */}
        {profile.guestbookEnabled && (
          <section
            aria-label="Visitor guestbook"
            data-testid="guestbook-section"
            className={`mt-6 rounded-xl border border-white/12 ${
              isTransparentCard ? 'bg-black/25 backdrop-blur-sm' : 'bg-white/[0.03]'
            }`}
          >
            <button
              type="button"
              onClick={() => setGuestbookOpen((open) => !open)}
              aria-expanded={guestbookOpen}
              data-testid="guestbook-toggle"
              className="flex h-11 w-full items-center justify-between px-4 text-xs font-medium transition-colors hover:bg-white/[0.04]"
              style={{ color: profile.effects.titleColor }}
            >
              <span className="inline-flex items-center gap-2">
                <MessageSquare
                  className="h-3.5 w-3.5"
                  style={{ color: profile.effects.accentColor }}
                  aria-hidden="true"
                />
                <span>Guestbook</span>
                <span className="font-mono" style={{ color: profile.effects.mutedColor }}>
                  ({guestbookEntries.length})
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-150 ${
                  guestbookOpen ? 'rotate-180' : ''
                }`}
                style={{ color: profile.effects.mutedColor }}
                aria-hidden="true"
              />
            </button>

            {guestbookOpen && (
              <div className="border-t border-white/10 px-4 py-3.5 space-y-3">
                <form onSubmit={handleGuestbookSubmit} className="space-y-2">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      maxLength={32}
                      aria-label="Your name"
                      placeholder="Your name"
                      value={gbAuthor}
                      onChange={(e) => setGbAuthor(e.target.value)}
                      className="h-9 rounded-lg border border-white/12 bg-black/40 px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/35 focus:outline-none sm:w-36"
                    />
                    <div className="flex w-full shrink-0 gap-2 sm:w-auto sm:flex-1">
                      <input
                        type="text"
                        maxLength={140}
                        aria-label="Leave a note"
                        placeholder="Leave a short note..."
                        value={gbMessage}
                        onChange={(e) => setGbMessage(e.target.value)}
                        className="h-9 flex-1 rounded-lg border border-white/12 bg-black/40 px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/35 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={gbSubmitting}
                        aria-label="Post guestbook note"
                        data-testid="guestbook-submit"
                        className="inline-flex h-9 items-center gap-1 rounded-lg bg-zinc-100 px-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Send className="h-3 w-3" aria-hidden="true" />
                        <span>Post</span>
                      </button>
                    </div>
                  </div>
                  {gbError && (
                    <p className="text-xs text-amber-300" role="alert">
                      {gbError}
                    </p>
                  )}
                </form>

                {guestbookEntries.length === 0 ? (
                  <p
                    className="py-2 text-center text-xs"
                    style={{ color: profile.effects.mutedColor }}
                  >
                    No notes yet. Be the first to sign.
                  </p>
                ) : (
                  <ul className="bio-scroll max-h-48 space-y-2 overflow-y-auto pr-1">
                    {guestbookEntries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-white/8 bg-black/30 px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <span
                              className="text-xs font-medium"
                              style={{ color: profile.effects.titleColor }}
                            >
                              {entry.author}
                            </span>
                            <span
                              className="font-mono text-[10px]"
                              style={{ color: profile.effects.mutedColor }}
                            >
                              {new Date(entry.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p
                            className="mt-0.5 break-words text-xs"
                            style={{ color: profile.effects.bioColor }}
                          >
                            {entry.message}
                          </p>
                        </div>
                        {isOwnerAuthenticated && (
                          <button
                            type="button"
                            onClick={() => void onDeleteGuestbookEntry(entry.id)}
                            aria-label={`Delete note from ${entry.author}`}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        )}

        {isEditorOpen &&
          profile.siteLinks.length === 0 &&
          profile.socials.length === 0 && (
            <p className="mt-6 rounded-xl border border-dashed border-white/15 px-4 py-3 text-center text-xs text-zinc-400">
              Open the Links tab in the editor to add your social buttons and website links.
            </p>
          )}
      </main>
    </div>
  );
}
