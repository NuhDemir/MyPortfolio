import zlib from "node:zlib";

/** Bağımlılıksız ZIP yazıcı (deflate, UTF-8 adlar). files: [{ name, data }] */
export const createZip = (files, now = new Date()) => {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const locals = [];
  const central = [];
  let offset = 0;

  for (const { name, data } of files) {
    const nameBuffer = Buffer.from(name, "utf8");
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const body = zlib.deflateRawSync(raw);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x0800, 2);
    common.writeUInt16LE(8, 4);
    common.writeUInt16LE(time, 6);
    common.writeUInt16LE(date, 8);
    common.writeUInt32LE(zlib.crc32(raw), 10);
    common.writeUInt32LE(body.length, 14);
    common.writeUInt32LE(raw.length, 18);
    common.writeUInt16LE(nameBuffer.length, 22);

    const localSignature = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
    locals.push(localSignature, common, nameBuffer, body);

    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    central.push(Buffer.from([0x50, 0x4b, 0x01, 0x02, 20, 0]), common, tail, nameBuffer);
    offset += 4 + 26 + nameBuffer.length + body.length;
  }

  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
};

/** createZip ile üretilen (deflate/stored) arşivi okur → Map<ad, Buffer>. */
export const readZip = (buffer, { maxBytes = 200 * 1_048_576 } = {}) => {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error("Geçersiz ZIP dosyası.");
  const files = new Map();
  let cursor = buffer.readUInt32LE(end + 16);
  let total = 0;
  for (let i = 0; i < buffer.readUInt16LE(end + 10); i += 1) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) throw new Error("ZIP dizini bozuk.");
    const method = buffer.readUInt16LE(cursor + 10);
    const packed = buffer.readUInt32LE(cursor + 20);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const name = buffer.toString("utf8", cursor + 46, cursor + 46 + nameLength);
    const local = buffer.readUInt32LE(cursor + 42);
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const body = buffer.subarray(start, start + packed);
    const data = method === 0 ? body : zlib.inflateRawSync(body, { maxOutputLength: maxBytes - total });
    total += data.length;
    files.set(name, data);
    cursor += 46 + nameLength + buffer.readUInt16LE(cursor + 30) + buffer.readUInt16LE(cursor + 32);
  }
  return files;
};
