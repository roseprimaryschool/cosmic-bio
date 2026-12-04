import {
  ArrowDown,
  ArrowUp,
  Check,
  Image as ImageIcon,
  Link2,
  Lock,
  Music,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  ACCENT_SWATCHES,
  AVATAR_PRESETS,
  BACKGROUND_PRESETS,
  BUILTIN_TRACKS,
  CARD_COLOR_SWATCHES,
  SITE_ICON_LABELS,
  SOCIAL_PLATFORM_LABELS,
  STATUS_ICON_LABELS,
} from '../data/defaultProfile';
import type {
  AvatarShape,
  BioProfile,
  FontStyle,
  GuestbookEntry,
  MusicCycleMode,
  ScreenOverlay,
  SiteLink,
  SiteLinkIcon,
  SocialPlatform,
  StatusIcon,
  UsernameEffect,
  WeatherEffect,
} from '../types/bio';
import {
  createId,
  reorderItems,
  sanitizeLinkUrl,
  sanitizeMediaUrl,
} from '../utils/profileUtils';
import { SiteLinkBadgeIcon, SocialPlatformIcon } from './SocialIcons';

type EditorTab = 'profile' | 'links' | 'music' | 'backdrop' | 'effects' | 'widgets';

interface CustomizerPanelProps {
  profile: BioProfile;
  authToken: string;
  guestbookEntries: GuestbookEntry[];
  onDeleteGuestbookEntry: (entryId: string) => Promise<void>;
  onChange: (updater: (prev: BioProfile) => BioProfile) => void;
  onReset: () => void;
  onClose: () => void;
  onSignOut: () => void;
  onPreviewSplash: () => void;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
}

const WEATHER_OPTIONS: { id: WeatherEffect; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'frost', label: 'Crystal Snow' },
  { id: 'snow', label: 'Soft Snow' },
  { id: 'rain', label: 'Rain' },
  { id: 'lightning', label: 'Storm' },
  { id: 'embers', label: 'Embers' },
  { id: 'fireflies', label: 'Fireflies' },
  { id: 'starfield', label: 'Stars' },
  { id: 'matrix', label: 'Matrix' },
  { id: 'aurora', label: 'Aurora' },
];

const CYCLE_MODE_OPTIONS: { id: MusicCycleMode; label: string }[] = [
  { id: 'cycle', label: 'Cycle All' },
  { id: 'shuffle', label: 'Shuffle' },
  { id: 'loop-one', label: 'Loop 1' },
];

const OVERLAY_OPTIONS: { id: ScreenOverlay; label: string }[] = [
  { id: 'none', label: 'Clean' },
  { id: 'grain', label: 'Film Grain' },
  { id: 'crt', label: 'CRT Lines' },
  { id: 'vhs', label: 'VHS Glitch' },
  { id: 'grid', label: 'Dot Grid' },
  { id: 'vignette', label: 'Vignette' },
];

const USERNAME_EFFECT_OPTIONS: { id: UsernameEffect; label: string }[] = [
  { id: 'none', label: 'Plain' },
  { id: 'glow', label: 'Glow' },
  { id: 'shimmer', label: 'Shimmer' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'rainbow', label: 'Prism' },
];

const FONT_STYLE_OPTIONS: { id: FontStyle; label: string }[] = [
  { id: 'display', label: 'Display' },
  { id: 'sans', label: 'Clean' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Mono' },
];

const AVATAR_SHAPE_OPTIONS: { id: AvatarShape; label: string }[] = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'square', label: 'Square' },
];

