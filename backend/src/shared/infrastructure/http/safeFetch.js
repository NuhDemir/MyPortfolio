import dns from "node:dns/promises";
import net from "node:net";
import { HttpError } from "../../errors/HttpError.js";

/**
 * SSRF korumalı dış istek: yalnız http(s) + herkese açık IP; her yönlendirme
 * adımı yeniden doğrulanır, gövde boyutu ve süre sınırlıdır.
 */
const blocked = new net.BlockList();
[
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
].forEach(([address, prefix]) => blocked.addSubnet(address, prefix, "ipv4"));
[["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96], ["2001:db8::", 32]]
  .forEach(([address, prefix]) => blocked.addSubnet(address, prefix, "ipv6"));

export const isPublicIp = (ip) => {
  const mapped = String(ip).toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  const address = mapped ?? ip;
  const family = net.isIP(address);
  if (!family) return false;
  // IPv4-mapped'in hex yazımı (::ffff:7f00:1) da reddedilir
  if (family === 6 && /^::ffff:/i.test(address)) return false;
  return !blocked.check(address, family === 6 ? "ipv6" : "ipv4");
};

export const assertPublicUrl = async (rawUrl, { lookup = dns.lookup } = {}) => {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new HttpError(400, "Geçerli bir HTTP/HTTPS adresi girin.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new HttpError(400, "Geçerli, herkese açık bir HTTP/HTTPS adresi girin.");
  }
  if (url.port && !["80", "443"].includes(url.port)) {
    throw new HttpError(400, "Yalnız 80/443 portlarına izin verilir.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  let addresses;
  try {
    addresses = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  } catch {
    throw new HttpError(400, "Alan adı çözümlenemedi.");
  }
  if (!addresses.length || addresses.some(({ address }) => !isPublicIp(address))) {
    throw new HttpError(400, "Yerel veya özel ağ adreslerine istek yapılamaz.");
  }
  return url;
};

const readCapped = async (response, maxBytes) => {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
    if (size >= maxBytes) {
      await reader.cancel();
      break;
    }
  }
  return Buffer.concat(chunks).subarray(0, maxBytes).toString("utf8");
};

export const safeFetch = async (
  rawUrl,
  { method = "GET", headers = {}, timeoutMs = 6000, maxRedirects = 4, maxBytes = 200_000, readBody = false, lookup, fetchImpl = fetch } = {},
) => {
  const signal = AbortSignal.timeout(timeoutMs);
  let target = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const url = await assertPublicUrl(target, { lookup });
    const response = await fetchImpl(url, { method, headers, redirect: "manual", signal });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel();
      target = new URL(location, url).toString();
      continue;
    }
    const text = readBody ? await readCapped(response, maxBytes) : "";
    if (!readBody) await response.body?.cancel();
    return { status: response.status, ok: response.ok, url: url.toString(), headers: response.headers, text };
  }
  throw new HttpError(400, "Çok fazla yönlendirme.");
};

export default safeFetch;
