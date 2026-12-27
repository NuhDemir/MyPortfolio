import { useState, useRef, useEffect, useCallback } from "react";
import { PLAYLIST_SNAPSHOT } from "../data/playlist.js";

const SOUNDCLOUD_URL = "https://api.soundcloud.com/playlists/1863554286";
const WIDGET_SCRIPT = "https://w.soundcloud.com/player/api.js";

const STORAGE = Object.freeze({
  volume: "nd_sc_volume",
  muted: "nd_sc_muted",
  shuffle: "nd_sc_shuffle",
  repeat: "nd_sc_repeat",
  playlist: "nd_sc_playlist",
});

const readStorage = (key, fallback) => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const writeStorage = (key, val) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* ignore quota/privacy errors */
  }
};

/** Bilinen parçalar: yerel kapak görselleri ve henüz ayrıntısı gelmemiş kayıtlar için. */
const known = new Map(PLAYLIST_SNAPSHOT.map((sound) => [sound.id, sound]));
const withKnown = (sound) => {
  const local = known.get(sound?.id);
  return local ? { ...local, ...sound, title: sound.title || local.title, artwork_url: local.artwork_url } : sound;
};
const initialPlaylist = () => {
  const cached = readStorage(STORAGE.playlist, null);
  return Array.isArray(cached) && cached.length ? cached : PLAYLIST_SNAPSHOT;
};

