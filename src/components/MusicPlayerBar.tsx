import {
  Disc3,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import type { MusicConfig, MusicCycleMode } from '../types/bio';
import type { AudioPlaybackState } from '../utils/audioEngine';
import { formatAudioTime } from '../utils/profileUtils';

interface MusicPlayerBarProps {
  music: MusicConfig;
  playback: AudioPlaybackState;
  accentColor: string;
  titleColor?: string;
  mutedColor?: string;
  showVisualizer: boolean;
  transparentCard: boolean;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onPrevTrack?: () => void;
  onNextTrack?: () => void;
  onSelectTrack?: (index: number) => void;
  onCycleModeChange?: (mode: MusicCycleMode) => void;
}

const CYCLE_ORDER: MusicCycleMode[] = ['cycle', 'shuffle', 'loop-one'];

export function MusicPlayerBar({
  music,
  playback,
  accentColor,
  titleColor = '#f4f4f5',
  mutedColor = '#a1a1aa',
  showVisualizer,
  transparentCard,
  onTogglePlay,
  onSeek,
  onVolumeChange,
  onPrevTrack,
  onNextTrack,
  onSelectTrack,
  onCycleModeChange,
}: MusicPlayerBarProps) {
  const [queueOpen, setQueueOpen] = useState(false);

  if (!music.enabled) return null;

  const progressPct =
    playback.duration > 0
      ? Math.min(100, Math.max(0, (playback.currentTime / playback.duration) * 100))
      : 0;

  const activeUploadTrack =
    music.mode === 'upload' && music.playlist.length > 0
      ? (music.playlist[music.activeTrackIndex] ?? music.playlist[0])
      : null;

  const hasUploadSource = Boolean(activeUploadTrack?.url || music.customUrl);
  const missingCustomSource =
    (music.mode === 'upload' && !hasUploadSource) ||
    (music.mode === 'url' && !music.customUrl);

  const trackTitle = missingCustomSource
    ? music.mode === 'upload'
      ? 'No songs in playlist yet'
      : 'No audio URL added'
    : activeUploadTrack
      ? activeUploadTrack.title || 'Untitled Track'
      : music.title || 'Untitled Track';

  const trackArtist = missingCustomSource
    ? music.mode === 'upload'
      ? 'Upload files or add URLs in Music'
      : 'Paste an audio URL in Music'
    : activeUploadTrack
      ? activeUploadTrack.artist || 'Playlist Track'
      : music.artist || 'Unknown Artist';

  const hasMultiPlaylist = music.mode === 'upload' && music.playlist.length > 1;
  const canStepTracks =
    Boolean(onPrevTrack && onNextTrack) &&
    (music.mode === 'builtin' || hasMultiPlaylist);

  const cycleMode = music.cycleMode ?? 'cycle';
  const nextCycleMode =
    CYCLE_ORDER[(CYCLE_ORDER.indexOf(cycleMode) + 1) % CYCLE_ORDER.length];

  const cycleLabel =
    cycleMode === 'shuffle'
      ? 'Shuffle playlist'
      : cycleMode === 'loop-one'
        ? 'Loop single track'
        : 'Cycle playlist';

  return (
    <section
      aria-label="Audio player"
      className={`rounded-xl border px-4 py-3.5 transition-colors ${
        transparentCard
          ? 'border-white/15 bg-black/25 backdrop-blur-sm'
          : 'border-white/10 bg-black/35'
      }`}
    >
      <div className="flex items-center gap-3.5">
        <div
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-zinc-900/90"
          aria-hidden="true"
        >
          <Disc3
            className={`h-5 w-5 text-zinc-200 ${playback.isPlaying ? 'animate-spin' : ''}`}
            style={{
              animationDuration: '4s',
              color: playback.isPlaying ? accentColor : undefined,
            }}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p
              className="truncate text-sm font-medium"
              style={{ color: titleColor }}
              data-testid="music-track-title"
            >
              {trackTitle}
            </p>
            {hasMultiPlaylist && (
              <span
                className="shrink-0 font-mono text-[10px] tabular-nums opacity-80"
                style={{ color: mutedColor }}
                data-testid="music-playlist-counter"
              >
                {music.activeTrackIndex + 1}/{music.playlist.length}
              </span>
            )}
            {showVisualizer && playback.isPlaying && (
              <div className="flex h-3.5 shrink-0 items-end gap-[2px]" aria-hidden="true">
                {[0, 0.2, 0.4, 0.15].map((delay, idx) => (
                  <span
                    key={idx}
                    className="eq-bar w-[2px] rounded-full"
                    style={{
                      height: '100%',
                      backgroundColor: accentColor,
                      animationDelay: `${delay}s`,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
          <p className="truncate text-xs" style={{ color: mutedColor }}>
            {trackArtist}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {canStepTracks && (
            <button
              type="button"
              onClick={onPrevTrack}
              aria-label="Previous track"
              data-testid="music-prev-track"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <SkipBack className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={playback.isPlaying ? 'Pause music' : 'Play music'}
            data-testid="music-play-toggle"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-zinc-100 transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {playback.isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-[1px]" />
            )}
          </button>

          {canStepTracks && (
            <button
              type="button"
              onClick={onNextTrack}
              aria-label="Next track"
              data-testid="music-next-track"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <span
          className="shrink-0 font-mono text-[11px] tabular-nums"
          style={{ color: mutedColor }}
        >
          {formatAudioTime(playback.currentTime)} / {formatAudioTime(playback.duration)}
        </span>
        <div className="relative flex-1">
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(playback.duration))}
            value={Math.floor(playback.currentTime)}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Seek track position"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-zinc-100"
            style={{
              background: `linear-gradient(to right, ${accentColor} ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
            }}
          />
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {canStepTracks && onCycleModeChange && (
            <button
              type="button"
              onClick={() => onCycleModeChange(nextCycleMode)}
              aria-label={cycleLabel}
              title={cycleLabel}
              data-testid="music-cycle-toggle"
              className="flex h-7 w-7 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100"
              style={cycleMode !== 'cycle' ? { color: accentColor } : undefined}
            >
              {cycleMode === 'shuffle' ? (
                <Shuffle className="h-3.5 w-3.5" />
              ) : cycleMode === 'loop-one' ? (
                <Repeat1 className="h-3.5 w-3.5" />
              ) : (
                <Repeat className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          {hasMultiPlaylist && onSelectTrack && (
            <button
              type="button"
              onClick={() => setQueueOpen((o) => !o)}
              aria-label="Toggle playlist queue"
              aria-expanded={queueOpen}
              data-testid="music-queue-toggle"
              className="flex h-7 w-7 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100"
              style={queueOpen ? { color: accentColor } : undefined}
            >
              <ListMusic className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onVolumeChange(music.volume > 0 ? 0 : 0.65)}
            aria-label={music.volume === 0 ? 'Unmute audio' : 'Mute audio'}
            className="flex h-7 w-7 items-center justify-center rounded text-zinc-400 transition-colors hover:text-zinc-100"
          >
            {music.volume === 0 ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(music.volume * 100)}
            onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
            aria-label="Audio volume"
            className="h-1 w-12 cursor-pointer appearance-none rounded-full bg-white/15 accent-zinc-200 sm:w-16"
          />
        </div>
      </div>

      {hasMultiPlaylist && queueOpen && onSelectTrack && (
        <div
          data-testid="music-queue-drawer"
          className="mt-3 border-t border-white/10 pt-2.5 space-y-1 max-h-36 overflow-y-auto bio-scroll"
        >
          {music.playlist.map((track, idx) => {
            const active = idx === music.activeTrackIndex;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectTrack(idx)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  active ? 'bg-white/12' : 'hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="w-5 shrink-0 font-mono text-[10px] tabular-nums"
                    style={{ color: active ? accentColor : mutedColor }}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span
                    className="truncate font-medium"
                    style={{ color: active ? titleColor : mutedColor }}
                  >
                    {track.title}
                  </span>
                </div>
                {track.artist && (
                  <span className="truncate text-[11px] shrink-0 max-w-[110px]" style={{ color: mutedColor }}>
                    {track.artist}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {playback.error && (
        <p className="mt-2 text-xs text-amber-300" role="status">
          {playback.error}
        </p>
      )}
    </section>
  );
}
