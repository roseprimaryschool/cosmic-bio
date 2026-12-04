import { DEFAULT_PROFILE, DEFAULT_REACTIONS } from '../data/defaultProfile';
import type {
  BioProfile,
  MusicCycleMode,
  PollOption,
  ReactionIcon,
  SocialPlatform,
} from '../types/bio';

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

export function formatCountdown(
  targetIso: string,
  nowMs: number = Date.now(),
): CountdownParts | null {
  if (!targetIso) return null;
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) return null;
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, expired: false };
}

export function parseBioPhrases(rawBio: string): string[] {
  const parts = rawBio
    .split(/\s*\|\s*|\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : rawBio ? [rawBio] : [];
}

export function getNextPlaylistIndex(
  length: number,
  currentIndex: number,
  delta: number,
  cycleMode: MusicCycleMode,
  randomVal: number = Math.random(),
): number {
  if (length <= 0) return 0;
  if (length === 1) return 0;
  const safeIndex = ((currentIndex % length) + length) % length;
  if (cycleMode === 'shuffle' && delta > 0) {
    const offset = 1 + Math.floor(clamp(randomVal, 0, 0.999999) * (length - 1));
    return (safeIndex + offset) % length;
  }
  return (safeIndex + delta + length) % length;
}

export function calculatePollPercentages(options: PollOption[]): {
  total: number;
  percentages: Record<string, number>;
} {
  const total = options.reduce((sum, opt) => sum + Math.max(0, opt.votes || 0), 0);
  const percentages: Record<string, number> = {};
  for (const opt of options) {
    percentages[opt.id] =
      total > 0 ? Math.round((Math.max(0, opt.votes || 0) / total) * 100) : 0;
  }
  return { total, percentages };
}

export function isCopyOnlySocial(platform: SocialPlatform, rawValue: string): boolean {
  const trimmed = rawValue.trim();
  if (platform !== 'discord') return false;
  return !/^https?:\/\//i.test(trimmed) && !/^discord\.gg\//i.test(trimmed);
}

export function sanitizeLinkUrl(
  rawUrl: string,
  platform?: SocialPlatform,
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (/^(javascript|vbscript|data):/i.test(trimmed)) {
    return null;
  }

  if (platform === 'email') {
    if (trimmed.toLowerCase().startsWith('mailto:')) {
      return trimmed;
    }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return `mailto:${trimmed}`;
    }
    return null;
  }

  if (platform === 'discord' && isCopyOnlySocial('discord', trimmed)) {
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.href;
    } catch {
      return null;
    }
  }

  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    try {
      const parsed = new URL(`https://${trimmed}`);
      return parsed.href;
    } catch {
      return null;
    }
  }

  return null;
}

export function sanitizeMediaUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/uploads/')) {
    return trimmed;
  }
  if (/^data:(image|audio)\//i.test(trimmed)) return trimmed;
  if (/^blob:/i.test(trimmed)) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).href;
    } catch {
      return '';
    }
  }
  return '';
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = sanitizeHexColor(hex, '#0c0c0f');
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

export function reorderItems<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function sanitizeHexColor(raw: string, fallback = '#e4e4e7'): string {
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return fallback;
}

function isValidReactionIcon(val: unknown): val is ReactionIcon {
  return val === 'flame' || val === 'heart' || val === 'sparkles' || val === 'headphones';
}

