import { expect, it } from "vitest";
import { patchMediaSlotInPayload, patchSlotText, scanJsonMediaSlots, slotText } from "./jsonMediaSlots.js";

const data = {
  items: [{
    title: "T", slug: "t", thumbnail: "https://a.test/kapak.jpg", seo: { ogImage: "" }, galleryImages: [{ url: "https://a.test/g.jpg", alt: "g" }],
    content: '![Bir](https://a.test/1.png "başlık")\n\n```gallery\n{"title":"","images":[{"url":"https://a.test/2.png","caption":"iki"},{"url":"https://a.test/3.png","caption":"üç"}]}\n```\n\n![Dört](https://a.test/4.png)\n',
  }],
};
const slots = (value) => scanJsonMediaSlots(value, "blog").groups[0].slots;

it("her görsel yalnız kendi yerini değiştirir", () => {
  slots(data).forEach((slot, index) => {
    const next = slots(patchMediaSlotInPayload(data, "blog", slot, `https://a.test/yeni-${index}.webp`));
    next.forEach((other, position) => expect(other.url, slot.label).toBe(position === index ? `https://a.test/yeni-${index}.webp` : slots(data)[position].url));
  });
});

it("alt metin doğru görsele yazılır, adres ve başlık korunur", () => {
  for (const slot of slots(data)) {
    if (slotText(data, "blog", slot) === null) continue;
    const next = patchSlotText(data, "blog", slot, "yeni açıklama");
    const same = slots(next).find((item) => item.id === slot.id);
    expect(slotText(next, "blog", same)).toBe("yeni açıklama");
    expect(slots(next).map((item) => item.url)).toEqual(slots(data).map((item) => item.url));
  }
  const first = slots(data).find((slot) => slot.url.endsWith("/1.png"));
  expect(patchSlotText(data, "blog", first, "x").items[0].content).toContain('![x](https://a.test/1.png "başlık")');
});
