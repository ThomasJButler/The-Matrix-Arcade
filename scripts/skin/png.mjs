import { constants, crc32, deflateSync } from 'node:zlib'

const chunk = (type, data) => {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0)
  return Buffer.concat([head, data, crc])
}

const paeth = (a, b, c) => {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}

// with no fixed filter each row takes the one with the smallest residues
const filterRows = (w, h, px, fixed) => {
  const stride = w * 4
  const out = Buffer.alloc((stride + 1) * h)
  const row = Buffer.alloc(stride)
  for (let y = 0; y < h; y++) {
    let bestScore = Infinity
    for (let type = 0; type < 5; type++) {
      if (fixed !== undefined && type !== fixed) continue
      let score = 0
      for (let x = 0; x < stride; x++) {
        const i = y * stride + x
        const a = x >= 4 ? px[i - 4] : 0
        const b = y ? px[i - stride] : 0
        const c = x >= 4 && y ? px[i - stride - 4] : 0
        const predictor = [0, a, b, (a + b) >> 1, paeth(a, b, c)][type]
        row[x] = (px[i] - predictor) & 255
        score += row[x] < 128 ? row[x] : 256 - row[x]
      }
      if (score >= bestScore) continue
      bestScore = score
      out[y * (stride + 1)] = type
      row.copy(out, y * (stride + 1) + 1)
    }
  }
  return out
}

export const encodePng = (w, h, px) => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr.set([8, 6, 0, 0, 0], 8)
  let idat = null
  for (const fixed of [undefined, 0, 1, 2, 3, 4]) {
    const rows = filterRows(w, h, px, fixed)
    for (const strategy of [constants.Z_DEFAULT_STRATEGY, constants.Z_FILTERED]) {
      const packed = deflateSync(rows, { level: 9, memLevel: 9, strategy })
      if (!idat || packed.length < idat.length) idat = packed
    }
  }
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}
