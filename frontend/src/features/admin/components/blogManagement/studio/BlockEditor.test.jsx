import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, expect, it, vi } from "vitest";
import { BLOG_BLOCK_CATALOG } from "../../../../blog/components/Interactive/blocks/blockRegistry.js";
import { fenceBody, isRawBlock, splitChunks } from "../../../utils/contentBlocks.js";
import BlockEditor from "./BlockEditor.jsx";

vi.mock("../../../../blog/components/Interactive/BlogContentRenderer.jsx", () => ({ default: ({ content }) => <pre>{content}</pre> }));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function open() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
});

it.each(BLOG_BLOCK_CATALOG.map((block) => [block.id, block.snippet]))("%s bloğu form olarak açılır", (id, snippet) => {
  const [chunk] = splitChunks(snippet);
  render(<BlockEditor chunk={chunk} onSave={() => {}} onClose={() => {}} />);
  expect(screen.getAllByRole("textbox").length, id).toBeGreaterThan(0);
  expect(screen.getByRole("button", { name: /Yazıya uygula/ }).disabled).toBe(true);
});

it("grafik hücresi sayı olarak, blok türü bozulmadan kaydedilir", () => {
  const onSave = vi.fn();
  const [chunk] = splitChunks('```chart\n{"type":"bar","data":[{"ay":"Oca","n":1}]}\n```');
  render(<BlockEditor chunk={chunk} onSave={onSave} onClose={() => {}} />);
  fireEvent.change(screen.getByLabelText("1. satır, n"), { target: { value: "42" } });
  fireEvent.click(screen.getByRole("radio", { name: "Çizgi" }));
  fireEvent.click(screen.getByRole("button", { name: /Yazıya uygula/ }));
  const saved = splitChunks(onSave.mock.calls[0][0])[0];
  expect(isRawBlock(saved.type)).toBe(false);
  expect(JSON.parse(fenceBody(saved))).toMatchObject({ type: "line", data: [{ ay: "Oca", n: 42 }] });
});

it("seçenek silinince doğru cevap kaymaz", () => {
  const onSave = vi.fn();
  const [chunk] = splitChunks('```quiz\n{"question":"?","options":["a","b","c"],"answer":2}\n```');
  render(<BlockEditor chunk={chunk} onSave={onSave} onClose={() => {}} />);
  fireEvent.click(screen.getByLabelText("1. öğeyi sil"));
  fireEvent.click(screen.getByRole("button", { name: /Yazıya uygula/ }));
  expect(JSON.parse(fenceBody(splitChunks(onSave.mock.calls[0][0])[0]))).toMatchObject({ options: ["b", "c"], answer: 1 });
});
