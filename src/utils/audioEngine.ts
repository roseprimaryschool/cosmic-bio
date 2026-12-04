import { BUILTIN_TRACKS } from '../data/defaultProfile';
import type { BuiltinTrackId, MusicConfig } from '../types/bio';

interface TrackPreset {
  bpm: number;
  chords: number[][];
  bass: number[];
  cutoff: number;
  waveform: OscillatorType;
  pluck: boolean;
}

const TRACK_PRESETS: Record<BuiltinTrackId, TrackPreset> = {
  'midnight-rain': {
    bpm: 72,
    chords: [
      [220, 261.63, 329.63, 392.0],
      [174.61, 220, 261.63, 329.63],
      [130.81, 196.0, 246.94, 293.66],
      [164.81, 196.0, 246.94, 293.66],
    ],
    bass: [110, 87.31, 65.41, 82.41],
    cutoff: 820,
    waveform: 'triangle',
    pluck: true,
  },
  'obsidian-drift': {
    bpm: 64,
    chords: [
      [146.83, 174.61, 220.0, 261.63],
      [116.54, 146.83, 174.61, 220.0],
      [130.81, 164.81, 196.0, 246.94],
      [110.0, 146.83, 164.81, 220.0],
    ],
    bass: [73.42, 58.27, 65.41, 55.0],
    cutoff: 640,
    waveform: 'sawtooth',
    pluck: false,
  },
  'velvet-static': {
    bpm: 78,
    chords: [
      [196.0, 233.08, 293.66, 349.23],
      [155.56, 196.0, 233.08, 293.66],
      [130.81, 155.56, 196.0, 233.08],
      [146.83, 174.61, 220.0, 261.63],
    ],
    bass: [98.0, 77.78, 65.41, 73.42],
    cutoff: 920,
    waveform: 'sine',
    pluck: true,
  },
  'glass-horizon': {
    bpm: 84,
    chords: [
      [246.94, 293.66, 369.99, 440.0],
      [196.0, 246.94, 293.66, 369.99],
      [146.83, 220.0, 277.18, 329.63],
      [185.0, 220.0, 277.18, 329.63],
    ],
    bass: [123.47, 98.0, 73.42, 92.5],
    cutoff: 1100,
    waveform: 'triangle',
    pluck: true,
  },
};

export interface AudioPlaybackState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  error: string | null;
}

