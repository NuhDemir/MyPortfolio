import { useEffect, useMemo, useRef } from "react";
import { PianoSynth, PIANO_KEYS } from "../../application/pianoSynth.js";
import { roomActions, useRoomStore } from "../../application/roomStore.js";
import PanelShell from "./PanelShell.jsx";

/**
 * Playable piano. Owns the keyboard while open (A…; row), ducks the
 * SoundCloud music through the AudioPort, and mirrors notes to the 3D keys.
 */
const PianoPanel = ({ ctx, onClose }) => {
  const synth = useRef(null);
  const pressed = useRoomStore((s) => s.pianoNotes);
  const byKey = useMemo(() => Object.fromEntries(PIANO_KEYS.map((k) => [k.key, k.midi])), []);

  const play = (midi) => {
    if (!synth.current) synth.current = new PianoSynth();
    ctx.commands.duck();
    synth.current.noteOn(midi);
    roomActions.pressNote(midi, true);
  };
  const stop = (midi) => {
    synth.current?.noteOff(midi);
    roomActions.pressNote(midi, false);
  };

  useEffect(() => {
    const held = new Set();
    const down = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const midi = byKey[e.key.toLowerCase()];
      if (midi == null) return;
      e.preventDefault();
      e.stopPropagation();
      held.add(midi);
      play(midi);
    };
    const up = (e) => {
      const midi = byKey[e.key.toLowerCase()];
      if (midi == null || !held.has(midi)) return;
      held.delete(midi);
      stop(midi);
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    const s = synth;
    const commands = ctx.commands;
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      held.forEach((m) => roomActions.pressNote(m, false));
      s.current?.dispose();
      s.current = null;
      commands.unduck();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [byKey]);

  const whites = PIANO_KEYS.filter((k) => !k.black);

  return (
    <PanelShell title="Piyano" subtitle="Klavyenle (A–;) ya da dokunarak çal · müzik otomatik kısılır" onClose={onClose} reduced={ctx.reduced} wide>
      <div className="rm-piano" role="group" aria-label="Piyano tuşları">
        {PIANO_KEYS.map((k) => {
          const whiteIndex = whites.findIndex((w) => w.midi === k.midi);
          const leftIndex = k.black ? whites.findIndex((w) => w.midi === k.midi - 1) + 1 : whiteIndex;
          return (
            <button
              key={k.midi}
              type="button"
              className={`rm-key ${k.black ? "rm-key--black" : ""} ${pressed[k.midi] ? "is-down" : ""}`}
              style={{ "--i": leftIndex }}
              aria-label={`${k.name} (${k.key.toUpperCase()})`}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); play(k.midi); }}
              onPointerUp={() => stop(k.midi)}
              onPointerCancel={() => stop(k.midi)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(k.midi); setTimeout(() => stop(k.midi), 260); } }}
            >
              <span className="rm-key__hint" aria-hidden="true">{k.key.toUpperCase()}</span>
            </button>
          );
        })}
      </div>
      <p className="rm-hint-text">İpucu: <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd><kbd>G</kbd> beyaz tuşlar, <kbd>W</kbd><kbd>E</kbd><kbd>T</kbd><kbd>Y</kbd><kbd>U</kbd> siyah tuşlar.</p>
    </PanelShell>
  );
};

export default PianoPanel;
