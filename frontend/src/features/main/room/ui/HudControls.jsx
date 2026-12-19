import { useEffect, useState } from "react";
import { roomActions, useRoomStore } from "../application/roomStore.js";
import { VolumeIcon, MuteIcon } from "../../v3/icons/DoodleIcons.jsx";

const useClock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000 * 15);
    return () => clearInterval(id);
  }, []);
  return now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
};

const CameraIcon = ({ overview }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {overview
      ? <path d="M3.5 8.2L12 3.6l8.5 4.6-8.5 4.6zM3.5 8.2v7.6L12 20.4l8.5-4.6V8.2M12 12.8v7.6" />
      : <><circle cx="12" cy="7.5" r="3.2" /><path d="M5.5 20.2c.6-3.8 3.2-6 6.5-6s5.9 2.2 6.5 6" /></>}
  </svg>
);

/** Top-right cluster (Henry-style): live clock, SFX, camera mode. */
const HudControls = () => {
  const sfxOn = useRoomStore((s) => s.sfxOn);
  const camMode = useRoomStore((s) => s.camMode);
  const time = useClock();
  const overview = camMode === "overview";
  return (
    <div className="rm-ctrls">
      <span className="rm-ctrls__clock" aria-label={`Saat ${time}`}>{time}</span>
      <button type="button" className="rm-ctrls__btn" onClick={roomActions.toggleSfx} aria-pressed={sfxOn} aria-label={sfxOn ? "Oda seslerini kapat" : "Oda seslerini aç"} title="Oda sesleri">
        {sfxOn ? <VolumeIcon size={18} /> : <MuteIcon size={18} />}
      </button>
      <button type="button" className="rm-ctrls__btn" onClick={roomActions.toggleCamMode} aria-pressed={overview} aria-label={overview ? "Karakteri takip et" : "Genel bakış kamerası"} title="Kamera modu (C)">
        <CameraIcon overview={!overview} />
      </button>
    </div>
  );
};

export default HudControls;
