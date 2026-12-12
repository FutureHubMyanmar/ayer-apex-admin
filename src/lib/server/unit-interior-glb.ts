const GLB_JSON = 0x4e4f534a;

/** An apartment model is served from one file, so it must embed its resources. */
export function isApartmentGlb(data: Buffer) {
  if (data.length < 20 || data.toString("ascii", 0, 4) !== "glTF"
    || data.readUInt32LE(4) !== 2 || data.readUInt32LE(8) !== data.length
    || data.readUInt32LE(16) !== GLB_JSON) return false;

  const jsonEnd = 20 + data.readUInt32LE(12);
  if (jsonEnd > data.length || jsonEnd % 4 !== 0) return false;
  for (let offset = jsonEnd; offset < data.length;) {
    if (offset + 8 > data.length) return false;
    const length = data.readUInt32LE(offset);
    offset += 8 + length;
    if (length % 4 !== 0 || offset > data.length) return false;
  }

  try {
    const manifest = JSON.parse(data.toString("utf8", 20, jsonEnd));
    const embedded = (entries: unknown) => entries === undefined || Array.isArray(entries)
      && entries.every((entry) => entry && typeof entry === "object" && (entry.uri === undefined
        || typeof entry.uri === "string" && entry.uri.startsWith("data:")));
    return manifest?.asset?.version === "2.0" && embedded(manifest.buffers) && embedded(manifest.images);
  } catch {
    return false;
  }
}