export function mergeProfile(
  incoming: Partial<BioProfile> | null | undefined,
  base: BioProfile = DEFAULT_PROFILE,
): BioProfile {
  if (!incoming || typeof incoming !== 'object') {
    return base;
  }

  const displayName =
    typeof incoming.displayName === 'string' && incoming.displayName.trim()
      ? incoming.displayName.trim().slice(0, 48)
      : base.displayName;

  const handle =
    typeof incoming.handle === 'string'
      ? incoming.handle.trim().slice(0, 48)
      : base.handle;

  const bio =
    typeof incoming.bio === 'string'
      ? incoming.bio.slice(0, 280)
      : base.bio;

  const location =
    typeof incoming.location === 'string'
      ? incoming.location.trim().slice(0, 48)
      : base.location;

  const avatarUrl =
    typeof incoming.avatarUrl === 'string'
      ? sanitizeMediaUrl(incoming.avatarUrl) || base.avatarUrl
      : base.avatarUrl;

  const viewsCount =
    typeof incoming.viewsCount === 'number' && Number.isFinite(incoming.viewsCount)
      ? Math.max(0, Math.floor(incoming.viewsCount))
      : base.viewsCount;

  const enterSplash = {
    enabled:
      typeof incoming.enterSplash?.enabled === 'boolean'
        ? incoming.enterSplash.enabled
        : base.enterSplash.enabled,
    promptText:
      typeof incoming.enterSplash?.promptText === 'string' &&
      incoming.enterSplash.promptText.trim()
        ? incoming.enterSplash.promptText.trim().slice(0, 64)
        : base.enterSplash.promptText,
  };

  const playlist = Array.isArray(incoming.music?.playlist)
    ? incoming.music.playlist
        .filter(
          (t) =>
            t &&
            typeof t.id === 'string' &&
            typeof t.title === 'string' &&
            typeof t.url === 'string',
        )
        .map((t) => ({
          id: t.id.slice(0, 48),
          title: t.title.trim().slice(0, 64) || 'Untitled Track',
          artist: typeof t.artist === 'string' ? t.artist.trim().slice(0, 64) : '',
          url: sanitizeMediaUrl(t.url),
        }))
        .filter((t) => Boolean(t.url))
    : base.music.playlist;

  const activeTrackIndex =
    typeof incoming.music?.activeTrackIndex === 'number' && playlist.length > 0
      ? clamp(Math.floor(incoming.music.activeTrackIndex), 0, playlist.length - 1)
      : 0;

  const cycleMode =
    incoming.music?.cycleMode === 'cycle' ||
    incoming.music?.cycleMode === 'shuffle' ||
    incoming.music?.cycleMode === 'loop-one'
      ? incoming.music.cycleMode
      : base.music.cycleMode;

  const music = {
    enabled:
      typeof incoming.music?.enabled === 'boolean'
        ? incoming.music.enabled
        : base.music.enabled,
    mode:
      incoming.music?.mode === 'builtin' ||
      incoming.music?.mode === 'url' ||
      incoming.music?.mode === 'upload'
        ? incoming.music.mode
        : base.music.mode,
    builtinTrackId: incoming.music?.builtinTrackId ?? base.music.builtinTrackId,
    customUrl:
      typeof incoming.music?.customUrl === 'string'
        ? sanitizeMediaUrl(incoming.music.customUrl)
        : base.music.customUrl,
    title:
      typeof incoming.music?.title === 'string'
        ? incoming.music.title.trim().slice(0, 64)
        : base.music.title,
    artist:
      typeof incoming.music?.artist === 'string'
        ? incoming.music.artist.trim().slice(0, 64)
        : base.music.artist,
    playlist,
    activeTrackIndex,
    cycleMode,
    autoplayOnEnter:
      typeof incoming.music?.autoplayOnEnter === 'boolean'
        ? incoming.music.autoplayOnEnter
        : base.music.autoplayOnEnter,
    volume:
      typeof incoming.music?.volume === 'number'
        ? clamp(incoming.music.volume, 0, 1)
        : base.music.volume,
  };

  const background = {
    mode:
      incoming.background?.mode === 'preset' ||
      incoming.background?.mode === 'url' ||
      incoming.background?.mode === 'upload'
        ? incoming.background.mode
        : base.background.mode,
    presetId: incoming.background?.presetId ?? base.background.presetId,
    customUrl:
      typeof incoming.background?.customUrl === 'string'
        ? sanitizeMediaUrl(incoming.background.customUrl)
        : base.background.customUrl,
    blur:
      typeof incoming.background?.blur === 'number'
        ? clamp(incoming.background.blur, 0, 24)
        : base.background.blur,
    dim:
      typeof incoming.background?.dim === 'number'
        ? clamp(incoming.background.dim, 0, 0.85)
        : base.background.dim,
  };

  const effects = {
    weather: incoming.effects?.weather ?? base.effects.weather,
    overlay: incoming.effects?.overlay ?? base.effects.overlay,
    usernameEffect: incoming.effects?.usernameEffect ?? base.effects.usernameEffect,
    fontStyle: incoming.effects?.fontStyle ?? base.effects.fontStyle,
    avatarShape: incoming.effects?.avatarShape ?? base.effects.avatarShape,
    titleColor:
      typeof incoming.effects?.titleColor === 'string'
        ? sanitizeHexColor(incoming.effects.titleColor, base.effects.titleColor)
        : base.effects.titleColor,
    bioColor:
      typeof incoming.effects?.bioColor === 'string'
        ? sanitizeHexColor(incoming.effects.bioColor, base.effects.bioColor)
        : base.effects.bioColor,
    mutedColor:
      typeof incoming.effects?.mutedColor === 'string'
        ? sanitizeHexColor(incoming.effects.mutedColor, base.effects.mutedColor)
        : base.effects.mutedColor,
    cardColor:
      typeof incoming.effects?.cardColor === 'string'
        ? sanitizeHexColor(incoming.effects.cardColor, base.effects.cardColor)
        : base.effects.cardColor,
    cardTilt:
      typeof incoming.effects?.cardTilt === 'boolean'
        ? incoming.effects.cardTilt
        : base.effects.cardTilt,
    cardSpotlight:
      typeof incoming.effects?.cardSpotlight === 'boolean'
        ? incoming.effects.cardSpotlight
        : base.effects.cardSpotlight,
    cursorTrail:
      typeof incoming.effects?.cursorTrail === 'boolean'
        ? incoming.effects.cursorTrail
        : base.effects.cursorTrail,
    typewriterBio:
      typeof incoming.effects?.typewriterBio === 'boolean'
        ? incoming.effects.typewriterBio
        : base.effects.typewriterBio,
    usernameGlow:
      typeof incoming.effects?.usernameGlow === 'boolean'
        ? incoming.effects.usernameGlow
        : base.effects.usernameGlow,
    cardBorder:
      typeof incoming.effects?.cardBorder === 'boolean'
        ? incoming.effects.cardBorder
        : base.effects.cardBorder,
    cardBorderGlow:
      typeof incoming.effects?.cardBorderGlow === 'boolean'
        ? incoming.effects.cardBorderGlow
        : base.effects.cardBorderGlow,
    audioVisualizer:
      typeof incoming.effects?.audioVisualizer === 'boolean'
        ? incoming.effects.audioVisualizer
        : base.effects.audioVisualizer,
    cardOpacity:
      typeof incoming.effects?.cardOpacity === 'number'
        ? clamp(incoming.effects.cardOpacity, 0, 0.95)
        : base.effects.cardOpacity,
    cardBlur:
      typeof incoming.effects?.cardBlur === 'number'
        ? clamp(incoming.effects.cardBlur, 0, 32)
        : base.effects.cardBlur,
    accentColor:
      typeof incoming.effects?.accentColor === 'string'
        ? sanitizeHexColor(incoming.effects.accentColor, base.effects.accentColor)
        : base.effects.accentColor,
  };

  const statusWidget = {
    enabled:
      typeof incoming.statusWidget?.enabled === 'boolean'
        ? incoming.statusWidget.enabled
        : base.statusWidget.enabled,
    text:
      typeof incoming.statusWidget?.text === 'string'
        ? incoming.statusWidget.text.trim().slice(0, 64)
        : base.statusWidget.text,
    icon: incoming.statusWidget?.icon ?? base.statusWidget.icon,
  };

  const countdown = {
    enabled:
      typeof incoming.countdown?.enabled === 'boolean'
        ? incoming.countdown.enabled
        : base.countdown.enabled,
    label:
      typeof incoming.countdown?.label === 'string'
        ? incoming.countdown.label.trim().slice(0, 48)
        : base.countdown.label,
    targetIso:
      typeof incoming.countdown?.targetIso === 'string'
        ? incoming.countdown.targetIso.trim().slice(0, 40)
        : base.countdown.targetIso,
  };

  const copyTags = Array.isArray(incoming.copyTags)
    ? incoming.copyTags
        .filter(
          (t) =>
            t &&
            typeof t.id === 'string' &&
            typeof t.label === 'string' &&
            typeof t.value === 'string',
        )
        .map((t) => ({
          id: t.id.slice(0, 48),
          label: t.label.trim().slice(0, 32),
          value: t.value.trim().slice(0, 128),
        }))
        .filter((t) => Boolean(t.label) && Boolean(t.value))
    : base.copyTags;

  const reactionsEnabled =
    typeof incoming.reactionsEnabled === 'boolean'
      ? incoming.reactionsEnabled
      : base.reactionsEnabled;

  const reactions =
    Array.isArray(incoming.reactions) && incoming.reactions.length > 0
      ? incoming.reactions
          .filter((r) => r && typeof r.id === 'string' && typeof r.label === 'string')
          .slice(0, 6)
          .map((r) => ({
            id: r.id.slice(0, 48),
            label: r.label.trim().slice(0, 20) || 'Vibe',
            icon: isValidReactionIcon(r.icon) ? r.icon : 'flame',
            count:
              typeof r.count === 'number' && Number.isFinite(r.count)
                ? Math.max(0, Math.floor(r.count))
                : 0,
          }))
      : base.reactions.length > 0
        ? base.reactions
        : DEFAULT_REACTIONS;

  const pollOptions = Array.isArray(incoming.poll?.options)
    ? incoming.poll.options
        .filter((o) => o && typeof o.id === 'string' && typeof o.text === 'string')
        .slice(0, 4)
        .map((o) => ({
          id: o.id.slice(0, 48),
          text: o.text.trim().slice(0, 48),
          votes:
            typeof o.votes === 'number' && Number.isFinite(o.votes)
              ? Math.max(0, Math.floor(o.votes))
              : 0,
        }))
        .filter((o) => Boolean(o.text))
    : base.poll.options;

  const poll = {
    enabled:
      typeof incoming.poll?.enabled === 'boolean'
        ? incoming.poll.enabled
        : base.poll.enabled,
    question:
      typeof incoming.poll?.question === 'string'
        ? incoming.poll.question.trim().slice(0, 80)
        : base.poll.question,
    options: pollOptions,
  };

  const guestbookEnabled =
    typeof incoming.guestbookEnabled === 'boolean'
      ? incoming.guestbookEnabled
      : base.guestbookEnabled;

  const socials = Array.isArray(incoming.socials)
    ? incoming.socials
        .filter((s) => s && typeof s.id === 'string' && typeof s.value === 'string')
        .map((s) => ({
          id: s.id.slice(0, 48),
          platform: s.platform,
          value: s.value.trim().slice(0, 240),
          label: typeof s.label === 'string' ? s.label.trim().slice(0, 40) : undefined,
        }))
    : base.socials;

  const siteLinks = Array.isArray(incoming.siteLinks)
    ? incoming.siteLinks
        .filter(
          (l) =>
            l &&
            typeof l.id === 'string' &&
            typeof l.title === 'string' &&
            typeof l.url === 'string',
        )
        .map((l) => ({
          id: l.id.slice(0, 48),
          title: l.title.trim().slice(0, 64),
          url: sanitizeLinkUrl(l.url) ?? 'https://example.com',
          subtitle:
            typeof l.subtitle === 'string'
              ? l.subtitle.trim().slice(0, 100)
              : undefined,
          icon: l.icon ?? 'globe',
          clicks:
            typeof l.clicks === 'number' && Number.isFinite(l.clicks)
              ? Math.max(0, Math.floor(l.clicks))
              : 0,
        }))
    : base.siteLinks;

  return {
    displayName,
    handle,
    bio,
    location,
    avatarUrl,
    viewsCount,
    enterSplash,
    music,
    background,
    effects,
    statusWidget,
    countdown,
    copyTags,
    reactionsEnabled,
    reactions,
    poll,
    guestbookEnabled,
    socials,
    siteLinks,
  };
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}
