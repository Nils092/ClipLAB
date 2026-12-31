// Kleiner ZIP-Schreiber ohne Zusatzpakete. Videos sind schon komprimiert, deshalb werden sie nur abgelegt (Methode "store").
const fs = require("fs");
const zlib = require("zlib");
const { once } = require("events");

const TABLE = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = zlib.crc32 || ((buf, prev = 0) => { let c = ~prev >>> 0; for (let i = 0; i < buf.length; i++) c = TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8); return ~c >>> 0; });

async function crcOf(e) {
  if (e.data) return { crc: crc32(e.data) >>> 0, size: e.data.length };
  let crc = 0, size = 0;
  for await (const chunk of fs.createReadStream(e.file)) { crc = crc32(chunk, crc) >>> 0; size += chunk.length; }
  return { crc, size };
}
const dosTime = (d) => ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff;
const dosDate = (d) => (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;

// entries: [{ name, file } | { name, data: Buffer }]
async function sendZip(req, res, entries, filename) {
  const at = new Date(), parts = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, "utf8"), { crc, size } = await crcOf(e);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0, 8);   // 0x0800 = Namen in UTF-8
    h.writeUInt16LE(dosTime(at), 10); h.writeUInt16LE(dosDate(at), 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(size, 18); h.writeUInt32LE(size, 22);
    h.writeUInt16LE(name.length, 26);
    parts.push({ e, name, crc, size, offset, head: Buffer.concat([h, name]) });
    offset += h.length + name.length + size;
  }
  const central = Buffer.concat(parts.map((p) => {
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(dosTime(at), 12); c.writeUInt16LE(dosDate(at), 14); c.writeUInt32LE(p.crc, 16); c.writeUInt32LE(p.size, 20); c.writeUInt32LE(p.size, 24);
    c.writeUInt16LE(p.name.length, 28);
    if (p.offset < 0xffffffff) c.writeUInt32LE(p.offset, 42);
    return Buffer.concat([c, p.name]);
  }));
  if (offset + central.length > 0xffffffff) throw Object.assign(new Error("Zu groß für ein ZIP – bitte die Clips einzeln laden"), { status: 413 });
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(parts.length, 8); end.writeUInt16LE(parts.length, 10); end.writeUInt32LE(central.length, 12); end.writeUInt32LE(offset, 16);

  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Length", offset + central.length + end.length);
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "HEAD") return res.end();
  const write = async (buf) => {
    if (res.destroyed) return false;
    if (!res.write(buf)) await Promise.race([once(res, "drain"), once(res, "close")]);
    return !res.destroyed;
  };
  for (const p of parts) {
    if (!(await write(p.head))) return;
    if (p.e.data) { if (!(await write(p.e.data))) return; }
    else for await (const chunk of fs.createReadStream(p.e.file)) if (!(await write(chunk))) return;
  }
  await write(central);
  res.end(end);
}

module.exports = { sendZip };
