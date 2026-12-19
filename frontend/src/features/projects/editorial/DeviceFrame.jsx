import { useEffect, useRef, useState } from "react";

const Dots = () => <span className="px-frame__dots" aria-hidden="true"><i /><i /><i /></span>;

/**
 * DeviceFrame — presents a cover inside the project's own medium: a browser
 * window, a phone, a tablet or a terminal. Video plays muted in view (falls
 * back to the image if it fails), never steals focus.
 */
const DeviceFrame = ({ frame = "browser", src, video, alt = "", host = "", focus = "50% 20%", playing = true, eager = false, className = "", children }) => {
  const [videoOk, setVideoOk] = useState(Boolean(video));
  const vRef = useRef(null);
  useEffect(() => { setVideoOk(Boolean(video)); }, [video]);
  useEffect(() => {
    const v = vRef.current;
    if (!v) return;
    if (playing) v.play().catch(() => {});
    else v.pause();
  }, [playing, videoOk]);

  const media = (
    <span className="px-frame__screen">
      {src ? <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} style={{ objectPosition: focus }} /> : <span className="px-frame__blank" />}
      {video && videoOk && (
        <video ref={vRef} src={video} poster={src} muted loop playsInline preload="metadata" onError={() => setVideoOk(false)} aria-hidden="true" />
      )}
      {children}
    </span>
  );

  return (
    <span className={`px-frame px-frame--${frame} ${className}`}>
      {frame === "browser" && (
        <span className="px-frame__bar" aria-hidden="true">
          <Dots />
          <span className="px-frame__url">{host || "localhost"}</span>
        </span>
      )}
      {frame === "terminal" && (
        <span className="px-frame__bar" aria-hidden="true">
          <Dots />
          <span className="px-frame__url">~/{host || "api"} — zsh</span>
        </span>
      )}
      {frame === "phone" && <span className="px-frame__notch" aria-hidden="true" />}
      {media}
    </span>
  );
};

export default DeviceFrame;
