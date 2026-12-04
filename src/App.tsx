import { Check, Lock, Share2, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BioProfileView } from './components/BioProfileView';
import { CustomizerPanel } from './components/CustomizerPanel';
import { OwnerAuthModal } from './components/OwnerAuthModal';
import { BUILTIN_TRACKS, DEFAULT_PROFILE } from './data/defaultProfile';
import type { BioProfile, GuestbookEntry, MusicCycleMode } from './types/bio';
import { type AudioPlaybackState, BioAudioEngine } from './utils/audioEngine';
import { getNextPlaylistIndex, mergeProfile } from './utils/profileUtils';

interface AuthStatus {
  needsSetup: boolean;
  usesEnvPasscode: boolean;
  authenticated: boolean;
}

export default function App() {
  const [profile, setProfile] = useState<BioProfile>(DEFAULT_PROFILE);
  const [guestbookEntries, setGuestbookEntries] = useState<GuestbookEntry[]>([]);
  const [entered, setEntered] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  });

  // Owner auth token kept strictly in JS memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    needsSetup: true,
    usesEnvPasscode: false,
    authenticated: false,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [shareCopied, setShareCopied] = useState(false);
  const [votedPollOptionId, setVotedPollOptionId] = useState<string | null>(null);

  const [playback, setPlayback] = useState<AudioPlaybackState>({
    isPlaying: false,
    currentTime: 0,
    duration: 144,
    error: null,
  });

  const audioRef = useRef<BioAudioEngine | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const authTokenRef = useRef<string | null>(null);
  authTokenRef.current = authToken;

  const refreshAuthStatus = useCallback(async (token: string | null) => {
    try {
      const res = await fetch('/api/auth/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) return;
      const data = (await res.json()) as AuthStatus;
      setAuthStatus(data);
      if (token && !data.authenticated) {
        setAuthToken(null);
        setIsEditorOpen(false);
      }
    } catch {
      // ignore transient network check errors
    }
  }, []);

  // Load canonical server profile, guestbook, and auth status on mount
  useEffect(() => {
    let active = true;
    fetch('/api/profile')
      .then((res) => (res.ok ? res.json() : null))
      .then((serverData: Partial<BioProfile> | null) => {
        if (!active || !serverData) return;
        const merged = mergeProfile(serverData, DEFAULT_PROFILE);
        setProfile(merged);
        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1' || !merged.enterSplash.enabled) {
          setEntered(true);
        }
      })
      .catch(() => {
        // fallback to default profile
      });

    fetch('/api/guestbook')
      .then((res) => (res.ok ? res.json() : null))
      .then((entries: GuestbookEntry[] | null) => {
        if (active && Array.isArray(entries)) {
          setGuestbookEntries(entries);
        }
      })
      .catch(() => {
        // non-critical
      });

    void refreshAuthStatus(null);
    return () => {
      active = false;
    };
  }, [refreshAuthStatus]);

  // Persist owner edits via authenticated PUT /api/profile
  const updateProfile = useCallback((updater: (prev: BioProfile) => BioProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      const token = authTokenRef.current;
      if (!token) return prev;

      setSaveStatus('saving');
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        fetch('/api/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(next),
        })
          .then((res) => {
            if (res.status === 401) {
              setAuthToken(null);
              setIsEditorOpen(false);
              setSaveStatus('error');
              return;
            }
            setSaveStatus(res.ok ? 'saved' : 'error');
          })
          .catch(() => {
            setSaveStatus('error');
          });
      }, 280);
      return next;
    });
  }, []);

  const handleStepTrack = useCallback((delta: number) => {
    setProfile((prev) => {
      if (prev.music.mode === 'upload' && prev.music.playlist.length > 1) {
        const len = prev.music.playlist.length;
        const nextIdx = getNextPlaylistIndex(
          len,
          prev.music.activeTrackIndex,
          delta,
          prev.music.cycleMode,
        );
        const nextTrack = prev.music.playlist[nextIdx];
        const nextProfile: BioProfile = {
          ...prev,
          music: {
            ...prev.music,
            activeTrackIndex: nextIdx,
            customUrl: nextTrack.url,
            title: nextTrack.title,
            artist: nextTrack.artist,
          },
        };
        if (authTokenRef.current) {
          setTimeout(() => updateProfile(() => nextProfile), 0);
        }
        return nextProfile;
      }

      if (prev.music.mode === 'builtin') {
        const idx = BUILTIN_TRACKS.findIndex((t) => t.id === prev.music.builtinTrackId);
        const nextIdx = getNextPlaylistIndex(
          BUILTIN_TRACKS.length,
          idx === -1 ? 0 : idx,
          delta,
          prev.music.cycleMode,
        );
        const nextTrack = BUILTIN_TRACKS[nextIdx];
        const nextProfile: BioProfile = {
          ...prev,
          music: {
            ...prev.music,
            mode: 'builtin',
            builtinTrackId: nextTrack.id,
            title: nextTrack.title,
            artist: nextTrack.artist,
          },
        };
        if (authTokenRef.current) {
          setTimeout(() => updateProfile(() => nextProfile), 0);
        }
        return nextProfile;
      }
      return prev;
    });
  }, [updateProfile]);

  const handleSelectTrack = useCallback(
    (index: number) => {
      setProfile((prev) => {
        if (prev.music.mode !== 'upload' || prev.music.playlist.length === 0) {
          return prev;
        }
        const safeIdx = Math.max(0, Math.min(prev.music.playlist.length - 1, index));
        const nextTrack = prev.music.playlist[safeIdx];
        const nextProfile: BioProfile = {
          ...prev,
          music: {
            ...prev.music,
            activeTrackIndex: safeIdx,
            customUrl: nextTrack.url,
            title: nextTrack.title,
            artist: nextTrack.artist,
          },
        };
        if (authTokenRef.current) {
          setTimeout(() => updateProfile(() => nextProfile), 0);
        }
        return nextProfile;
      });
    },
    [updateProfile],
  );

  const handleCycleModeChange = useCallback(
    (cycleMode: MusicCycleMode) => {
      setProfile((prev) => {
        const nextProfile: BioProfile = {
          ...prev,
          music: { ...prev.music, cycleMode },
        };
        if (authTokenRef.current) {
          setTimeout(() => updateProfile(() => nextProfile), 0);
        }
        return nextProfile;
      });
    },
    [updateProfile],
  );

  // Initialize and dispose Web Audio / HTMLAudio engine
  useEffect(() => {
    const engine = new BioAudioEngine(
      profile.music,
      (nextState) => {
        setPlayback(nextState);
      },
      () => handleStepTrack(1),
    );
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Propagate music config updates to audio engine
  useEffect(() => {
    audioRef.current?.updateConfig(profile.music);
  }, [profile.music]);

  const handleEnter = () => {
    setEntered(true);
    if (profile.music.enabled && profile.music.autoplayOnEnter) {
      void audioRef.current?.play();
    }
    fetch('/api/profile/view', { method: 'POST' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { viewsCount?: number } | null) => {
        if (data && typeof data.viewsCount === 'number') {
          setProfile((prev) => ({ ...prev, viewsCount: data.viewsCount! }));
        }
      })
      .catch(() => {
        // non-critical
      });
  };

  const handleTrackLinkClick = (linkId: string) => {
    setProfile((prev) => ({
      ...prev,
      siteLinks: prev.siteLinks.map((l) =>
        l.id === linkId ? { ...l, clicks: (l.clicks ?? 0) + 1 } : l,
      ),
    }));
    fetch('/api/profile/click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ linkId }),
    }).catch(() => {
      // non-critical
    });
  };

  const handleReact = (reactionId: string) => {
    setProfile((prev) => ({
      ...prev,
      reactions: prev.reactions.map((r) =>
        r.id === reactionId ? { ...r, count: r.count + 1 } : r,
      ),
    }));
    fetch('/api/profile/react', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reactionId }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { reactions?: BioProfile['reactions'] } | null) => {
        if (data && Array.isArray(data.reactions)) {
          setProfile((prev) => ({ ...prev, reactions: data.reactions! }));
        }
      })
      .catch(() => {
        // non-critical
      });
  };

  const handleVotePoll = async (optionId: string): Promise<void> => {
    try {
      const res = await fetch('/api/profile/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { poll?: BioProfile['poll'] };
      setVotedPollOptionId(optionId);
      if (data.poll) {
        setProfile((prev) => ({ ...prev, poll: data.poll! }));
      }
    } catch {
      // non-critical
    }
  };

  const handleAddGuestbookEntry = async (
    author: string,
    message: string,
  ): Promise<string | null> => {
    try {
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author, message }),
      });
      const data = (await res.json()) as GuestbookEntry & { error?: string };
      if (!res.ok) {
        return data.error || 'Could not post note.';
      }
      setGuestbookEntries((prev) => [data, ...prev].slice(0, 50));
      return null;
    } catch {
      return 'Network error while posting note.';
    }
  };

  const handleDeleteGuestbookEntry = async (entryId: string): Promise<void> => {
    const token = authTokenRef.current;
    if (!token) return;
    try {
      const res = await fetch(`/api/guestbook/${encodeURIComponent(entryId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setGuestbookEntries((prev) => prev.filter((e) => e.id !== entryId));
      }
    } catch {
      // ignore transient error
    }
  };

  const handleReset = () => {
    const token = authTokenRef.current;
    if (!token) return;
    fetch('/api/profile/reset', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((resetData: BioProfile | null) => {
        setProfile(resetData ? mergeProfile(resetData, DEFAULT_PROFILE) : DEFAULT_PROFILE);
        setSaveStatus('saved');
      })
      .catch(() => {
        setSaveStatus('error');
      });
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      // ignore clipboard restrictions
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1800);
  };

  const handleOwnerButtonClick = async () => {
    if (authToken) {
      setIsEditorOpen((open) => !open);
      return;
    }
    await refreshAuthStatus(null);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = (token: string) => {
    setAuthToken(token);
    setAuthStatus((prev) => ({
      ...prev,
      needsSetup: false,
      authenticated: true,
    }));
    setAuthModalOpen(false);
    setEntered(true);
    setIsEditorOpen(true);
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setIsEditorOpen(false);
    setAuthStatus((prev) => ({ ...prev, authenticated: false }));
  };

  return (
    <div className="flex min-h-dvh w-full bg-zinc-950 text-zinc-100">
      <div className="relative flex-1 overflow-y-auto">
        {/* Top-Right Compact Controls */}
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 sm:top-5 sm:right-5">
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Copy bio page link"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-zinc-950/75 px-3.5 text-xs font-medium text-zinc-200 backdrop-blur-md transition-colors hover:border-white/30 hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            {shareCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Share</span>
              </>
            )}
          </button>

          {authToken ? (
            <button
              type="button"
              onClick={() => void handleOwnerButtonClick()}
              data-testid="toggle-customizer"
              aria-expanded={isEditorOpen}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-zinc-100 px-3.5 text-xs font-semibold text-zinc-950 shadow-lg transition-colors hover:bg-white whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEditorOpen ? 'Close' : 'Customize'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleOwnerButtonClick()}
              data-testid="owner-access-button"
              aria-label="Owner sign in to customize"
              title="Owner sign in"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-zinc-950/65 text-zinc-300 backdrop-blur-md transition-colors hover:border-white/30 hover:bg-zinc-900 hover:text-white"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <BioProfileView
          profile={profile}
          entered={entered}
          onEnter={handleEnter}
          playback={playback}
          onTogglePlay={() => void audioRef.current?.toggle()}
          onSeek={(sec) => audioRef.current?.seek(sec)}
          onVolumeChange={(vol) => {
            audioRef.current?.setVolume(vol);
            if (authToken) {
              updateProfile((prev) => ({
                ...prev,
                music: { ...prev.music, volume: vol },
              }));
            } else {
              setProfile((prev) => ({
                ...prev,
                music: { ...prev.music, volume: vol },
              }));
            }
          }}
          onPrevTrack={() => handleStepTrack(-1)}
          onNextTrack={() => handleStepTrack(1)}
          onSelectTrack={handleSelectTrack}
          onCycleModeChange={handleCycleModeChange}
          onTrackLinkClick={handleTrackLinkClick}
          onReact={handleReact}
          onVotePoll={handleVotePoll}
          votedPollOptionId={votedPollOptionId}
          guestbookEntries={guestbookEntries}
          onAddGuestbookEntry={handleAddGuestbookEntry}
          onDeleteGuestbookEntry={handleDeleteGuestbookEntry}
          isOwnerAuthenticated={Boolean(authToken)}
          isEditorOpen={isEditorOpen}
        />
      </div>

      {isEditorOpen && authToken && (
        <CustomizerPanel
          profile={profile}
          authToken={authToken}
          guestbookEntries={guestbookEntries}
          onDeleteGuestbookEntry={handleDeleteGuestbookEntry}
          onChange={updateProfile}
          onReset={handleReset}
          onClose={() => setIsEditorOpen(false)}
          onSignOut={handleSignOut}
          onPreviewSplash={() => {
            setIsEditorOpen(false);
            setEntered(false);
            audioRef.current?.pause();
          }}
          saveStatus={saveStatus}
        />
      )}

      <OwnerAuthModal
        open={authModalOpen}
        needsSetup={authStatus.needsSetup}
        usesEnvPasscode={authStatus.usesEnvPasscode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
