import { memo, useEffect, useState } from "react";
import { LAYOUT, discPose, responsiveK } from "../domain/layout.js";

// DiscScene kamerası (fov 30°, z = 9): z = 0 düzleminde görünen yükseklik
const VIEW_HEIGHT = 2 * 9 * Math.tan(Math.PI / 12);

const readK = () => responsiveK((VIEW_HEIGHT * window.innerWidth) / window.innerHeight);

/**
 * WebGL sahnesi yüklenene kadar plakları aynı konum ve açıyla CSS 3B olarak çizer.
 * Sahne, ziyaretçi sayfayla etkileşince kurulur; bakıp geçen ziyaretçi ~250 KB
 * three.js indirmez ve gölgelendirici derlemesini beklemez.
 */
const DiscPoster = ({ tracks, centered, onSelect }) => {
  const [k, setK] = useState(readK);
  useEffect(() => {
    // index.html'deki ön ekran, afiş ekrana çizildikten sonra kalkar; arada boş kare olmaz
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("boot")?.remove()));
    const onResize = () => setK(readK());
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const count = tracks.length;
  const reach = Math.min(Math.floor(LAYOUT.windowRadius), Math.floor((count - 1) / 2));
  const offsets = Array.from({ length: reach * 2 + 1 }, (_, i) => i - reach);

  return (
    <div className="dh-poster" aria-hidden="true">
      {offsets.map((offset) => {
        const index = (((centered + offset) % count) + count) % count;
        const track = tracks[index];
        const pose = discPose(offset, 0, false, k);
        return (
          <div
            key={track.key}
            className="dh-poster__disc"
            onClick={() => onSelect(index)}
            style={{
              // three.js'te y yukarı, CSS'te aşağıdır: y konumu ile x/z dönüşleri ters çevrilir
              transform: `translate3d(calc(${pose.x} * var(--unit)), calc(${-pose.y} * var(--unit)), calc(${pose.z} * var(--unit))) rotateX(${-pose.rx}rad) rotateY(${pose.ry}rad) rotateZ(${-pose.rz}rad) scale(${pose.s})`,
            }}
          >
            {track.art && <img src={track.art} alt="" width="384" height="384" draggable="false" fetchPriority={offset === 0 ? "high" : "auto"} />}
          </div>
        );
      })}
    </div>
  );
};

export default memo(DiscPoster);
