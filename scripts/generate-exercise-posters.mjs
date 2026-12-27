import fs from 'node:fs';
import path from 'node:path';

const EXERCISES_DIR = path.resolve(process.cwd(), 'public', 'exercises');
const POSTERS_DIR = path.join(EXERCISES_DIR, 'posters');
const GIF_TRAILER = Buffer.from([0x3b]);

function skipSubBlocks(buf, offset) {
  let pos = offset;
  while (pos < buf.length) {
    const blockSize = buf[pos];
    pos += 1;
    if (blockSize === 0) {
      return pos;
    }
    pos += blockSize;
    if (pos > buf.length) {
      throw new Error(`Unexpected EOF while skipping GIF sub-blocks at ${offset}`);
    }
  }
  throw new Error(`Missing GIF sub-block terminator starting at ${offset}`);
}

function extractFirstFrameGif(buf) {
  if (buf.length < 14) {
    throw new Error('File too short to be a valid GIF');
  }

  const header = buf.subarray(0, 6).toString('ascii');
  if (header !== 'GIF87a' && header !== 'GIF89a') {
    throw new Error(`Unsupported GIF header: ${header}`);
  }

  const packed = buf[10];
  const hasGct = (packed & 0x80) !== 0;
  const gctSize = hasGct ? 3 * (1 << ((packed & 0x07) + 1)) : 0;
  const headerEnd = 13 + gctSize;

  if (headerEnd >= buf.length) {
    throw new Error('Truncated GIF Logical Screen Descriptor / Global Color Table');
  }

  const headerChunk = buf.subarray(0, headerEnd);
  let pos = headerEnd;
  let pendingGce = null;

  while (pos < buf.length) {
    const introducer = buf[pos];

    if (introducer === 0x3b) {
      throw new Error('GIF contains no image frames');
    }

    if (introducer === 0x21) {
      if (pos + 2 >= buf.length) {
        throw new Error(`Truncated GIF extension at ${pos}`);
      }
      const label = buf[pos + 1];
      const extEnd = skipSubBlocks(buf, pos + 2);

      if (label === 0xf9) {
        const gceCopy = Buffer.from(buf.subarray(pos, extEnd));
        if (gceCopy.length >= 6) {
          // Zero frame delay so frame 1 is strictly static
          gceCopy[4] = 0;
          gceCopy[5] = 0;
        }
        pendingGce = gceCopy;
      }

      pos = extEnd;
      continue;
    }

    if (introducer === 0x2c) {
      if (pos + 10 >= buf.length) {
        throw new Error(`Truncated GIF image descriptor at ${pos}`);
      }
      const imgPacked = buf[pos + 9];
      const hasLct = (imgPacked & 0x80) !== 0;
      const lctSize = hasLct ? 3 * (1 << ((imgPacked & 0x07) + 1)) : 0;
      const lzwStart = pos + 10 + lctSize;

      if (lzwStart >= buf.length) {
        throw new Error(`Truncated GIF local color table / LZW header at ${pos}`);
      }

      const imageEnd = skipSubBlocks(buf, lzwStart + 1);
      const imageChunk = buf.subarray(pos, imageEnd);

      const parts = pendingGce
        ? [headerChunk, pendingGce, imageChunk, GIF_TRAILER]
        : [headerChunk, imageChunk, GIF_TRAILER];

      return Buffer.concat(parts);
    }

    throw new Error(`Unknown GIF block introducer 0x${introducer.toString(16)} at ${pos}`);
  }

  throw new Error('Reached EOF without finding first GIF image frame');
}

function isValidStaticGif(buf) {
  if (buf.length <= 1024) return false;
  const header = buf.subarray(0, 6).toString('ascii');
  if (header !== 'GIF87a' && header !== 'GIF89a') return false;
  return buf[buf.length - 1] === 0x3b;
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function main() {
  if (!fs.existsSync(EXERCISES_DIR)) {
    throw new Error(`Missing directory: ${EXERCISES_DIR}`);
  }

  fs.mkdirSync(POSTERS_DIR, { recursive: true });

  const entries = fs.readdirSync(EXERCISES_DIR, { withFileTypes: true });
  const gifFiles = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.gif'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  const nonGifCount = entries.filter(
    (entry) => entry.isFile() && !entry.name.toLowerCase().endsWith('.gif'),
  ).length;

  let totalOriginalBytes = 0;
  let totalPosterBytes = 0;
  let generatedCount = 0;

  for (const fileName of gifFiles) {
    const srcPath = path.join(EXERCISES_DIR, fileName);
    const dstPath = path.join(POSTERS_DIR, fileName);
    const srcBuf = fs.readFileSync(srcPath);
    const posterBuf = extractFirstFrameGif(srcBuf);

    if (!isValidStaticGif(posterBuf)) {
      throw new Error(`Generated poster failed validation: ${fileName} (${posterBuf.length} bytes)`);
    }

    if (posterBuf.length > srcBuf.length) {
      throw new Error(
        `Generated poster is larger than source GIF: ${fileName} (${posterBuf.length} > ${srcBuf.length})`,
      );
    }

    fs.writeFileSync(dstPath, posterBuf);
    totalOriginalBytes += srcBuf.length;
    totalPosterBytes += posterBuf.length;
    generatedCount += 1;
  }

  const savedPct =
    totalOriginalBytes > 0
      ? (((totalOriginalBytes - totalPosterBytes) / totalOriginalBytes) * 100).toFixed(1)
      : '0.0';

  console.log(
    `[posters] Generated ${generatedCount} static GIF posters (skipped ${nonGifCount} non-GIF files): ${formatKb(totalOriginalBytes)} -> ${formatKb(totalPosterBytes)} (-${savedPct}%)`,
  );
}

main();
