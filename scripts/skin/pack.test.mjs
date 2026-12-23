import { describe, expect, it } from 'vitest'
import { packAtlas, shelfPack } from './pack.mjs'

describe('packing frames onto shelves', () => {
  it('lays frames tallest first along shelves, each inside its own gutter', () => {
    const rects = [
      { name: 'a', w: 40, h: 30 },
      { name: 'b', w: 50, h: 20 },
      { name: 'c', w: 30, h: 30 },
      { name: 'd', w: 90, h: 10 },
    ]
    expect(shelfPack(rects, 100, 2)).toEqual({
      width: 100,
      height: 72,
      frames: {
        a: { x: 2, y: 2, w: 40, h: 30 },
        c: { x: 46, y: 2, w: 30, h: 30 },
        b: { x: 2, y: 36, w: 50, h: 20 },
        d: { x: 2, y: 60, w: 90, h: 10 },
      },
    })
  })
})

describe('choosing the atlas width', () => {
  const three = ['a', 'b', 'c'].map((name) => ({ name, w: 200, h: 100 }))

  it('keeps the power-of-two width that leaves the smallest sheet', () => {
    const packed = packAtlas(three, 2, 4096)
    expect([packed.width, packed.height]).toEqual([256, 312])
  })

  it('refuses when no width keeps both sides within the cap', () => {
    expect(() => packAtlas(three, 2, 256)).toThrow('the atlas does not fit in 256x256')
  })
})
