import { useState } from "react";
import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { useContentHistory } from "./useContentHistory.js";

it("blok eklemeyi ve ardından yazılanı ayrı adımlarda geri alır, yineler", () => {
  const { result } = renderHook(() => {
    const [value, setValue] = useState("a");
    return { value, setValue, ...useContentHistory(value, setValue, "x") };
  });
  act(() => result.current.setValue("a\n\n```chart\n{}\n```"));
  act(() => result.current.setValue("a\n\n```chart\n{}\n```x"));
  act(() => result.current.undo());
  expect(result.current.value).toMatch(/```$/);
  act(() => result.current.undo());
  expect(result.current.value).toBe("a");
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.redo());
  expect(result.current.value).toMatch(/```$/);
});
