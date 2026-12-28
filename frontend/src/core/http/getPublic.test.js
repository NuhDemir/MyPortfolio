import { beforeEach, expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());
vi.mock("./axiosClient.js", () => ({ default: { get } }));
const { getPublic } = await import("./getPublic.js");
const fail = (status) => Object.assign(new Error("x"), status ? { response: { status } } : { code: "ECONNABORTED" });

beforeEach(() => {
  get.mockReset();
});

it("sunucu uyanana kadar yeniden dener", async () => {
  get.mockRejectedValueOnce(fail()).mockRejectedValueOnce(fail(503)).mockResolvedValue({ data: [1] });
  await expect(getPublic("/blog", {}, [1, 1, 1])).resolves.toEqual({ data: [1] });
  expect(get).toHaveBeenCalledTimes(3);
});
it.each([404, 500, 401])("%i için yeniden denemez", async (status) => {
  get.mockRejectedValue(fail(status));
  await expect(getPublic("/blog/x", {}, [1, 1])).rejects.toMatchObject({ response: { status } });
  expect(get).toHaveBeenCalledTimes(1);
});
it("denemeler bitince hatayı iletir", async () => {
  get.mockRejectedValue(fail());
  await expect(getPublic("/blog", {}, [1])).rejects.toThrow();
  expect(get).toHaveBeenCalledTimes(2);
});
it("sayfadan çıkılınca beklemeyi bırakır", async () => {
  get.mockRejectedValue(fail());
  const controller = new AbortController();
  const request = getPublic("/blog", { signal: controller.signal }, [60_000]);
  await Promise.resolve();
  controller.abort();
  await expect(request).rejects.toMatchObject({ code: "ERR_CANCELED" });
  expect(get).toHaveBeenCalledTimes(1);
});