const hiResArt = (url) =>
  url ? url.replace(/^http:\/\//i, "https://").replace(/-(large|t300x300|crop)\./, "-t500x500.") : "";

const loadSC = () => {
  if (typeof window === "undefined") return Promise.reject();
  return new Promise((resolve, reject) => {
    if (window.SC?.Widget) { resolve(window.SC); return; }

    const existingScript = document.querySelector(`script[src="${WIDGET_SCRIPT}"]`);
    if (existingScript) {
      let elapsed = 0;
      const checkSC = setInterval(() => {
        elapsed += 50;
        if (window.SC?.Widget) {
          clearInterval(checkSC);
          resolve(window.SC);
        } else if (elapsed > 8000) {
          clearInterval(checkSC);
          reject(new Error("SC widget script timeout"));
        }
      }, 50);
      return;
    }

    const s = document.createElement("script");
    s.src = WIDGET_SCRIPT;
    s.async = true;
    s.onload = () => setTimeout(() => (window.SC?.Widget ? resolve(window.SC) : reject()), 100);
    s.onerror = () => reject(new Error("SC widget load failed"));
    document.head.appendChild(s);
  });
};

export const buildSCUrl = () =>
  `https://w.soundcloud.com/player/?${new URLSearchParams({
    url: SOUNDCLOUD_URL,
    auto_play: "false",
    hide_related: "true",
    show_comments: "false",
    show_user: "true",
    visual: "false",
    buying: "false",
    sharing: "false",
    download: "false",
  })}`;

export const fmtTime = (t) => {
  if (isNaN(t) || t <= 0) return "0:00";
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
};

/**
 * Single Source of Truth for SoundCloud playback.
 * Supports persistent volume/mute/shuffle/repeat, buffering state,
 * optimistic index locking (prevents track/disc desync), Media Session API,
 * offline/timeout recovery, and ref-based high-frequency time access.
 */
export const useSoundCloudPlayer = (shouldLoad) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [track, setTrack] = useState(null);
  const [playlist, setPlaylist] = useState(initialPlaylist);
  const [index, setIndex] = useState(0);
  const [volume, setVolumeState] = useState(() => {
    const v = Number(readStorage(STORAGE.volume, 0.7));
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.7;
  });
  const [muted, setMutedState] = useState(() => Boolean(readStorage(STORAGE.muted, false)));
  const [shuffle, setShuffleState] = useState(() => Boolean(readStorage(STORAGE.shuffle, false)));
  const [repeat, setRepeatState] = useState(() => {
    const r = readStorage(STORAGE.repeat, "all");
    return r === "off" || r === "one" || r === "all" ? r : "all";
  });
  const [ready, setReady] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [direction, setDirection] = useState(0);

  const iframeRef = useRef(null);
  const widgetRef = useRef(null);
  const progRef = useRef(null);
  const timeRef = useRef(0);
  const durationRef = useRef(0);
  const playlistRef = useRef([]);
  const indexRef = useRef(0);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeat);
  const pendingSkipRef = useRef(null); // { index, at } — prevents stale widget callbacks from reverting chosen track
  const lastPositionPushRef = useRef(0);
  const queuedSkipRef = useRef(null); // oynatıcı yüklenmeden seçilen parça

  playlistRef.current = playlist;
  indexRef.current = index;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;

  const setDurationSafe = useCallback((sec) => {
    const clean = Number.isFinite(sec) && sec > 0 ? sec : 0;
    durationRef.current = clean;
    setDuration((prev) => (Math.abs(prev - clean) < 0.25 ? prev : clean));
  }, []);

  const setTimeSafe = useCallback((sec) => {
    const clean = Number.isFinite(sec) && sec >= 0 ? sec : 0;
    timeRef.current = clean;
    setCurrentTime(clean);
  }, []);

  const appendToPlaylist = useCallback((sound) => {
    if (!sound) return;
    setPlaylist((prev) => {
      sound = withKnown(sound);
      if (prev.some((s) => (sound.id != null && s.id === sound.id) || (sound.title && s.title === sound.title))) return prev;
      return [...prev, sound];
    });
  }, []);

  const loadPlaylist = useCallback((w) => {
    w.getSounds((sounds) => {
      if (!Array.isArray(sounds) || sounds.length === 0) return;
      const next = sounds.map(withKnown);
      setPlaylist(next);
      if (next.every((sound) => sound.title)) {
        writeStorage(STORAGE.playlist, next.map(({ id, title, permalink, permalink_url, genre, duration, artwork_url, user, release_date, display_date, playback_count, description }) => (
          { id, title, permalink, permalink_url, genre, duration, artwork_url, user: { username: user?.username }, release_date: release_date || display_date, playback_count, description: String(description ?? "").slice(0, 400) }
        )));
      }
    });
  }, []);

  const syncTrackFromIndex = useCallback((i) => {
    const list = playlistRef.current;
    const item = list[i];
    if (item) {
      setTrack(item);
      if (item.duration || item.full_duration) {
        setDurationSafe((item.duration || item.full_duration) / 1000);
      }
    }
  }, [setDurationSafe]);

  const refresh = useCallback((w) => {
    const lock = pendingSkipRef.current;
    const lockActive = lock && Date.now() - lock.at < 2400;

    w.getCurrentSoundIndex((i) => {
      if (typeof i !== "number") return;
      if (lockActive && i !== lock.index) return;
      if (lockActive && i === lock.index) pendingSkipRef.current = null;
      setIndex(i);
    });

    w.getCurrentSound((s) => {
      if (!s) return;
      if (lockActive) {
        const expected = playlistRef.current[lock.index];
        if (expected?.id != null && s.id != null && expected.id !== s.id) return;
      }
      setTrack(s);
      appendToPlaylist(s);
      if (s.duration || s.full_duration) {
        setDurationSafe((s.duration || s.full_duration) / 1000);
      } else {
        w.getDuration((d) => setDurationSafe((d || 0) / 1000));
      }
    });
  }, [appendToPlaylist, setDurationSafe]);

  const pickNextIndex = useCallback((dir = 1) => {
    const len = playlistRef.current.length;
    if (len <= 1) return 0;
    const cur = indexRef.current;
    if (shuffleRef.current) {
      let nextIdx = cur;
      for (let tries = 0; tries < 6 && nextIdx === cur; tries += 1) {
        nextIdx = Math.floor(Math.random() * len);
      }
      return nextIdx;
    }
    return ((cur + dir) % len + len) % len;
  }, []);

  const skip = useCallback((i, { autoPlay = true } = {}) => {
    const w = widgetRef.current;
    const len = playlistRef.current.length;
    const target = len > 0 ? ((i % len) + len) % len : Math.max(0, i);

    setDirection(target >= indexRef.current ? 1 : -1);
    pendingSkipRef.current = { index: target, at: Date.now() };
    setIndex(target);
    syncTrackFromIndex(target);
    setTimeSafe(0);
    setBuffering(true);

    if (!w) {
      queuedSkipRef.current = { index: target, autoPlay };
      return;
    }
    w.skip(target);
    if (autoPlay) {
      setTimeout(() => {
        if (widgetRef.current === w) w.play();
      }, 65);
    }
  }, [setTimeSafe, syncTrackFromIndex]);

  useEffect(() => {
    if (!shouldLoad) return undefined;

    let dead = false;
    setLoadError(false);

    const timeoutId = setTimeout(() => {
      if (!dead && !widgetRef.current) setLoadError(true);
    }, 11000);

    const init = async () => {
      try {
        const sc = await loadSC();
        if (dead || !iframeRef.current) return;
        const w = sc.Widget(iframeRef.current);
        widgetRef.current = w;

        const readyFallbackTimer = setTimeout(() => {
          if (!dead) {
            w.getSounds((sounds) => {
              if (!dead && (!Array.isArray(sounds) || sounds.length === 0)) setLoadError(true);
            });
          }
        }, 12000);

        w.bind(sc.Widget.Events.READY, () => {
          if (dead) return;
          clearTimeout(timeoutId);
          clearTimeout(readyFallbackTimer);
          setReady(true);
          setLoadError(false);
          w.getDuration((d) => setDurationSafe((d || 0) / 1000));
          w.getCurrentSound((s) => { if (s) { setTrack(s); appendToPlaylist(s); } });
          w.getCurrentSoundIndex((i) => { if (typeof i === "number") setIndex(i); });
          if (queuedSkipRef.current) {
            const queued = queuedSkipRef.current;
            queuedSkipRef.current = null;
            skip(queued.index, { autoPlay: queued.autoPlay });
          }
          setTimeout(() => !dead && loadPlaylist(w), 650);
          setTimeout(() => !dead && loadPlaylist(w), 1800);
        });

        w.bind(sc.Widget.Events.PLAY, () => {
          if (dead) return;
          setIsPlaying(true);
          setBuffering(false);
          refresh(w);
          setTimeout(() => !dead && loadPlaylist(w), 500);
        });

        w.bind(sc.Widget.Events.PAUSE, () => {
          if (!dead) {
            setIsPlaying(false);
            setBuffering(false);
          }
        });

        w.bind(sc.Widget.Events.PLAY_PROGRESS, (e) => {
          if (dead) return;
          const sec = (e?.currentPosition || 0) / 1000;
          setTimeSafe(sec);
          setBuffering(false);
          if (durationRef.current <= 0) {
            w.getDuration((d) => setDurationSafe((d || 0) / 1000));
          }
        });

        w.bind(sc.Widget.Events.FINISH, () => {
          if (dead) return;
          const rep = repeatRef.current;
          const len = playlistRef.current.length;
          if (rep === "one") {
            w.seekTo(0);
            setTimeSafe(0);
            w.play();
            return;
          }
          if (shuffleRef.current && len > 1) {
            skip(pickNextIndex(1));
            return;
          }
          if (rep === "off" && len > 0 && indexRef.current >= len - 1) {
            setIsPlaying(false);
            return;
          }
          if (rep === "all" && len > 0 && indexRef.current >= len - 1) {
            skip(0);
            return;
          }
          refresh(w);
          setTimeout(() => !dead && loadPlaylist(w), 400);
        });

        w.bind(sc.Widget.Events.ERROR, () => {
          if (!dead) setBuffering(false);
        });
      } catch {
        if (!dead) setLoadError(true);
      }
    };
    init();

    return () => {
      dead = true;
      clearTimeout(timeoutId);
    };
  }, [shouldLoad, reloadNonce, appendToPlaylist, loadPlaylist, pickNextIndex, refresh, setDurationSafe, setTimeSafe, skip]);

  useEffect(() => {
    if (widgetRef.current && ready) {
      widgetRef.current.setVolume((muted ? 0 : volume) * 100);
    }
  }, [muted, ready, volume]);

  useEffect(() => {
    if (!progRef.current || !duration) return;
    progRef.current.style.width = `${Math.min(100, Math.max(0, (currentTime / duration) * 100))}%`;
  }, [currentTime, duration]);

  const toggle = useCallback(() => {
    const w = widgetRef.current;
    if (!w) return;
    if (isPlaying) {
      w.pause();
    } else {
      setBuffering(true);
      w.play();
    }
  }, [isPlaying]);

  const next = useCallback(() => {
    if (!widgetRef.current) return;
    if (playlistRef.current.length > 0) {
      skip(pickNextIndex(1));
      return;
    }
    setDirection(1);
    setBuffering(true);
    widgetRef.current.next();
    refresh(widgetRef.current);
  }, [pickNextIndex, refresh, skip]);

  const prev = useCallback(() => {
    if (!widgetRef.current) return;
    if (timeRef.current > 4) {
      widgetRef.current.seekTo(0);
      setTimeSafe(0);
      return;
    }
    if (playlistRef.current.length > 0) {
      skip(pickNextIndex(-1));
      return;
    }
    setDirection(-1);
    setBuffering(true);
    widgetRef.current.prev();
    refresh(widgetRef.current);
  }, [pickNextIndex, refresh, setTimeSafe, skip]);

  const seekToSeconds = useCallback((sec, play = false) => {
    const w = widgetRef.current;
    const dur = durationRef.current;
    if (!w || !dur) return;
    const clamped = Math.max(0, Math.min(dur - 0.35, sec));
    setBuffering(true);
    w.seekTo(clamped * 1000);
    setTimeSafe(clamped);
    if (play && !isPlaying) w.play();
  }, [isPlaying, setTimeSafe]);

  const seek = useCallback((e) => {
    const dur = durationRef.current;
    if (!widgetRef.current || !dur) return;
    const r = e.currentTarget.getBoundingClientRect();
    const p = (e.clientX - r.left) / r.width;
    seekToSeconds(p * dur);
  }, [seekToSeconds]);

  const reloadPlaylist = useCallback(() => {
    if (widgetRef.current) loadPlaylist(widgetRef.current);
  }, [loadPlaylist]);

  const retryLoad = useCallback(() => {
    setLoadError(false);
    setReady(false);
    widgetRef.current = null;
    setReloadNonce((n) => n + 1);
  }, []);

  const handleVolumeChange = useCallback((val) => {
    const nextVol = Math.min(1, Math.max(0, Number(val)));
    setVolumeState(nextVol);
    writeStorage(STORAGE.volume, nextVol);
    if (muted && nextVol > 0) {
      setMutedState(false);
      writeStorage(STORAGE.muted, false);
    }
  }, [muted]);

  const setMuted = useCallback((valOrFn) => {
    setMutedState((prev) => {
      const nextMuted = typeof valOrFn === "function" ? valOrFn(prev) : Boolean(valOrFn);
      writeStorage(STORAGE.muted, nextMuted);
      return nextMuted;
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffleState((prev) => {
      const nextVal = !prev;
      writeStorage(STORAGE.shuffle, nextVal);
      return nextVal;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeatState((prev) => {
      const nextVal = prev === "off" ? "all" : prev === "all" ? "one" : "off";
      writeStorage(STORAGE.repeat, nextVal);
      return nextVal;
    });
  }, []);

  // OS Media Session API (lock screen, keyboard media keys, headphones)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return undefined;
    const ms = navigator.mediaSession;
    const active = track || playlist[index];
    if (active && typeof window.MediaMetadata === "function") {
      const art = hiResArt(active.artwork_url || active.user?.avatar_url);
      try {
        ms.metadata = new window.MediaMetadata({
          title: active.title || "SoundCloud",
          artist: active.user?.username || "Nuh Demir",
          album: "Nuh Demir — Diskografi",
          artwork: art ? [{ src: art, sizes: "500x500", type: "image/jpeg" }] : [],
        });
      } catch {
        /* ignore unsupported metadata fields */
      }
    }
    try {
      ms.playbackState = isPlaying ? "playing" : "paused";
    } catch {
      /* ignore */
    }
    return undefined;
  }, [track, playlist, index, isPlaying]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return undefined;
    const ms = navigator.mediaSession;
    const safeBind = (action, fn) => {
      try { ms.setActionHandler(action, fn); } catch { /* unsupported action */ }
    };
    safeBind("play", () => widgetRef.current?.play());
    safeBind("pause", () => widgetRef.current?.pause());
    safeBind("previoustrack", prev);
    safeBind("nexttrack", next);
    safeBind("seekbackward", (d) => seekToSeconds(timeRef.current - (d?.seekOffset || 10)));
    safeBind("seekforward", (d) => seekToSeconds(timeRef.current + (d?.seekOffset || 10)));
    safeBind("seekto", (d) => { if (typeof d?.seekTime === "number") seekToSeconds(d.seekTime); });
    return () => {
      ["play", "pause", "previoustrack", "nexttrack", "seekbackward", "seekforward", "seekto"].forEach((a) => safeBind(a, null));
    };
  }, [next, prev, seekToSeconds]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !duration) return;
    const now = Date.now();
    if (now - lastPositionPushRef.current < 1000) return;
    lastPositionPushRef.current = now;
    try {
      navigator.mediaSession.setPositionState?.({
        duration,
        playbackRate: 1,
        position: Math.min(duration, Math.max(0, currentTime)),
      });
    } catch {
      /* ignore */
    }
  }, [currentTime, duration]);

  return {
    // State
    isPlaying, currentTime, duration, track, playlist, index,
    volume, muted, shuffle, repeat, ready, buffering, loadError, reloadNonce, direction,
    // Refs
    iframeRef, widgetRef, progRef, timeRef, durationRef,
    // Controls
    toggle, next, prev, skip, seek, seekToSeconds, reloadPlaylist, retryLoad,
    setVolume: handleVolumeChange,
    setMuted,
    toggleShuffle,
    cycleRepeat,
    setDirection,
  };
};
