import type {
  BackgroundPresetId,
  BioProfile,
  BuiltinTrackId,
  ReactionItem,
  SiteLinkIcon,
  SocialPlatform,
  StatusIcon,
} from '../types/bio';

export interface BuiltinTrackMeta {
  id: BuiltinTrackId;
  title: string;
  artist: string;
  bpm: number;
  durationSeconds: number;
  mood: string;
}

export const BUILTIN_TRACKS: BuiltinTrackMeta[] = [
  {
    id: 'midnight-rain',
    title: 'Midnight Rain',
    artist: 'Ambient Loop',
    bpm: 72,
    durationSeconds: 144,
    mood: 'Warm lo-fi chords',
  },
  {
    id: 'obsidian-drift',
    title: 'Obsidian Drift',
    artist: 'Ambient Loop',
    bpm: 64,
    durationSeconds: 168,
    mood: 'Deep nocturnal synth',
  },
  {
    id: 'velvet-static',
    title: 'Velvet Static',
    artist: 'Ambient Loop',
    bpm: 78,
    durationSeconds: 132,
    mood: 'Muted late-night pulse',
  },
  {
    id: 'glass-horizon',
    title: 'Glass Horizon',
    artist: 'Ambient Loop',
    bpm: 84,
    durationSeconds: 156,
    mood: 'Ethereal ambient pluck',
  },
];

export interface BackgroundPresetMeta {
  id: BackgroundPresetId;
  label: string;
  imageUrl?: string;
  gradient?: string;
}

export const BACKGROUND_PRESETS: BackgroundPresetMeta[] = [
  {
    id: 'obsidian-forest',
    label: 'Obsidian Forest',
    imageUrl: '/src/assets/images/bg_obsidian_forest_1796406845804.jpg',
  },
  {
    id: 'rainy-street',
    label: 'Rainy Lanterns',
    imageUrl: '/src/assets/images/bg_rainy_tokyo_1796406845808.jpg',
  },
  {
    id: 'brutalist-concrete',
    label: 'Concrete Hall',
    imageUrl: '/src/assets/images/bg_architectural_concrete_1796406847363.jpg',
  },
  {
    id: 'void-gradient',
    label: 'Charcoal Void',
    gradient:
      'radial-gradient(circle at 25% 20%, #27272a 0%, #09090b 55%, #050507 100%)',
  },
  {
    id: 'amber-dusk',
    label: 'Amber Dusk',
    gradient:
      'radial-gradient(circle at 70% 18%, #3f2712 0%, #18100c 48%, #09090b 100%)',
  },
];

export const AVATAR_PRESETS: { label: string; url: string }[] = [
  {
    label: 'Monochrome Portrait',
    url: '/src/assets/images/avatar_portrait_1796406845422.jpg',
  },
  {
    label: 'Forest Silhouette',
    url: '/src/assets/images/bg_obsidian_forest_1796406845804.jpg',
  },
  {
    label: 'Concrete Shadow',
    url: '/src/assets/images/bg_architectural_concrete_1796406847363.jpg',
  },
];

export const ACCENT_SWATCHES: { label: string; hex: string }[] = [
  { label: 'Silver', hex: '#e4e4e7' },
  { label: 'Amber', hex: '#f59e0b' },
  { label: 'Crimson', hex: '#f43f5e' },
  { label: 'Glacier', hex: '#38bdf8' },
  { label: 'Emerald', hex: '#34d399' },
  { label: 'Violet', hex: '#a78bfa' },
];

export const CARD_COLOR_SWATCHES: { label: string; hex: string }[] = [
  { label: 'Obsidian', hex: '#0c0c0f' },
  { label: 'Pure Black', hex: '#000000' },
  { label: 'Midnight', hex: '#09111f' },
  { label: 'Plum', hex: '#140b18' },
  { label: 'Pine', hex: '#08130e' },
];

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  discord: 'Discord',
  github: 'GitHub',
  youtube: 'YouTube',
  instagram: 'Instagram',
  x: 'X / Twitter',
  twitch: 'Twitch',
  spotify: 'Spotify',
  soundcloud: 'SoundCloud',
  steam: 'Steam',
  tiktok: 'TikTok',
  telegram: 'Telegram',
  email: 'Email',
};

export const SITE_ICON_LABELS: Record<SiteLinkIcon, string> = {
  globe: 'Website',
  code: 'Code / Repo',
  music: 'Audio / Music',
  video: 'Video / Media',
  bag: 'Shop / Merch',
  terminal: 'Project',
  camera: 'Gallery',
  compass: 'Portfolio',
};

export const STATUS_ICON_LABELS: Record<StatusIcon, string> = {
  headphones: 'Listening',
  gamepad: 'Gaming',
  code: 'Building',
  coffee: 'Chilling',
  radio: 'Live',
};

export const DEFAULT_REACTIONS: ReactionItem[] = [
  { id: 'react-fire', label: 'Fire', icon: 'flame', count: 0 },
  { id: 'react-love', label: 'Love', icon: 'heart', count: 0 },
  { id: 'react-vibe', label: 'Clean', icon: 'sparkles', count: 0 },
  { id: 'react-sound', label: 'Track', icon: 'headphones', count: 0 },
];

export const DEFAULT_PROFILE: BioProfile = {
  displayName: 'your name',
  handle: '@handle',
  bio: '',
  location: '',
  avatarUrl: '/src/assets/images/avatar_portrait_1796406845422.jpg',
  viewsCount: 1,
  enterSplash: {
    enabled: true,
    promptText: 'click anywhere to enter',
  },
  music: {
    enabled: true,
    mode: 'upload',
    builtinTrackId: 'midnight-rain',
    customUrl: '',
    title: '',
    artist: '',
    playlist: [],
    activeTrackIndex: 0,
    cycleMode: 'cycle',
    autoplayOnEnter: true,
    volume: 0.65,
  },
  background: {
    mode: 'preset',
    presetId: 'obsidian-forest',
    customUrl: '',
    blur: 3,
    dim: 0.45,
  },
  effects: {
    weather: 'frost',
    overlay: 'grain',
    usernameEffect: 'glow',
    fontStyle: 'display',
    avatarShape: 'rounded',
    titleColor: '#f4f4f5',
    bioColor: '#e4e4e7',
    mutedColor: '#a1a1aa',
    cardColor: '#0c0c0f',
    cardTilt: true,
    cardSpotlight: true,
    cursorTrail: true,
    typewriterBio: true,
    usernameGlow: true,
    cardBorder: true,
    cardBorderGlow: false,
    audioVisualizer: true,
    cardOpacity: 0.55,
    cardBlur: 16,
    accentColor: '#e4e4e7',
  },
  statusWidget: {
    enabled: false,
    text: '',
    icon: 'headphones',
  },
  countdown: {
    enabled: false,
    label: 'Next Drop',
    targetIso: '',
  },
  copyTags: [],
  reactionsEnabled: false,
  reactions: DEFAULT_REACTIONS,
  poll: {
    enabled: false,
    question: '',
    options: [
      { id: 'poll-opt-1', text: 'Option 1', votes: 0 },
      { id: 'poll-opt-2', text: 'Option 2', votes: 0 },
    ],
  },
  guestbookEnabled: false,
  socials: [],
  siteLinks: [],
};
