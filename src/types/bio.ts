export type SocialPlatform =
  | 'discord'
  | 'github'
  | 'youtube'
  | 'instagram'
  | 'x'
  | 'twitch'
  | 'spotify'
  | 'soundcloud'
  | 'steam'
  | 'tiktok'
  | 'telegram'
  | 'email';

export type WeatherEffect =
  | 'none'
  | 'snow'
  | 'frost'
  | 'rain'
  | 'lightning'
  | 'embers'
  | 'fireflies'
  | 'starfield'
  | 'matrix'
  | 'aurora';

export type ScreenOverlay =
  | 'none'
  | 'grain'
  | 'crt'
  | 'vignette'
  | 'vhs'
  | 'grid';

export type UsernameEffect =
  | 'none'
  | 'glow'
  | 'shimmer'
  | 'glitch'
  | 'rainbow';

export type FontStyle = 'display' | 'sans' | 'serif' | 'mono';
export type AvatarShape = 'rounded' | 'circle' | 'square';
export type StatusIcon = 'headphones' | 'gamepad' | 'code' | 'coffee' | 'radio';
export type ReactionIcon = 'flame' | 'heart' | 'sparkles' | 'headphones';
export type MusicCycleMode = 'cycle' | 'shuffle' | 'loop-one';

export type SiteLinkIcon =
  | 'globe'
  | 'code'
  | 'music'
  | 'video'
  | 'bag'
  | 'terminal'
  | 'camera'
  | 'compass';

export type BuiltinTrackId =
  | 'midnight-rain'
  | 'obsidian-drift'
  | 'velvet-static'
  | 'glass-horizon';

export type BackgroundPresetId =
  | 'obsidian-forest'
  | 'rainy-street'
  | 'brutalist-concrete'
  | 'void-gradient'
  | 'amber-dusk';

export interface SocialLink {
  id: string;
  platform: SocialPlatform;
  value: string;
  label?: string;
}

export interface SiteLink {
  id: string;
  title: string;
  url: string;
  subtitle?: string;
  icon: SiteLinkIcon;
  clicks?: number;
}

export interface UploadedTrack {
  id: string;
  title: string;
  artist: string;
  url: string;
}

export interface MusicConfig {
  enabled: boolean;
  mode: 'upload' | 'url' | 'builtin';
  builtinTrackId: BuiltinTrackId;
  customUrl: string;
  title: string;
  artist: string;
  playlist: UploadedTrack[];
  activeTrackIndex: number;
  cycleMode: MusicCycleMode;
  autoplayOnEnter: boolean;
  volume: number;
}

export interface BackgroundConfig {
  mode: 'preset' | 'url' | 'upload';
  presetId: BackgroundPresetId;
  customUrl: string;
  blur: number;
  dim: number;
}

export interface EffectsConfig {
  weather: WeatherEffect;
  overlay: ScreenOverlay;
  usernameEffect: UsernameEffect;
  fontStyle: FontStyle;
  avatarShape: AvatarShape;
  titleColor: string;
  bioColor: string;
  mutedColor: string;
  cardColor: string;
  cardTilt: boolean;
  cardSpotlight: boolean;
  cursorTrail: boolean;
  typewriterBio: boolean;
  usernameGlow: boolean;
  cardBorder: boolean;
  cardBorderGlow: boolean;
  audioVisualizer: boolean;
  cardOpacity: number;
  cardBlur: number;
  accentColor: string;
}

export interface StatusWidgetConfig {
  enabled: boolean;
  text: string;
  icon: StatusIcon;
}

export interface CountdownWidgetConfig {
  enabled: boolean;
  label: string;
  targetIso: string;
}

export interface CopyTagItem {
  id: string;
  label: string;
  value: string;
}

export interface ReactionItem {
  id: string;
  label: string;
  icon: ReactionIcon;
  count: number;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface PollConfig {
  enabled: boolean;
  question: string;
  options: PollOption[];
}

export interface GuestbookEntry {
  id: string;
  author: string;
  message: string;
  createdAt: string;
}

export interface BioProfile {
  displayName: string;
  handle: string;
  bio: string;
  location: string;
  avatarUrl: string;
  viewsCount: number;
  enterSplash: {
    enabled: boolean;
    promptText: string;
  };
  music: MusicConfig;
  background: BackgroundConfig;
  effects: EffectsConfig;
  statusWidget: StatusWidgetConfig;
  countdown: CountdownWidgetConfig;
  copyTags: CopyTagItem[];
  reactionsEnabled: boolean;
  reactions: ReactionItem[];
  poll: PollConfig;
  guestbookEnabled: boolean;
  socials: SocialLink[];
  siteLinks: SiteLink[];
}
