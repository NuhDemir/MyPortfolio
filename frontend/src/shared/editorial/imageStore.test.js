import { expect, it } from "vitest";
import { PLAYLIST_SNAPSHOT } from "../data/playlist.js";
import { knownPalette } from "./imageStore.js";

it("listedeki her kapağın paleti koda gömülü", () => {
  const missing = PLAYLIST_SNAPSHOT.map((track) => track.artwork_url).filter((url) => !knownPalette(url));
  expect(missing, "npm run covers çalıştırın").toEqual([]);
});
it("bilinmeyen kapak hesaplanacak olarak işaretlenir", () => expect(knownPalette("https://a.test/yeni.jpg")).toBeUndefined());
