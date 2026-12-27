import { useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import SlashTextarea from "./SlashTextarea.jsx";

const Harness = ({ onShortcut }) => {
  const ref = useRef(null);
  const [value, setValue] = useState("");
  return <SlashTextarea textareaRef={ref} value={value} onValue={setValue} onShortcut={onShortcut} aria-label="İçerik" />;
};

it("menü kapalıyken çökmez; / ile seçilen blok yazıya girer", () => {
  const onShortcut = vi.fn();
  render(<Harness onShortcut={onShortcut} />);
  const area = screen.getByLabelText("İçerik");
  fireEvent.keyDown(area, { key: "b", ctrlKey: true });
  expect(onShortcut).toHaveBeenCalledOnce();
  fireEvent.change(area, { target: { value: "/alinti" } });
  expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
  fireEvent.keyDown(area, { key: "Enter" });
  expect(area.value.startsWith("> ")).toBe(true);
});
