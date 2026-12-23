import { crc32, inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { encodePng } from './png.mjs'

const chunks = (png) => {
  const list = []
  for (let o = 8; o < png.length;) {
    const len = png.readUInt32BE(o)
    const type = png.toString('ascii', o + 4, o + 8)
    const data = png.subarray(o + 8, o + 8 + len)
    list.push({ type, data, crcOk: png.readUInt32BE(o + 8 + len) === crc32(png.subarray(o + 4, o + 8 + len)) })
    o += 12 + len
  }
  return list
}

// the five filters of the PNG spec, undone
const unfilter = (raw, w, h) => {
  const stride = w * 4
  const px = Buffer.alloc(stride * h)
  for (let y = 0; y < h; y++) {
    const type = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? px[y * stride + x - 4] : 0
      const b = y ? px[(y - 1) * stride + x] : 0
      const c = x >= 4 && y ? px[(y - 1) * stride + x - 4] : 0
      const p = a + b - c
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c
      const predictor = [0, a, b, (a + b) >> 1, paeth][type]
      px[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + predictor) & 255
    }
  }
  return px
}

describe('encoding a PNG', () => {
  it('writes an 8-bit RGBA PNG whose rows read back as the same pixels', () => {
    const w = 3
    const h = 2
    const px = Uint8Array.from([
      0, 17, 0, 255, 0, 255, 0, 128, 204, 255, 204, 0,
      0, 17, 0, 255, 0, 255, 0, 128, 255, 51, 102, 255,
    ])
    const png = encodePng(w, h, px)
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const list = chunks(png)
    expect(list.map((c) => c.type)).toEqual(['IHDR', 'IDAT', 'IEND'])
    expect(list.every((c) => c.crcOk)).toBe(true)
    expect([...list[0].data]).toEqual([0, 0, 0, 3, 0, 0, 0, 2, 8, 6, 0, 0, 0])
    expect([...unfilter(inflateSync(list[1].data), w, h)]).toEqual([...px])
  })
})
