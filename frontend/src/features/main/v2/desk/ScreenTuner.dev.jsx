import { useEffect } from "react";
import { useControls, button, folder } from "leva";
import { SCREEN_TUNE } from "./layout.js";
import { screenTune } from "./screenTune.js";

/**
 * DEV ONLY — Leva panel for placing the iMac screen by hand.
 * Switch to the "Ekran" view, drag the sliders, press "Değerleri kopyala"
 * and paste the JSON into SCREEN_TUNE (layout.js).
 */
const ScreenTuner = ({ onRequestScreenView }) => {
  const values = useControls("iMac ekranı", {
    "Ekran görünümüne geç": button(() => onRequestScreenView?.()),
    Konum: folder({
      screenY: { value: SCREEN_TUNE.screenY, min: -0.3, max: 0.5, step: 0.001, label: "Ekran Y (gövde)" },
      htmlY: { value: SCREEN_TUNE.htmlY, min: -0.4, max: 0.4, step: 0.0005, label: "Ekran Y ek" },
    }),
    "Değerleri kopyala": button((get) => {
      const out = {
        screenY: get("iMac ekranı.Konum.screenY"),
        htmlY: get("iMac ekranı.Konum.htmlY"),
      };
      const text = JSON.stringify(out, null, 2);
      navigator.clipboard?.writeText(text);
      console.info("[ScreenTuner] SCREEN_TUNE =", text);
    }),
  });

  useEffect(() => {
    const { screenY, htmlY } = values;
    screenTune.set({ screenY, htmlY });
  }, [values]);

  return null;
};

export default ScreenTuner;