function inferMimeFromFilename(name: string, kind: 'audio' | 'image'): string {
  const lower = name.toLowerCase();
  if (kind === 'audio') {
    if (lower.endsWith('.mp3')) return 'audio/mpeg';
    if (lower.endsWith('.wav')) return 'audio/wav';
    if (lower.endsWith('.ogg')) return 'audio/ogg';
    if (lower.endsWith('.m4a')) return 'audio/mp4';
    if (lower.endsWith('.aac')) return 'audio/aac';
    if (lower.endsWith('.flac')) return 'audio/flac';
    if (lower.endsWith('.webm')) return 'audio/webm';
    return 'audio/mpeg';
  }
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

function isoToLocalDateTimeInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function CustomizerPanel({
  profile,
  authToken,
  guestbookEntries,
  onDeleteGuestbookEntry,
  onChange,
  onReset,
  onClose,
  onSignOut,
  onPreviewSplash,
  saveStatus,
}: CustomizerPanelProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('profile');

  // Add / Edit Site Link form state
  const [newSiteTitle, setNewSiteTitle] = useState('');
  const [newSiteUrl, setNewSiteUrl] = useState('');
  const [newSiteSubtitle, setNewSiteSubtitle] = useState('');
  const [newSiteIcon, setNewSiteIcon] = useState<SiteLinkIcon>('globe');
  const [siteFormError, setSiteFormError] = useState<string | null>(null);
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');

  // Add Social Link form state
  const [newSocialPlatform, setNewSocialPlatform] =
    useState<SocialPlatform>('instagram');
  const [newSocialValue, setNewSocialValue] = useState('');
  const [socialFormError, setSocialFormError] = useState<string | null>(null);

  // Add Copy Tag form state
  const [newTagLabel, setNewTagLabel] = useState('');
  const [newTagValue, setNewTagValue] = useState('');
  const [tagFormError, setTagFormError] = useState<string | null>(null);

  // Direct file upload state
  const [uploadingKind, setUploadingKind] = useState<'avatar' | 'background' | 'audio' | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [audioDragOver, setAudioDragOver] = useState(false);

  // Add URL track to cycling playlist state
  const [newPlaylistUrl, setNewPlaylistUrl] = useState('');
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [newPlaylistArtist, setNewPlaylistArtist] = useState('');
  const [playlistUrlError, setPlaylistUrlError] = useState<string | null>(null);

  const handleAddSiteLink = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newSiteTitle.trim();
    const sanitizedUrl = sanitizeLinkUrl(newSiteUrl);
    if (!title) {
      setSiteFormError('Enter a link title.');
      return;
    }
    if (!sanitizedUrl) {
      setSiteFormError('Enter a valid website URL (e.g. https://yoursite.com).');
      return;
    }
    setSiteFormError(null);
    onChange((prev) => ({
      ...prev,
      siteLinks: [
        ...prev.siteLinks,
        {
          id: createId('link'),
          title,
          url: sanitizedUrl,
          subtitle: newSiteSubtitle.trim() || undefined,
          icon: newSiteIcon,
          clicks: 0,
        },
      ],
    }));
    setNewSiteTitle('');
    setNewSiteUrl('');
    setNewSiteSubtitle('');
  };

  const startEditLink = (link: SiteLink) => {
    setEditingLinkId(link.id);
    setEditTitle(link.title);
    setEditUrl(link.url);
    setEditSubtitle(link.subtitle ?? '');
  };

  const saveEditLink = (id: string) => {
    const cleanTitle = editTitle.trim();
    const cleanUrl = sanitizeLinkUrl(editUrl);
    if (!cleanTitle || !cleanUrl) {
      setSiteFormError('Edited link needs both a title and a valid URL.');
      return;
    }
    setSiteFormError(null);
    onChange((prev) => ({
      ...prev,
      siteLinks: prev.siteLinks.map((l) =>
        l.id === id
          ? {
              ...l,
              title: cleanTitle,
              url: cleanUrl,
              subtitle: editSubtitle.trim() || undefined,
            }
          : l,
      ),
    }));
    setEditingLinkId(null);
  };

  const handleAddSocialLink = (e: React.FormEvent) => {
    e.preventDefault();
    const sanitized = sanitizeLinkUrl(newSocialValue, newSocialPlatform);
    if (!sanitized) {
      setSocialFormError(
        newSocialPlatform === 'discord'
          ? 'Enter a Discord username or invite link.'
          : newSocialPlatform === 'email'
            ? 'Enter a valid email address.'
            : 'Enter a valid URL (e.g. https://instagram.com/you).',
      );
      return;
    }
    setSocialFormError(null);
    onChange((prev) => ({
      ...prev,
      socials: [
        ...prev.socials,
        {
          id: createId('soc'),
          platform: newSocialPlatform,
          value: sanitized,
          label: SOCIAL_PLATFORM_LABELS[newSocialPlatform],
        },
      ],
    }));
    setNewSocialValue('');
  };

  const handleAddCopyTag = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newTagLabel.trim();
    const value = newTagValue.trim();
    if (!label || !value) {
      setTagFormError('Enter both a label and value.');
      return;
    }
    setTagFormError(null);
    onChange((prev) => ({
      ...prev,
      copyTags: [
        ...prev.copyTags,
        { id: createId('tag'), label: label.slice(0, 32), value: value.slice(0, 128) },
      ],
    }));
    setNewTagLabel('');
    setNewTagValue('');
  };

  const handleAddPlaylistUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = sanitizeMediaUrl(newPlaylistUrl);
    if (!cleanUrl) {
      setPlaylistUrlError('Enter a valid audio file URL (https://...mp3, .wav, .ogg).');
      return;
    }
    setPlaylistUrlError(null);
    let fallbackTitle = 'Audio Track';
    try {
      const pathname = new URL(cleanUrl, window.location.origin).pathname;
      const base = pathname.split('/').pop() ?? '';
      const stripped = decodeURIComponent(base).replace(/\.[^.]+$/, '').trim();
      if (stripped) fallbackTitle = stripped.slice(0, 64);
    } catch {
      // ignore URL parse edge cases
    }
    const track = {
      id: createId('trk'),
      title: newPlaylistTitle.trim().slice(0, 64) || fallbackTitle,
      artist: newPlaylistArtist.trim().slice(0, 64) || profile.displayName || 'Playlist',
      url: cleanUrl,
    };
    onChange((prev) => {
      const nextPlaylist = [...prev.music.playlist, track];
      const nextIndex = prev.music.playlist.length === 0 ? 0 : prev.music.activeTrackIndex;
      const active = nextPlaylist[nextIndex] ?? track;
      return {
        ...prev,
        music: {
          ...prev.music,
          enabled: true,
          mode: 'upload',
          playlist: nextPlaylist,
          activeTrackIndex: nextIndex,
          customUrl: active.url,
          title: active.title,
          artist: active.artist,
        },
      };
    });
    setNewPlaylistUrl('');
    setNewPlaylistTitle('');
    setNewPlaylistArtist('');
  };

  const uploadBinaryFile = async (
    file: File,
    kind: 'avatar' | 'background' | 'audio',
  ): Promise<string | null> => {
    const maxBytes = kind === 'audio' ? 25 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setUploadError(
        `File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Max size is ${
          kind === 'audio' ? '25 MB' : '10 MB'
        }.`,
      );
      return null;
    }

    const endpoint = kind === 'audio' ? '/api/upload/audio' : '/api/upload/image';
    const mime =
      file.type && file.type !== 'application/octet-stream'
        ? file.type
        : inferMimeFromFilename(file.name, kind === 'audio' ? 'audio' : 'image');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/octet-stream',
        'X-File-Mime': mime,
      },
      body: file,
    });

    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      setUploadError(data.error || 'Upload failed.');
      return null;
    }
    return data.url;
  };

  const handleImageUpload = async (
    file: File | undefined,
    kind: 'avatar' | 'background',
  ) => {
    if (!file) return;
    setUploadError(null);
    setUploadingKind(kind);
    try {
      const url = await uploadBinaryFile(file, kind);
      if (!url) return;
      if (kind === 'avatar') {
        onChange((prev) => ({ ...prev, avatarUrl: url }));
      } else {
        onChange((prev) => ({
          ...prev,
          background: {
            ...prev.background,
            mode: 'upload',
            customUrl: url,
          },
        }));
      }
    } catch {
      setUploadError('Could not upload image file.');
    } finally {
      setUploadingKind(null);
    }
  };

  const handleAudioFilesUpload = async (files: FileList | File[] | null | undefined) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploadingKind('audio');

    try {
      const addedTracks: { id: string; title: string; artist: string; url: string }[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadBinaryFile(file, 'audio');
        if (url) {
          const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Uploaded Track';
          addedTracks.push({
            id: createId('trk'),
            title: cleanName.slice(0, 64),
            artist: profile.displayName || 'Custom Track',
            url,
          });
        }
      }

      if (addedTracks.length > 0) {
        onChange((prev) => {
          const nextPlaylist = [...prev.music.playlist, ...addedTracks];
          const nextIndex = prev.music.playlist.length === 0 ? 0 : prev.music.activeTrackIndex;
          const active = nextPlaylist[nextIndex] ?? addedTracks[0];
          return {
            ...prev,
            music: {
              ...prev.music,
              enabled: true,
              mode: 'upload',
              playlist: nextPlaylist,
              activeTrackIndex: nextIndex,
              customUrl: active.url,
              title: active.title,
              artist: active.artist,
            },
          };
        });
      }
    } catch {
      setUploadError('Audio upload failed.');
    } finally {
      setUploadingKind(null);
    }
  };

  const tabs: { id: EditorTab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Profile', icon: <User className="h-3.5 w-3.5" /> },
    { id: 'links', label: 'Links', icon: <Link2 className="h-3.5 w-3.5" /> },
    { id: 'music', label: 'Music', icon: <Music className="h-3.5 w-3.5" /> },
    { id: 'backdrop', label: 'Backdrop', icon: <ImageIcon className="h-3.5 w-3.5" /> },
    { id: 'effects', label: 'Style', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
    { id: 'widgets', label: 'Extras', icon: <Sparkles className="h-3.5 w-3.5" /> },
  ];

  return (
    <aside
      aria-label="Bio customizer studio"
      data-testid="customizer-panel"
      className="fixed inset-0 z-50 flex h-dvh w-full flex-col border-l border-white/10 bg-zinc-950/95 text-zinc-100 backdrop-blur-2xl lg:sticky lg:top-0 lg:w-[440px] lg:shrink-0"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-100">
            Customize Bio
          </h2>
          <p className="text-xs text-zinc-400">
            {saveStatus === 'saving'
              ? 'Saving changes…'
              : saveStatus === 'error'
                ? 'Save failed — check sign-in'
                : 'Saved for all visitors'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Lock editor"
            title="Lock editor"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Lock</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            aria-label="Reset bio to defaults"
            title="Reset bio to defaults"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close customizer"
            data-testid="close-customizer"
            className="inline-flex h-9 items-center gap-1 rounded-lg bg-zinc-100 px-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Done</span>
          </button>
        </div>
      </div>

      {/* Editor Tabs */}
      <div
        role="tablist"
        aria-label="Customization sections"
        className="grid grid-cols-6 gap-1 border-b border-white/10 bg-zinc-900/60 p-1.5"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`flex h-10 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 sm:text-[11px] ${
                active
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="bio-scroll flex-1 overflow-y-auto px-5 py-5">
        {uploadError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
          >
            {uploadError}
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="input-display-name"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Display Name
                </label>
                <input
                  id="input-display-name"
                  type="text"
                  maxLength={48}
                  value={profile.displayName}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, displayName: e.target.value }))
                  }
                  className="h-10 w-full rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="input-handle"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Handle
                </label>
                <input
                  id="input-handle"
                  type="text"
                  maxLength={48}
                  value={profile.handle}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, handle: e.target.value }))
                  }
                  className="h-10 w-full rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="input-location"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                Location
              </label>
              <input
                id="input-location"
                type="text"
                maxLength={48}
                placeholder="Optional (e.g. Tokyo)"
                value={profile.location}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, location: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="input-bio"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                Bio
              </label>
              <textarea
                id="input-bio"
                rows={3}
                maxLength={280}
                placeholder="Write a short bio — separate phrases with | to cycle..."
                value={profile.bio}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, bio: e.target.value }))
                }
                className="w-full rounded-lg border border-white/12 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-zinc-400">
                Separate multiple phrases with <span className="font-mono text-zinc-300">|</span> to cycle through them when Typewriter Bio is enabled.
              </p>
            </div>

            <div className="border-t border-white/10 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-300">
                  Avatar Image & Frame
                </span>
                <div className="flex gap-1 rounded-lg bg-zinc-900 p-0.5">
                  {AVATAR_SHAPE_OPTIONS.map((shape) => (
                    <button
                      key={shape.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          effects: { ...prev.effects, avatarShape: shape.id },
                        }))
                      }
                      className={`h-7 rounded-md px-2 text-[11px] font-medium transition-colors ${
                        profile.effects.avatarShape === shape.id
                          ? 'bg-zinc-100 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {shape.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({ ...prev, avatarUrl: preset.url }))
                    }
                    className={`overflow-hidden rounded-lg border p-1 text-left transition-colors ${
                      profile.avatarUrl === preset.url
                        ? 'border-zinc-100 bg-white/10'
                        : 'border-white/10 bg-zinc-900 hover:border-white/25'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      className="h-14 w-full rounded object-cover"
                    />
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  aria-label="Custom avatar URL"
                  placeholder="Paste avatar image URL..."
                  value={profile.avatarUrl.startsWith('http') ? profile.avatarUrl : ''}
                  onChange={(e) => {
                    const clean = sanitizeMediaUrl(e.target.value);
                    if (clean || e.target.value === '') {
                      onChange((prev) => ({
                        ...prev,
                        avatarUrl: clean || AVATAR_PRESETS[0].url,
                      }));
                    }
                  }}
                  className="h-10 w-full shrink-0 rounded-lg border border-white/12 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-white/40 focus:outline-none sm:w-auto sm:flex-1"
                />
                <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingKind === 'avatar' ? 'Uploading…' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      void handleImageUpload(e.target.files?.[0], 'avatar');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="border-t border-white/10 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-medium text-zinc-100">
                    Click-to-Enter Splash
                  </span>
                  <p className="text-xs text-zinc-400">
                    Unlocks music autoplay on visitor click
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable click-to-enter splash screen"
                  checked={profile.enterSplash.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      enterSplash: {
                        ...prev.enterSplash,
                        enabled: e.target.checked,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-zinc-100"
                />
              </div>

              {profile.enterSplash.enabled && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="Enter splash prompt text"
                    maxLength={64}
                    value={profile.enterSplash.promptText}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        enterSplash: {
                          ...prev.enterSplash,
                          promptText: e.target.value,
                        },
                      }))
                    }
                    className="h-10 flex-1 rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={onPreviewSplash}
                    className="h-10 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0"
                  >
                    Preview Splash
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* LINKS TAB */}
        {activeTab === 'links' && (
          <div className="space-y-6">
            {/* Add Site Link */}
            <section aria-labelledby="heading-site-links">
              <h3
                id="heading-site-links"
                className="font-display text-sm font-semibold text-zinc-100"
              >
                Your Site Links
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Add any website, server, store, or content link for visitors.
              </p>

              <form onSubmit={handleAddSiteLink} className="mt-3 space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    aria-label="New site link title"
                    placeholder="Title (e.g. My Shop)"
                    value={newSiteTitle}
                    onChange={(e) => setNewSiteTitle(e.target.value)}
                    className="h-10 rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none sm:col-span-2"
                  />
                  <select
                    aria-label="New site link icon"
                    value={newSiteIcon}
                    onChange={(e) => setNewSiteIcon(e.target.value as SiteLinkIcon)}
                    className="h-10 rounded-lg border border-white/12 bg-zinc-900 px-2.5 text-xs text-zinc-100 focus:border-white/40 focus:outline-none"
                  >
                    {Object.entries(SITE_ICON_LABELS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  aria-label="New site link URL"
                  placeholder="https://yoursite.com"
                  value={newSiteUrl}
                  onChange={(e) => setNewSiteUrl(e.target.value)}
                  className="h-10 w-full rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                />

                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="New site link subtitle"
                    placeholder="Optional subtitle"
                    value={newSiteSubtitle}
                    onChange={(e) => setNewSiteSubtitle(e.target.value)}
                    className="h-10 flex-1 rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="add-site-link-button"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-white whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Link</span>
                  </button>
                </div>

                {siteFormError && (
                  <p className="text-xs text-amber-300" role="alert">
                    {siteFormError}
                  </p>
                )}
              </form>

              <div className="mt-3 space-y-2">
                {profile.siteLinks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-white/12 px-3 py-4 text-center text-xs text-zinc-400">
                    No links yet. Add your first site link above.
                  </p>
                ) : (
                  profile.siteLinks.map((link, index) => (
                    <div
                      key={link.id}
                      className="rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2"
                    >
                      {editingLinkId === link.id ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            aria-label="Edit site link title"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="h-9 w-full rounded border border-white/15 bg-zinc-950 px-2.5 text-xs text-zinc-100"
                          />
                          <input
                            type="text"
                            aria-label="Edit site link URL"
                            value={editUrl}
                            onChange={(e) => setEditUrl(e.target.value)}
                            className="h-9 w-full rounded border border-white/15 bg-zinc-950 px-2.5 text-xs text-zinc-100"
                          />
                          <div className="flex gap-2">
                            <input
                              type="text"
                              aria-label="Edit site link subtitle"
                              placeholder="Optional subtitle"
                              value={editSubtitle}
                              onChange={(e) => setEditSubtitle(e.target.value)}
                              className="h-9 flex-1 rounded border border-white/15 bg-zinc-950 px-2.5 text-xs text-zinc-100"
                            />
                            <button
                              type="button"
                              onClick={() => saveEditLink(link.id)}
                              aria-label={`Save '${link.title}'`}
                              className="inline-flex h-9 items-center gap-1 rounded bg-zinc-100 px-2.5 text-xs font-semibold text-zinc-950"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Save</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <SiteLinkBadgeIcon
                            icon={link.icon}
                            className="h-4 w-4 shrink-0 text-zinc-400"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-xs font-medium text-zinc-100">
                                {link.title}
                              </p>
                              <span className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-400">
                                {link.clicks ?? 0} clicks
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-zinc-400">
                              {link.url}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditLink(link)}
                              aria-label={`Edit '${link.title}'`}
                              className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-white/10 hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() =>
                                onChange((prev) => ({
                                  ...prev,
                                  siteLinks: reorderItems(prev.siteLinks, index, index - 1),
                                }))
                              }
                              aria-label={`Move '${link.title}' up`}
                              className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={index === profile.siteLinks.length - 1}
                              onClick={() =>
                                onChange((prev) => ({
                                  ...prev,
                                  siteLinks: reorderItems(prev.siteLinks, index, index + 1),
                                }))
                              }
                              aria-label={`Move '${link.title}' down`}
                              className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onChange((prev) => ({
                                  ...prev,
                                  siteLinks: prev.siteLinks.filter((l) => l.id !== link.id),
                                }))
                              }
                              aria-label={`Delete '${link.title}'`}
                              className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Social Media Buttons */}
            <section
              aria-labelledby="heading-social-links"
              className="border-t border-white/10 pt-5"
            >
              <h3
                id="heading-social-links"
                className="font-display text-sm font-semibold text-zinc-100"
              >
                Social Media Buttons
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Visitors click icons to view your socials (or copy your Discord tag).
              </p>

              <form onSubmit={handleAddSocialLink} className="mt-3 space-y-2.5">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    aria-label="Social media platform"
                    value={newSocialPlatform}
                    onChange={(e) =>
                      setNewSocialPlatform(e.target.value as SocialPlatform)
                    }
                    className="h-10 rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                  >
                    {Object.entries(SOCIAL_PLATFORM_LABELS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    aria-label="Social profile URL or handle"
                    placeholder={
                      newSocialPlatform === 'discord'
                        ? 'username or discord.gg/invite'
                        : newSocialPlatform === 'email'
                          ? 'you@domain.com'
                          : 'https://...'
                    }
                    value={newSocialValue}
                    onChange={(e) => setNewSocialValue(e.target.value)}
                    className="h-10 w-full shrink-0 rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none sm:w-auto sm:flex-1"
                  />

                  <button
                    type="submit"
                    data-testid="add-social-link-button"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-white whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>

                {socialFormError && (
                  <p className="text-xs text-amber-300" role="alert">
                    {socialFormError}
                  </p>
                )}
              </form>

              <div className="mt-3 space-y-2">
                {profile.socials.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-white/12 px-3 py-4 text-center text-xs text-zinc-400">
                    No social buttons added yet.
                  </p>
                ) : (
                  profile.socials.map((soc, index) => {
                    const label = soc.label || SOCIAL_PLATFORM_LABELS[soc.platform];
                    return (
                      <div
                        key={soc.id}
                        className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2"
                      >
                        <SocialPlatformIcon
                          platform={soc.platform}
                          className="h-4 w-4 shrink-0 text-zinc-300"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-zinc-100">
                            {label}
                          </p>
                          <p className="truncate text-[11px] text-zinc-400">
                            {soc.value}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                socials: reorderItems(prev.socials, index, index - 1),
                              }))
                            }
                            aria-label={`Move '${label}' up`}
                            className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === profile.socials.length - 1}
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                socials: reorderItems(prev.socials, index, index + 1),
                              }))
                            }
                            aria-label={`Move '${label}' down`}
                            className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                socials: prev.socials.filter((s) => s.id !== soc.id),
                              }))
                            }
                            aria-label={`Delete '${label}'`}
                            className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}

        {/* MUSIC TAB */}
        {activeTab === 'music' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/50 px-3 py-2.5">
              <div>
                <div className="text-sm font-medium text-zinc-100">
                  Show Music Player
                </div>
                <div className="text-xs text-zinc-400">
                  Display audio bar on your bio card
                </div>
              </div>
              <input
                type="checkbox"
                aria-label="Show music player on bio"
                checked={profile.music.enabled}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    music: { ...prev.music, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-zinc-100"
              />
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-zinc-300">
                Music Source
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-900 p-1">
                {(
                  [
                    { id: 'upload', label: 'Playlist' },
                    { id: 'url', label: 'Single URL' },
                    { id: 'builtin', label: 'Ambient' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        music: { ...prev.music, mode: mode.id },
                      }))
                    }
                    className={`h-9 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      profile.music.mode === mode.id
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {profile.music.mode === 'upload' && (
              <div className="space-y-4">
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setAudioDragOver(true);
                  }}
                  onDragLeave={() => setAudioDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setAudioDragOver(false);
                    void handleAudioFilesUpload(e.dataTransfer.files);
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                    audioDragOver
                      ? 'border-zinc-100 bg-white/10'
                      : 'border-white/20 bg-zinc-900/50 hover:border-white/40'
                  }`}
                >
                  <Upload className="h-5 w-5 text-zinc-300" aria-hidden="true" />
                  <span className="text-sm font-medium text-zinc-200">
                    {uploadingKind === 'audio'
                      ? 'Uploading audio file…'
                      : 'Drop or select songs (.mp3, .wav, .ogg, .m4a)'}
                  </span>
                  <span className="text-xs text-zinc-400">
                    Add multiple tracks to cycle through automatically
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
                    data-testid="audio-upload-input"
                    className="sr-only"
                    onChange={(e) => {
                      void handleAudioFilesUpload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>

                <form
                  onSubmit={handleAddPlaylistUrl}
                  data-testid="playlist-add-url-form"
                  className="space-y-2 rounded-xl border border-white/10 bg-zinc-900/40 p-3"
                >
                  <span className="block text-xs font-medium text-zinc-300">
                    Or Add Song URL to Playlist
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      aria-label="Playlist song title"
                      placeholder="Song title (optional)"
                      maxLength={64}
                      value={newPlaylistTitle}
                      onChange={(e) => setNewPlaylistTitle(e.target.value)}
                      className="h-9 rounded-lg border border-white/12 bg-zinc-900 px-2.5 text-xs text-zinc-100 focus:border-white/40 focus:outline-none"
                    />
                    <input
                      type="text"
                      aria-label="Playlist song artist"
                      placeholder="Artist (optional)"
                      maxLength={64}
                      value={newPlaylistArtist}
                      onChange={(e) => setNewPlaylistArtist(e.target.value)}
                      className="h-9 rounded-lg border border-white/12 bg-zinc-900 px-2.5 text-xs text-zinc-100 focus:border-white/40 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="url"
                      aria-label="Playlist audio URL"
                      placeholder="https://example.com/song.mp3"
                      value={newPlaylistUrl}
                      onChange={(e) => setNewPlaylistUrl(e.target.value)}
                      className="h-9 w-full shrink-0 rounded-lg border border-white/12 bg-zinc-900 px-2.5 text-xs text-zinc-100 focus:border-white/40 focus:outline-none sm:w-auto sm:flex-1"
                    />
                    <button
                      type="submit"
                      data-testid="add-playlist-url-button"
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-zinc-100 px-3 text-xs font-semibold text-zinc-950 hover:bg-white whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Song</span>
                    </button>
                  </div>
                  {playlistUrlError && (
                    <p className="text-xs text-amber-300" role="alert">
                      {playlistUrlError}
                    </p>
                  )}
                </form>

                {profile.music.playlist.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-300">
                        Playlist Queue ({profile.music.playlist.length})
                      </span>
                      <div className="flex gap-1 rounded-lg bg-zinc-900 p-0.5">
                        {CYCLE_MODE_OPTIONS.map((cm) => (
                          <button
                            key={cm.id}
                            type="button"
                            data-testid={`editor-cycle-mode-${cm.id}`}
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                music: { ...prev.music, cycleMode: cm.id },
                              }))
                            }
                            className={`h-7 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                              profile.music.cycleMode === cm.id
                                ? 'bg-zinc-100 text-zinc-950'
                                : 'text-zinc-400 hover:text-zinc-100'
                            }`}
                          >
                            {cm.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {profile.music.playlist.map((track, idx) => {
                      const isActive = idx === profile.music.activeTrackIndex;
                      return (
                        <div
                          key={track.id}
                          data-testid="uploaded-playlist-item"
                          className={`space-y-2 rounded-xl border p-3 transition-colors ${
                            isActive
                              ? 'border-zinc-100/70 bg-white/[0.07]'
                              : 'border-white/10 bg-zinc-900/60'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onChange((prev) => ({
                                  ...prev,
                                  music: {
                                    ...prev.music,
                                    activeTrackIndex: idx,
                                    customUrl: track.url,
                                    title: track.title,
                                    artist: track.artist,
                                  },
                                }))
                              }
                              aria-label={`Select ${track.title}`}
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                                isActive
                                  ? 'bg-zinc-100 text-zinc-950'
                                  : 'bg-white/10 text-zinc-300 hover:bg-white/20'
                              }`}
                            >
                              <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
                            </button>

                            <input
                              type="text"
                              aria-label={`Track ${idx + 1} title`}
                              value={track.title}
                              maxLength={64}
                              onChange={(e) => {
                                const val = e.target.value;
                                onChange((prev) => ({
                                  ...prev,
                                  music: {
                                    ...prev.music,
                                    title: isActive ? val : prev.music.title,
                                    playlist: prev.music.playlist.map((t, i) =>
                                      i === idx ? { ...t, title: val } : t,
                                    ),
                                  },
                                }));
                              }}
                              className="h-8 min-w-0 flex-1 rounded border border-white/10 bg-zinc-950 px-2.5 text-xs text-zinc-100 focus:border-white/35 focus:outline-none"
                            />

                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                onChange((prev) => {
                                  const activeId =
                                    prev.music.playlist[prev.music.activeTrackIndex]?.id;
                                  const reordered = reorderItems(
                                    prev.music.playlist,
                                    idx,
                                    idx - 1,
                                  );
                                  const nextActiveIdx = activeId
                                    ? Math.max(
                                        0,
                                        reordered.findIndex((t) => t.id === activeId),
                                      )
                                    : 0;
                                  return {
                                    ...prev,
                                    music: {
                                      ...prev.music,
                                      playlist: reordered,
                                      activeTrackIndex: nextActiveIdx,
                                    },
                                  };
                                })
                              }
                              aria-label={`Move track ${track.title} up`}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={idx === profile.music.playlist.length - 1}
                              onClick={() =>
                                onChange((prev) => {
                                  const activeId =
                                    prev.music.playlist[prev.music.activeTrackIndex]?.id;
                                  const reordered = reorderItems(
                                    prev.music.playlist,
                                    idx,
                                    idx + 1,
                                  );
                                  const nextActiveIdx = activeId
                                    ? Math.max(
                                        0,
                                        reordered.findIndex((t) => t.id === activeId),
                                      )
                                    : 0;
                                  return {
                                    ...prev,
                                    music: {
                                      ...prev.music,
                                      playlist: reordered,
                                      activeTrackIndex: nextActiveIdx,
                                    },
                                  };
                                })
                              }
                              aria-label={`Move track ${track.title} down`}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onChange((prev) => {
                                  const nextList = prev.music.playlist.filter(
                                    (t) => t.id !== track.id,
                                  );
                                  const nextIdx = Math.min(
                                    prev.music.activeTrackIndex,
                                    Math.max(0, nextList.length - 1),
                                  );
                                  const nextActive = nextList[nextIdx];
                                  return {
                                    ...prev,
                                    music: {
                                      ...prev.music,
                                      playlist: nextList,
                                      activeTrackIndex: nextIdx,
                                      customUrl: nextActive?.url ?? '',
                                      title: nextActive?.title ?? '',
                                      artist: nextActive?.artist ?? '',
                                    },
                                  };
                                })
                              }
                              aria-label={`Delete track ${track.title}`}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <input
                            type="text"
                            aria-label={`Track ${idx + 1} artist`}
                            placeholder="Artist name"
                            value={track.artist}
                            maxLength={64}
                            onChange={(e) => {
                              const val = e.target.value;
                              onChange((prev) => ({
                                ...prev,
                                music: {
                                  ...prev.music,
                                  artist: isActive ? val : prev.music.artist,
                                  playlist: prev.music.playlist.map((t, i) =>
                                    i === idx ? { ...t, artist: val } : t,
                                  ),
                                },
                              }));
                            }}
                            className="h-8 w-full rounded border border-white/10 bg-zinc-950 px-2.5 text-xs text-zinc-300 placeholder:text-zinc-500 focus:border-white/35 focus:outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {profile.music.mode === 'url' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="input-audio-url"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Direct Audio File URL (.mp3, .wav, .ogg)
                  </label>
                  <input
                    id="input-audio-url"
                    type="url"
                    placeholder="https://example.com/your-song.mp3"
                    value={
                      profile.music.customUrl.startsWith('http')
                        ? profile.music.customUrl
                        : ''
                    }
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        music: {
                          ...prev.music,
                          customUrl: sanitizeMediaUrl(e.target.value),
                        },
                      }))
                    }
                    className="h-10 w-full rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {profile.music.mode === 'builtin' && (
              <div className="space-y-2">
                <span className="block text-xs font-medium text-zinc-300">
                  Built-in Ambient Loops
                </span>
                {BUILTIN_TRACKS.map((track) => {
                  const selected = profile.music.builtinTrackId === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          music: {
                            ...prev.music,
                            mode: 'builtin',
                            builtinTrackId: track.id,
                            title: track.title,
                            artist: track.artist,
                          },
                        }))
                      }
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-colors ${
                        selected
                          ? 'border-zinc-100 bg-white/10'
                          : 'border-white/10 bg-zinc-900/70 hover:border-white/25'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium text-zinc-100">
                          {track.title}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {track.mood}
                        </p>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-zinc-400">
                        {track.bpm} BPM
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {profile.music.mode !== 'upload' && (
              <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="input-track-title"
                    className="mb-1.5 block text-xs font-medium text-zinc-300"
                  >
                    Track Title
                  </label>
                  <input
                    id="input-track-title"
                    type="text"
                    maxLength={64}
                    value={profile.music.title}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        music: { ...prev.music, title: e.target.value },
                      }))
                    }
                    className="h-10 w-full rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="input-track-artist"
                    className="mb-1.5 block text-xs font-medium text-zinc-300"
                  >
                    Artist
                  </label>
                  <input
                    id="input-track-artist"
                    type="text"
                    maxLength={64}
                    value={profile.music.artist}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        music: { ...prev.music, artist: e.target.value },
                      }))
                    }
                    className="h-10 w-full rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <div>
                <span className="text-sm font-medium text-zinc-100">
                  Autoplay on Enter
                </span>
                <p className="text-xs text-zinc-400">
                  Starts music when a visitor clicks through splash
                </p>
              </div>
              <input
                type="checkbox"
                aria-label="Autoplay music on enter"
                checked={profile.music.autoplayOnEnter}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    music: { ...prev.music, autoplayOnEnter: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-zinc-100"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="range-music-volume" className="font-medium text-zinc-300">
                  Default Volume
                </label>
                <span className="font-mono tabular-nums text-zinc-400">
                  {Math.round(profile.music.volume * 100)}%
                </span>
              </div>
              <input
                id="range-music-volume"
                type="range"
                min={0}
                max={100}
                value={Math.round(profile.music.volume * 100)}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    music: { ...prev.music, volume: Number(e.target.value) / 100 },
                  }))
                }
                className="w-full accent-zinc-100"
              />
            </div>
          </div>
        )}

        {/* BACKDROP TAB */}
        {activeTab === 'backdrop' && (
          <div className="space-y-5">
            <div>
              <span className="mb-2 block text-xs font-medium text-zinc-300">
                Background Presets
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {BACKGROUND_PRESETS.map((preset) => {
                  const selected =
                    profile.background.mode === 'preset' &&
                    profile.background.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          background: {
                            ...prev.background,
                            mode: 'preset',
                            presetId: preset.id,
                          },
                        }))
                      }
                      className={`group overflow-hidden rounded-xl border text-left transition-colors ${
                        selected
                          ? 'border-zinc-100 bg-white/10'
                          : 'border-white/10 bg-zinc-900 hover:border-white/25'
                      }`}
                    >
                      <div
                        className="h-20 w-full bg-zinc-950"
                        style={
                          preset.gradient ? { background: preset.gradient } : undefined
                        }
                      >
                        {preset.imageUrl && (
                          <img
                            src={preset.imageUrl}
                            alt={preset.label}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="px-2.5 py-2 text-xs font-medium text-zinc-200">
                        {preset.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-white/10 pt-4">
              <label
                htmlFor="input-bg-url"
                className="block text-xs font-medium text-zinc-300"
              >
                Or Use Custom Image URL / Upload
              </label>
              <div className="flex gap-2">
                <input
                  id="input-bg-url"
                  type="url"
                  placeholder="https://example.com/wallpaper.jpg"
                  value={
                    profile.background.mode === 'url'
                      ? profile.background.customUrl
                      : ''
                  }
                  onChange={(e) => {
                    const clean = sanitizeMediaUrl(e.target.value);
                    onChange((prev) => ({
                      ...prev,
                      background: {
                        ...prev.background,
                        mode: clean ? 'url' : 'preset',
                        customUrl: clean,
                      },
                    }));
                  }}
                  className="h-10 flex-1 rounded-lg border border-white/12 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-white/40 focus:outline-none"
                />
                <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingKind === 'background' ? 'Uploading…' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      void handleImageUpload(e.target.files?.[0], 'background');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-4 border-t border-white/10 pt-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="range-bg-blur" className="font-medium text-zinc-300">
                    Background Blur
                  </label>
                  <span className="font-mono tabular-nums text-zinc-400">
                    {profile.background.blur}px
                  </span>
                </div>
                <input
                  id="range-bg-blur"
                  type="range"
                  min={0}
                  max={24}
                  value={profile.background.blur}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      background: { ...prev.background, blur: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-zinc-100"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="range-bg-dim" className="font-medium text-zinc-300">
                    Backdrop Dimness
                  </label>
                  <span className="font-mono tabular-nums text-zinc-400">
                    {Math.round(profile.background.dim * 100)}%
                  </span>
                </div>
                <input
                  id="range-bg-dim"
                  type="range"
                  min={0}
                  max={85}
                  value={Math.round(profile.background.dim * 100)}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      background: {
                        ...prev.background,
                        dim: Number(e.target.value) / 100,
                      },
                    }))
                  }
                  className="w-full accent-zinc-100"
                />
              </div>
            </div>
          </div>
        )}

        {/* STYLE & EFFECTS TAB */}
        {activeTab === 'effects' && (
          <div className="space-y-5">
            {/* Colors & Font Style */}
            <div className="space-y-4">
              <div>
                <span className="mb-2 block text-xs font-medium text-zinc-300">
                  Typography Font
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {FONT_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          effects: { ...prev.effects, fontStyle: opt.id },
                        }))
                      }
                      className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                        profile.effects.fontStyle === opt.id
                          ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                          : 'border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1.5 rounded-lg border border-white/10 bg-zinc-900/70 p-2.5 text-xs">
                  <span className="text-zinc-300">Title Color</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Title text color"
                      data-testid="input-title-color"
                      value={profile.effects.titleColor}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          effects: { ...prev.effects, titleColor: e.target.value },
                        }))
                      }
                      className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-[10px] text-zinc-400">
                      {profile.effects.titleColor}
                    </span>
                  </div>
                </label>

                <label className="flex flex-col gap-1.5 rounded-lg border border-white/10 bg-zinc-900/70 p-2.5 text-xs">
                  <span className="text-zinc-300">Bio Color</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Bio text color"
                      value={profile.effects.bioColor}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          effects: { ...prev.effects, bioColor: e.target.value },
                        }))
                      }
                      className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-[10px] text-zinc-400">
                      {profile.effects.bioColor}
                    </span>
                  </div>
                </label>

                <label className="flex flex-col gap-1.5 rounded-lg border border-white/10 bg-zinc-900/70 p-2.5 text-xs">
                  <span className="text-zinc-300">Subtle Color</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Secondary text color"
                      value={profile.effects.mutedColor}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          effects: { ...prev.effects, mutedColor: e.target.value },
                        }))
                      }
                      className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-[10px] text-zinc-400">
                      {profile.effects.mutedColor}
                    </span>
                  </div>
                </label>
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              <span className="mb-2 block text-xs font-medium text-zinc-300">
                Atmospheric Particle Effect
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {WEATHER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`weather-option-${opt.id}`}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        effects: { ...prev.effects, weather: opt.id },
                      }))
                    }
                    className={`h-9 rounded-lg border px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      profile.effects.weather === opt.id
                        ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                        : 'border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-zinc-300">
                Screen Overlay
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {OVERLAY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        effects: { ...prev.effects, overlay: opt.id },
                      }))
                    }
                    className={`h-9 rounded-lg border px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      profile.effects.overlay === opt.id
                        ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                        : 'border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-zinc-300">
                Display Name Effect
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {USERNAME_EFFECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        effects: {
                          ...prev.effects,
                          usernameEffect: opt.id,
                          usernameGlow: opt.id === 'glow',
                        },
                      }))
                    }
                    className={`h-9 rounded-lg border px-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      profile.effects.usernameEffect === opt.id
                        ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                        : 'border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bio Card Transparency & Tint */}
            <div className="space-y-4 border-t border-white/10 pt-4">
              <div>
                <span className="mb-2 block text-xs font-medium text-zinc-300">
                  Bio Box Style
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    data-testid="card-preset-transparent"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        effects: {
                          ...prev.effects,
                          cardOpacity: 0,
                          cardBlur: 0,
                          cardBorder: false,
                        },
                      }))
                    }
                    className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                      profile.effects.cardOpacity === 0
                        ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                        : 'border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    Transparent
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        effects: {
                          ...prev.effects,
                          cardOpacity: 0.45,
                          cardBlur: 16,
                          cardBorder: true,
                        },
                      }))
                    }
                    className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                      profile.effects.cardOpacity > 0 &&
                      profile.effects.cardOpacity < 0.7
                        ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                        : 'border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    Frosted Glass
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        effects: {
                          ...prev.effects,
                          cardOpacity: 0.82,
                          cardBlur: 20,
                          cardBorder: true,
                        },
                      }))
                    }
                    className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                      profile.effects.cardOpacity >= 0.7
                        ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                        : 'border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    Solid Dark
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-zinc-300">
                  Card Tint Color
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {CARD_COLOR_SWATCHES.map((swatch) => {
                    const active =
                      profile.effects.cardColor.toLowerCase() ===
                      swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            effects: { ...prev.effects, cardColor: swatch.hex },
                          }))
                        }
                        aria-label={`Set card tint ${swatch.label}`}
                        title={swatch.label}
                        className={`h-7 w-7 rounded-lg border transition-transform ${
                          active
                            ? 'scale-110 border-white ring-2 ring-white/40'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    );
                  })}
                  <label className="flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-2 text-xs text-zinc-300">
                    <span>Custom</span>
                    <input
                      type="color"
                      aria-label="Custom card tint color"
                      value={profile.effects.cardColor}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          effects: { ...prev.effects, cardColor: e.target.value },
                        }))
                      }
                      className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="range-card-opacity" className="font-medium text-zinc-300">
                    Card Background Opacity
                  </label>
                  <span className="font-mono tabular-nums text-zinc-400">
                    {Math.round(profile.effects.cardOpacity * 100)}%
                  </span>
                </div>
                <input
                  id="range-card-opacity"
                  type="range"
                  min={0}
                  max={95}
                  value={Math.round(profile.effects.cardOpacity * 100)}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      effects: {
                        ...prev.effects,
                        cardOpacity: Number(e.target.value) / 100,
                      },
                    }))
                  }
                  className="w-full accent-zinc-100"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="range-card-blur" className="font-medium text-zinc-300">
                    Card Glass Blur
                  </label>
                  <span className="font-mono tabular-nums text-zinc-400">
                    {profile.effects.cardBlur}px
                  </span>
                </div>
                <input
                  id="range-card-blur"
                  type="range"
                  min={0}
                  max={32}
                  value={profile.effects.cardBlur}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      effects: {
                        ...prev.effects,
                        cardBlur: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-zinc-100"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-white/10 pt-4">
              {(
                [
                  {
                    key: 'cardBorder',
                    label: 'Show Card Outline',
                    desc: 'Turn off for borderless floating bio text',
                  },
                  {
                    key: 'cardBorderGlow',
                    label: 'Accent Border Glow',
                    desc: 'Soft luminous aura around the bio card',
                  },
                  {
                    key: 'audioVisualizer',
                    label: 'Audio Visualizer Bars',
                    desc: 'Animated equalizer in the music player',
                  },
                  {
                    key: 'cardTilt',
                    label: '3D Card Tilt',
                    desc: 'Subtle perspective tilt following pointer',
                  },
                  {
                    key: 'cardSpotlight',
                    label: 'Card Light Glare',
                    desc: 'Interactive radial sheen that follows your cursor',
                  },
                  {
                    key: 'cursorTrail',
                    label: 'Cursor Sparkle Trail',
                    desc: 'Soft fading particles along mouse movement',
                  },
                  {
                    key: 'typewriterBio',
                    label: 'Typewriter Bio',
                    desc: 'Types and cycles through | separated bio phrases',
                  },
                ] as const
              ).map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-white/8 bg-zinc-900/50 px-3 py-2.5"
                >
                  <div>
                    <div className="text-sm font-medium text-zinc-100">
                      {toggle.label}
                    </div>
                    <div className="text-xs text-zinc-400">{toggle.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={profile.effects[toggle.key]}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        effects: {
                          ...prev.effects,
                          [toggle.key]: e.target.checked,
                        },
                      }))
                    }
                    className="h-4 w-4 accent-zinc-100"
                  />
                </label>
              ))}
            </div>

            <div className="border-t border-white/10 pt-4">
              <span className="mb-2 block text-xs font-medium text-zinc-300">
                Accent Color
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_SWATCHES.map((swatch) => {
                  const active =
                    profile.effects.accentColor.toLowerCase() ===
                    swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          effects: {
                            ...prev.effects,
                            accentColor: swatch.hex,
                          },
                        }))
                      }
                      aria-label={`Set accent color ${swatch.label}`}
                      title={swatch.label}
                      className={`h-8 w-8 rounded-lg border transition-transform ${
                        active
                          ? 'scale-110 border-white ring-2 ring-white/40'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
                <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-2 text-xs text-zinc-300">
                  <span>Custom</span>
                  <input
                    type="color"
                    aria-label="Custom accent color"
                    value={profile.effects.accentColor}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        effects: {
                          ...prev.effects,
                          accentColor: e.target.value,
                        },
                      }))
                    }
                    className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* EXTRAS / WIDGETS TAB */}
        {activeTab === 'widgets' && (
          <div className="space-y-6">
            {/* Live Activity Status */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-zinc-100">
                    Activity Status
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Show what you&apos;re currently doing under your name
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable activity status widget"
                  checked={profile.statusWidget.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      statusWidget: {
                        ...prev.statusWidget,
                        enabled: e.target.checked,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-zinc-100"
                />
              </div>

              <div className="flex gap-2">
                <select
                  aria-label="Activity icon"
                  value={profile.statusWidget.icon}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      statusWidget: {
                        ...prev.statusWidget,
                        icon: e.target.value as StatusIcon,
                      },
                    }))
                  }
                  className="h-10 rounded-lg border border-white/12 bg-zinc-900 px-2.5 text-xs text-zinc-100 focus:border-white/40 focus:outline-none"
                >
                  {Object.entries(STATUS_ICON_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label="Activity status message"
                  maxLength={64}
                  placeholder="e.g. Editing late-night visuals"
                  value={profile.statusWidget.text}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      statusWidget: {
                        ...prev.statusWidget,
                        text: e.target.value,
                      },
                    }))
                  }
                  className="h-10 flex-1 rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                />
              </div>
            </section>

            {/* Live Event Countdown */}
            <section className="space-y-3 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-zinc-100">
                    Release Countdown
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Live timer counting down to a drop, stream, or launch
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable countdown timer"
                  checked={profile.countdown.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      countdown: {
                        ...prev.countdown,
                        enabled: e.target.checked,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-zinc-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  aria-label="Countdown label"
                  maxLength={48}
                  placeholder="Event label (e.g. Next Drop)"
                  value={profile.countdown.label}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      countdown: {
                        ...prev.countdown,
                        label: e.target.value,
                      },
                    }))
                  }
                  className="h-10 rounded-lg border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
                />
                <input
                  type="datetime-local"
                  aria-label="Countdown target date and time"
                  value={isoToLocalDateTimeInput(profile.countdown.targetIso)}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChange((prev) => ({
                      ...prev,
                      countdown: {
                        ...prev.countdown,
                        targetIso: val ? new Date(val).toISOString() : '',
                      },
                    }));
                  }}
                  className="h-10 rounded-lg border border-white/12 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-white/40 focus:outline-none"
                />
              </div>
            </section>

            {/* 1-Click Copy Tags */}
            <section className="space-y-3 border-t border-white/10 pt-5">
              <div>
                <h3 className="font-display text-sm font-semibold text-zinc-100">
                  1-Click Copy Tags
                </h3>
                <p className="text-xs text-zinc-400">
                  Add CashApp, crypto addresses, or game IDs for visitors to copy
                </p>
              </div>

              <form onSubmit={handleAddCopyTag} className="space-y-2">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    aria-label="Copy tag label"
                    maxLength={32}
                    placeholder="Label (e.g. CashApp)"
                    value={newTagLabel}
                    onChange={(e) => setNewTagLabel(e.target.value)}
                    className="h-10 rounded-lg border border-white/12 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-white/40 focus:outline-none sm:w-32"
                  />
                  <input
                    type="text"
                    aria-label="Copy tag value"
                    maxLength={128}
                    placeholder="Value (e.g. $yourtag)"
                    value={newTagValue}
                    onChange={(e) => setNewTagValue(e.target.value)}
                    className="h-10 w-full shrink-0 rounded-lg border border-white/12 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-white/40 focus:outline-none sm:w-auto sm:flex-1"
                  />
                  <button
                    type="submit"
                    data-testid="add-copy-tag-button"
                    className="inline-flex h-10 items-center justify-center gap-1 rounded-lg bg-zinc-100 px-3 text-xs font-semibold text-zinc-950 hover:bg-white whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>
                {tagFormError && (
                  <p className="text-xs text-amber-300" role="alert">
                    {tagFormError}
                  </p>
                )}
              </form>

              {profile.copyTags.length > 0 && (
                <div className="space-y-1.5">
                  {profile.copyTags.map((tag) => (
                    <div
                      key={tag.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1 truncate text-xs">
                        <span className="font-medium text-zinc-200">{tag.label}: </span>
                        <span className="font-mono text-zinc-400">{tag.value}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            copyTags: prev.copyTags.filter((t) => t.id !== tag.id),
                          }))
                        }
                        aria-label={`Delete copy tag ${tag.label}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Visitor Vibe Reactions */}
            <section className="space-y-3 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-zinc-100">
                    Visitor Vibe Reactions
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Let visitors tap live reaction counters on your page
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable visitor vibe reactions"
                  data-testid="toggle-reactions"
                  checked={profile.reactionsEnabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      reactionsEnabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-zinc-100"
                />
              </div>

              {profile.reactionsEnabled && (
                <div className="grid grid-cols-2 gap-2">
                  {profile.reactions.map((reaction, idx) => (
                    <div
                      key={reaction.id}
                      className="flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-900/70 px-2.5 py-1.5"
                    >
                      <input
                        type="text"
                        aria-label={`Reaction ${idx + 1} label`}
                        maxLength={20}
                        value={reaction.label}
                        onChange={(e) => {
                          const val = e.target.value;
                          onChange((prev) => ({
                            ...prev,
                            reactions: prev.reactions.map((r) =>
                              r.id === reaction.id ? { ...r, label: val } : r,
                            ),
                          }));
                        }}
                        className="min-w-0 flex-1 bg-transparent text-xs text-zinc-100 focus:outline-none"
                      />
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-400">
                        {reaction.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Live Visitor Poll */}
            <section className="space-y-3 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-zinc-100">
                    Live Visitor Poll
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Ask visitors a quick question with instant vote results
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable live visitor poll"
                  data-testid="toggle-poll"
                  checked={profile.poll.enabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onChange((prev) => ({
                      ...prev,
                      poll: {
                        ...prev.poll,
                        enabled: checked,
                        options:
                          checked && prev.poll.options.length < 2
                            ? [
                                { id: createId('poll'), text: 'Option 1', votes: 0 },
                                { id: createId('poll'), text: 'Option 2', votes: 0 },
                              ]
                            : prev.poll.options,
                      },
                    }));
                  }}
                  className="h-4 w-4 accent-zinc-100"
                />
              </div>

              <input
                type="text"
                aria-label="Poll question"
                data-testid="input-poll-question"
                maxLength={80}
                placeholder="Ask your visitors a question..."
                value={profile.poll.question}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    poll: { ...prev.poll, question: e.target.value },
                  }))
                }
                className="h-10 w-full rounded-lg border border-white/12 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-white/40 focus:outline-none"
              />

              <div className="space-y-2">
                {profile.poll.options.map((opt, idx) => (
                  <div key={opt.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Poll option ${idx + 1}`}
                      maxLength={48}
                      placeholder={`Option ${idx + 1}`}
                      value={opt.text}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          poll: {
                            ...prev.poll,
                            options: prev.poll.options.map((o) =>
                              o.id === opt.id ? { ...o, text: val } : o,
                            ),
                          },
                        }));
                      }}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-white/12 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-white/40 focus:outline-none"
                    />
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-400">
                      {opt.votes}v
                    </span>
                    <button
                      type="button"
                      disabled={profile.poll.options.length <= 2}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          poll: {
                            ...prev.poll,
                            options: prev.poll.options.filter((o) => o.id !== opt.id),
                          },
                        }))
                      }
                      aria-label={`Remove option ${opt.text}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {profile.poll.options.length < 4 && (
                  <button
                    type="button"
                    data-testid="add-poll-option-button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        poll: {
                          ...prev.poll,
                          options: [
                            ...prev.poll.options,
                            {
                              id: createId('poll'),
                              text: `Option ${prev.poll.options.length + 1}`,
                              votes: 0,
                            },
                          ],
                        },
                      }))
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>Add Option</span>
                  </button>
                )}
              </div>
            </section>

            {/* Visitor Guestbook */}
            <section className="space-y-3 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-zinc-100">
                    Visitor Guestbook
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Let visitors leave short notes on your bio page
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable visitor guestbook"
                  checked={profile.guestbookEnabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      guestbookEnabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-zinc-100"
                />
              </div>

              {guestbookEntries.length > 0 && (
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-zinc-300">
                    Recent Notes ({guestbookEntries.length})
                  </span>
                  {guestbookEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-zinc-200">
                          {entry.author}
                        </p>
                        <p className="break-words text-xs text-zinc-400">
                          {entry.message}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteGuestbookEntry(entry.id)}
                        aria-label={`Delete note from ${entry.author}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </aside>
  );
}
