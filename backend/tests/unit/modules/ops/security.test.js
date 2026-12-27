import { assertPublicUrl } from "../../../../src/shared/infrastructure/http/safeFetch.js";
import { redact, redactText } from "../../../../src/shared/security/redact.js";
import { csvCell } from "../../../../src/shared/csv/csvSafe.js";
import { isImageBuffer } from "../../../../src/shared/infrastructure/storage/imageUpload.js";
import { isViewerAllowed, needsSudo } from "../../../../src/modules/ops/middleware/adminGate.js";
import { taxonomyKey } from "../../../../src/modules/ops/services/content.service.js";
import { createZip, readZip } from "../../../../src/modules/ops/services/zip.js";
import { normalizeUrl } from "../../../../src/modules/resources/application/services/ResourceAnalyticsService.js";

describe("güvenlik yardımcıları", () => {
  it.each(["http://127.0.0.1", "http://10.0.0.5", "http://192.168.1.1", "http://169.254.169.254", "http://[::1]", "http://[::ffff:127.0.0.1]", "http://0x7f000001", "http://2130706433", "ftp://example.com", "http://localhost"])(
    "iç ağ adresini reddeder: %s",
    async (url) => {
      await expect(assertPublicUrl(url)).rejects.toThrow();
    },
  );

  it("e-posta ve token maskelenir", () => {
    expect(JSON.stringify(redact({ email: "a@b.com", note: "yaz: x@y.org", password: "123" }))).not.toMatch(/a@b\.com|x@y\.org|123/);
    expect(redactText("Bearer abc.def.ghi")).not.toContain("abc.def");
  });

  it("CSV formül enjeksiyonu etkisizleşir", () => {
    for (const value of ["=1+1", "+1", "-1+2", "@SUM(A1)"]) expect(String(csvCell(value))[0]).toBe("'");
    expect(csvCell("normal")).toBe("normal");
  });

  it("görsel olmayan dosya, uzantısı ne olursa olsun reddedilir", () => {
    expect(isImageBuffer(Buffer.from("<svg onload=alert(1)>      "))).toBe(false);
    expect(isImageBuffer(Buffer.from("89504e470d0a1a0a0000000d", "hex"))).toBe(true);
  });

  it("viewer yalnız izinli GET; tehlikeli uçlar sudo ister", () => {
    expect(isViewerAllowed("GET", "/ops/health-score")).toBe(true);
    expect(isViewerAllowed("POST", "/ops/health-score")).toBe(false);
    expect(isViewerAllowed("GET", "/ops/messages")).toBe(false);
    expect(needsSudo("GET", "/ops/backup/export")).toBe(true);
    expect(needsSudo("GET", "/ops/backup")).toBe(false);
  });

  it("taksonomi ve URL anahtarları yazım farklarını eşler", () => {
    expect(new Set(["React", "react.js", "ReactJS", "React JS"].map(taxonomyKey)).size).toBe(1);
    expect(normalizeUrl("https://www.Example.com/a/?utm_source=x")).toBe(normalizeUrl("http://example.com/a"));
  });

  it("ZIP yazılıp aynen okunur", () => {
    const files = readZip(createZip([{ name: "ğüş.json", data: "{\"a\":1}" }, { name: "b.txt", data: "x".repeat(5000) }]));
    expect(files.get("ğüş.json").toString()).toBe("{\"a\":1}");
    expect(files.get("b.txt")).toHaveLength(5000);
  });
});
