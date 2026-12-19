import { useMemo, useState } from "react";

/**
 * MusicApp — Spotify-style player for the SoundCloud playlist.
 * Rendered in two places with the same code: inside the 3D iMac (drei <Html>,
 * its own React root → plain props only) and as a fullscreen overlay.
 * Layout adapts with container queries (.ma is a size container).
 */
const fmt = (s) => {
  if (!s || Number.isNaN(s)) return "0:00";
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r < 10 ? "0" : ""}${r}`;
};
const art300 = (url) => url?.replace("-large", "-t300x300");

const Icon = ({ d, fill = false, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke={fill ? "none" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const I = {
  play: "M8 5v14l11-7z",
  pause: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z",
  prev: "M6 5h2v14H6zM20 5v14L9 12z",
  next: "M16 5h2v14h-2zM4 5v14l11-7z",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  vinyl: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  close: "M6 6l12 12M18 6L6 18",
  library: "M5 4v16M10 4v16M15 4l4 16",
};

const MusicApp = ({
  tracks, index, isPlaying, currentTime, duration, accent,
  onSelect, onPlayOnTurntable, onToggle, onNext, onPrev, onSeekFraction,
  onClose, variant = "screen",
}) => {
  const [q, setQ] = useState("");
  const current = tracks[index];
  const cover = art300(current?.artwork_url) || art300(tracks.find((t) => t.artwork_url)?.artwork_url);
  const totalMin = Math.round(tracks.reduce((a, t) => a + (t.duration || 0), 0) / 60000);

  const rows = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("tr");
    return tracks
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => !needle || `${t.title} ${t.user?.username || ""}`.toLocaleLowerCase("tr").includes(needle));
  }, [tracks, q]);

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div className="ma-host" style={{ "--acc": accent }}>
    <div className={`ma ma--${variant}`}>
      {/* Sidebar */}
      <aside className="ma__side">
        <div className="ma__brand"><Icon d={I.library} /> Kitaplık</div>
        <button type="button" className="ma__lib is-on">
          <span className="ma__lib-art">{cover ? <img src={cover} alt="" /> : null}</span>
          <span className="ma__lib-text"><strong>SoundCloud listem</strong><em>Çalma listesi · {tracks.length} parça</em></span>
        </button>
      </aside>

      {/* Main */}
      <main className="ma__main">
        {onClose && (
          <button type="button" className="ma__close" onClick={onClose} aria-label="Kapat (Esc)"><Icon d={I.close} /></button>
        )}
        <header className="ma__hero">
          <span className="ma__cover">{cover ? <img src={cover} alt="" /> : null}</span>
          <div className="ma__hero-text">
            <p className="ma__eyebrow">Çalma listesi</p>
            <h2 className="ma__title">Nuh Demir · SoundCloud</h2>
            <p className="ma__meta">{tracks.length} parça{totalMin ? ` · ${totalMin} dk` : ""}</p>
          </div>
        </header>

        <div className="ma__actions">
          <button type="button" className="ma__bigplay" onClick={onToggle} aria-label={isPlaying ? "Duraklat" : "Oynat"}>
            <Icon d={isPlaying ? I.pause : I.play} fill size={22} />
          </button>
          <button type="button" className="ma__vinyl" onClick={() => onPlayOnTurntable(index)} title="Pikapta çal">
            <Icon d={I.vinyl} /> Pikapta çal
          </button>
          <label className="ma__search">
            <Icon d={I.search} size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Listede ara" aria-label="Listede ara" />
          </label>
        </div>

        <div className="ma__table" role="list">
          <div className="ma__thead" aria-hidden="true"><span>#</span><span>Başlık</span><span /><span>Süre</span></div>
          {tracks.length === 0 && <p className="ma__empty">Liste SoundCloud'dan yükleniyor…</p>}
          {rows.map(({ t, i }) => {
            const on = i === index;
            return (
              <div key={t.id || i} role="listitem" className={`ma__row ${on ? "is-on" : ""}`} onDoubleClick={() => onSelect(i)}>
                <button type="button" className="ma__num" onClick={() => onSelect(i)} aria-label={`${t.title} çal`}>
                  {on && isPlaying ? <span className="ma__eq"><i /><i /><i /></span> : <span className="ma__n">{i + 1}</span>}
                  <span className="ma__hoverplay"><Icon d={I.play} fill size={14} /></span>
                </button>
                <button type="button" className="ma__song" onClick={() => onSelect(i)}>
                  <span className="ma__song-art">{t.artwork_url ? <img src={t.artwork_url} alt="" loading="lazy" /> : null}</span>
                  <span className="ma__song-text">
                    <strong>{t.title || "Yükleniyor…"}</strong>
                    <em>{t.user?.username || "Nuh Demir"}</em>
                  </span>
                </button>
                <button type="button" className="ma__rowvinyl" onClick={() => onPlayOnTurntable(i)} title="Pikapta çal" aria-label={`${t.title} pikapta çal`}>
                  <Icon d={I.vinyl} size={16} />
                </button>
                <span className="ma__dur">{t.duration ? fmt(t.duration / 1000) : ""}</span>
              </div>
            );
          })}
        </div>
      </main>

      {/* Now playing bar */}
      <footer className="ma__bar">
        <div className="ma__now">
          <span className="ma__now-art">{current?.artwork_url ? <img src={current.artwork_url} alt="" /> : null}</span>
          <span className="ma__now-text"><strong>{current?.title || "—"}</strong><em>{current?.user?.username || "Nuh Demir"}</em></span>
        </div>
        <div className="ma__ctrl">
          <div className="ma__btns">
            <button type="button" onClick={onPrev} aria-label="Önceki"><Icon d={I.prev} fill size={16} /></button>
            <button type="button" className="ma__play" onClick={onToggle} aria-label={isPlaying ? "Duraklat" : "Oynat"}><Icon d={isPlaying ? I.pause : I.play} fill size={16} /></button>
            <button type="button" onClick={onNext} aria-label="Sonraki"><Icon d={I.next} fill size={16} /></button>
          </div>
          <div className="ma__prog">
            <span>{fmt(currentTime)}</span>
            <button
              type="button"
              className="ma__track"
              aria-label="Parçada ilerle"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                onSeekFraction(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), true);
              }}
            >
              <span className="ma__fill" style={{ transform: `scaleX(${progress})` }} />
            </button>
            <span>{fmt(duration)}</span>
          </div>
        </div>
        <div className="ma__spacer" />
      </footer>
    </div>
    </div>
  );
};

export default MusicApp;