export class BioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private synthTimer: number | null = null;
  private progressTimer: number | null = null;
  private audioEl: HTMLAudioElement | null = null;

  private isPlaying = false;
  private currentTime = 0;
  private duration = 144;
  private stepIndex = 0;
  private config: MusicConfig;
  private onUpdate: (state: AudioPlaybackState) => void;
  private onTrackEnded?: () => void;

  constructor(
    initialConfig: MusicConfig,
    onUpdate: (state: AudioPlaybackState) => void,
    onTrackEnded?: () => void,
  ) {
    this.config = initialConfig;
    this.duration = this.getTrackDuration(initialConfig);
    this.onUpdate = onUpdate;
    this.onTrackEnded = onTrackEnded;
  }

  public static resolveTrackUrl(config: MusicConfig): string {
    if (config.mode === 'upload') {
      const track = config.playlist[config.activeTrackIndex] ?? config.playlist[0];
      return track?.url || config.customUrl || '';
    }
    if (config.mode === 'url') {
      return config.customUrl || '';
    }
    return '';
  }

  private shouldAutoAdvance(config: MusicConfig): boolean {
    if (config.cycleMode === 'loop-one') return false;
    return config.mode === 'upload' && config.playlist.length > 1;
  }

  private getTrackDuration(config: MusicConfig): number {
    if (config.mode === 'builtin') {
      const found = BUILTIN_TRACKS.find((t) => t.id === config.builtinTrackId);
      return found?.durationSeconds ?? 144;
    }
    return this.audioEl && Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
      ? this.audioEl.duration
      : 180;
  }

  private emit(error: string | null = null) {
    this.onUpdate({
      isPlaying: this.isPlaying,
      currentTime: this.currentTime,
      duration: this.duration,
      error,
    });
  }

  public updateConfig(next: MusicConfig) {
    const prevUrl = BioAudioEngine.resolveTrackUrl(this.config);
    const nextUrl = BioAudioEngine.resolveTrackUrl(next);
    const modeChanged = next.mode !== this.config.mode;
    const trackChanged =
      next.builtinTrackId !== this.config.builtinTrackId ||
      nextUrl !== prevUrl ||
      next.activeTrackIndex !== this.config.activeTrackIndex;

    this.config = next;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        next.volume * 0.35,
        this.ctx.currentTime,
        0.05,
      );
    }
    if (this.audioEl) {
      this.audioEl.volume = next.volume;
      this.audioEl.loop = !this.shouldAutoAdvance(next);
    }

    if (modeChanged || trackChanged) {
      const wasPlaying = this.isPlaying;
      this.stopAllEngines();
      this.currentTime = 0;
      this.stepIndex = 0;
      this.duration = this.getTrackDuration(next);
      if (wasPlaying) {
        void this.play();
      } else {
        this.emit();
      }
    }
  }

  public setVolume(volume: number) {
    this.config = { ...this.config, volume };
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        volume * 0.35,
        this.ctx.currentTime,
        0.04,
      );
    }
    if (this.audioEl) {
      this.audioEl.volume = volume;
    }
  }

  public seek(seconds: number) {
    const clamped = Math.max(0, Math.min(this.duration, seconds));
    this.currentTime = clamped;
    if (this.config.mode !== 'builtin' && this.audioEl) {
      this.audioEl.currentTime = clamped;
    }
    this.emit();
  }

  public async play(): Promise<void> {
    if (this.isPlaying) return;

    if (this.config.mode === 'builtin') {
      await this.startSynth();
      return;
    }

    const url = BioAudioEngine.resolveTrackUrl(this.config);
    if (!url) {
      this.emit(
        this.config.mode === 'upload'
          ? 'Add or upload songs in Music to play your playlist.'
          : 'Add an audio URL in the Music tab to play audio.',
      );
      return;
    }

    this.startHtmlAudio(url);
  }

  public pause(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    this.stopTimers();
    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
    this.emit();
  }

  public toggle(): Promise<void> {
    if (this.isPlaying) {
      this.pause();
      return Promise.resolve();
    }
    return this.play();
  }

  private async startSynth(): Promise<void> {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        this.isPlaying = true;
        this.startProgressTick();
        this.emit();
        return;
      }

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0;
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(
          this.config.volume * 0.35,
          this.ctx.currentTime,
          0.2,
        );
      }

      this.isPlaying = true;
      this.duration = this.getTrackDuration(this.config);

      const preset = TRACK_PRESETS[this.config.builtinTrackId] ?? TRACK_PRESETS['midnight-rain'];
      const beatMs = (60 / preset.bpm) * 1000;
      const barMs = beatMs * 4;

      this.triggerChord(preset, this.stepIndex % preset.chords.length);
      this.synthTimer = window.setInterval(() => {
        if (!this.isPlaying) return;
        this.stepIndex += 1;
        this.triggerChord(preset, this.stepIndex % preset.chords.length);
      }, barMs);

      this.startProgressTick();
      this.emit();
    } catch {
      this.isPlaying = false;
      this.emit('Browser blocked audio until interaction.');
    }
  }

  private triggerChord(preset: TrackPreset, index: number) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const barDuration = (60 / preset.bpm) * 4;
    const chord = preset.chords[index];
    const bassFreq = preset.bass[index];

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(preset.cutoff, now);
    filter.Q.value = 1.2;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.24, now + 0.45);
    env.gain.exponentialRampToValueAtTime(0.001, now + barDuration * 0.96);

    filter.connect(env);
    env.connect(this.masterGain);

    for (const freq of chord) {
      const osc = this.ctx.createOscillator();
      osc.type = preset.waveform;
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((Math.random() - 0.5) * 8, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + barDuration);
    }

    const bassOsc = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(bassFreq, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.exponentialRampToValueAtTime(0.32, now + 0.12);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + barDuration * 0.92);
    bassOsc.connect(bassGain);
    bassGain.connect(this.masterGain);
    bassOsc.start(now);
    bassOsc.stop(now + barDuration);

    if (preset.pluck) {
      const pluckTime = now + barDuration * 0.5;
      const pluckOsc = this.ctx.createOscillator();
      const pluckGain = this.ctx.createGain();
      pluckOsc.type = 'sine';
      pluckOsc.frequency.setValueAtTime(chord[chord.length - 1] * 2, pluckTime);
      pluckGain.gain.setValueAtTime(0.0001, pluckTime);
      pluckGain.gain.exponentialRampToValueAtTime(0.09, pluckTime + 0.03);
      pluckGain.gain.exponentialRampToValueAtTime(0.001, pluckTime + 1.2);
      pluckOsc.connect(pluckGain);
      pluckGain.connect(this.masterGain);
      pluckOsc.start(pluckTime);
      pluckOsc.stop(pluckTime + 1.3);
    }
  }

  private startHtmlAudio(url: string) {
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.addEventListener('loadedmetadata', () => {
        if (this.audioEl && Number.isFinite(this.audioEl.duration)) {
          this.duration = this.audioEl.duration;
          this.emit();
        }
      });
      this.audioEl.addEventListener('ended', () => {
        if (this.shouldAutoAdvance(this.config)) {
          this.onTrackEnded?.();
        }
      });
      this.audioEl.addEventListener('error', () => {
        this.isPlaying = false;
        this.stopTimers();
        this.emit('Could not load audio from this source.');
      });
    }

    this.audioEl.loop = !this.shouldAutoAdvance(this.config);
    const resolvedAbsolute = new URL(url, window.location.origin).href;
    if (this.audioEl.src !== resolvedAbsolute) {
      this.audioEl.src = url;
    }
    this.audioEl.volume = this.config.volume;
    this.audioEl.currentTime = this.currentTime;

    this.audioEl
      .play()
      .then(() => {
        this.isPlaying = true;
        this.startProgressTick();
        this.emit();
      })
      .catch(() => {
        this.isPlaying = false;
        this.emit('Unable to play this audio stream in browser.');
      });
  }

  private startProgressTick() {
    this.stopProgressTick();
    this.progressTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      if (this.config.mode !== 'builtin' && this.audioEl) {
        this.currentTime = this.audioEl.currentTime;
        if (Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0) {
          this.duration = this.audioEl.duration;
        }
      } else {
        this.currentTime += 0.25;
        if (this.currentTime >= this.duration) {
          this.currentTime = 0;
          if (this.config.cycleMode !== 'loop-one') {
            this.onTrackEnded?.();
          }
        }
      }
      this.emit();
    }, 250);
  }

  private stopProgressTick() {
    if (this.progressTimer !== null) {
      window.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private stopTimers() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    this.stopProgressTick();
  }

  private stopAllEngines() {
    this.isPlaying = false;
    this.stopTimers();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
  }

  public dispose() {
    this.stopAllEngines();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.audioEl = null;
  }
}
