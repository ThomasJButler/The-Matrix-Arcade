import { describe, expect, it } from 'vitest'
import { atlasJson, checkBuilt, cssRules, frameNames, pngSize, scale9Borders } from './atlas.mjs'

describe('naming frames from the manifest', () => {
  it('names a one-state part by its own name and the rest name.state, in manifest order', () => {
    const parts = [
      { name: 'panel.dialog', file: 'a.svg' },
      { name: 'pips', states: { lit: { file: 'b.svg' }, unlit: { file: 'b.svg' } } },
      { name: 'icon.map', file: 'c.svg' },
    ]
    expect(frameNames(parts)).toEqual(['panel.dialog', 'pips.lit', 'pips.unlit', 'icon.map'])
  })
})

describe('working out slice borders in atlas pixels', () => {
  it('gives a nine-slice part its centre box in atlas pixels', () => {
    const dialog = { stretch: 'nine', insets: { top: 70, right: 70, bottom: 40, left: 130 } }
    expect(scale9Borders(dialog, 560, 360, 1)).toEqual({ x: 130, y: 70, w: 360, h: 250 })
  })

  it('gives a three-part part the full height, which Phaser reads as a 3-slice', () => {
    const plate = { stretch: 'three', insets: { right: 56, left: 76 } }
    expect(scale9Borders(plate, 336, 45, 0.8)).toEqual({ x: 61, y: 0, w: 230, h: 45 })
  })

  it('gives a part that never stretches no borders', () => {
    expect(scale9Borders({ stretch: 'fixed' }, 102, 102, 0.8)).toBeUndefined()
  })
})

describe('writing the atlas JSON', () => {
  it('writes a Phaser JSON Hash: frames by name, untrimmed, unrotated, borders where they stretch', () => {
    const packed = { width: 64, height: 32, frames: { 'slot.normal': { x: 2, y: 2, w: 20, h: 20 }, plate: { x: 26, y: 2, w: 30, h: 9 } } }
    const entries = [
      { name: 'slot.normal' },
      { name: 'plate', scale9Borders: { x: 5, y: 0, w: 20, h: 9 } },
      { name: 'pips.lit', segments: [10, 20] },
    ]
    packed.frames['pips.lit'] = { x: 2, y: 26, w: 24, h: 4 }
    expect(atlasJson(packed, entries)).toEqual({
      frames: {
        'pips.lit': {
          frame: { x: 2, y: 26, w: 24, h: 4 },
          rotated: false,
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: 24, h: 4 },
          sourceSize: { w: 24, h: 4 },
          segments: [10, 20],
        },
        plate: {
          frame: { x: 26, y: 2, w: 30, h: 9 },
          rotated: false,
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: 30, h: 9 },
          sourceSize: { w: 30, h: 9 },
          scale9Borders: { x: 5, y: 0, w: 20, h: 9 },
        },
        'slot.normal': {
          frame: { x: 2, y: 2, w: 20, h: 20 },
          rotated: false,
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: 20, h: 20 },
          sourceSize: { w: 20, h: 20 },
        },
      },
      meta: {
        app: 'scripts/skin/build.mjs',
        image: 'ui.png',
        format: 'RGBA8888',
        size: { w: 64, h: 32 },
        scale: '1',
      },
    })
    expect(Object.keys(atlasJson(packed, entries).frames)).toEqual(['pips.lit', 'plate', 'slot.normal'])
  })
})

describe('checking a build against its caps', () => {
  const good = {
    names: ['plate', 'slot.normal'],
    atlas: { frames: { plate: {}, 'slot.normal': {} } },
    png: { bytes: 200 * 1024, width: 2048, height: 1100 },
    cssBytes: 100 * 1024,
  }

  it('finds nothing wrong with a build inside its caps', () => {
    expect(checkBuilt(good)).toEqual([])
  })

  it.each([
    ['a part with no frame', { names: ['plate', 'slot.normal', 'icon.map'] }, 'ui.json has no frame icon.map'],
    ['an atlas over 220 KB', { png: { bytes: 220 * 1024 + 1, width: 2048, height: 1100 } }, 'ui.png is 220.0 KB, over 220 KB'],
    ['an atlas over 4096 a side', { png: { bytes: 1000, width: 4097, height: 64 } }, 'ui.png is 4097x64, over 4096 a side'],
    ['slices over 150 KB', { cssBytes: 151 * 1024 }, 'the CSS slices are 151.0 KB, over 150 KB'],
  ])('reports %s', (_, change, problem) => {
    expect(checkBuilt({ ...good, ...change })).toEqual([problem])
  })
})

describe('reading a PNG size', () => {
  const header = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]

  it('reads the width and height from the header', () => {
    const bytes = Uint8Array.from([...header, 0, 0, 0x08, 0, 0, 0, 0x04, 0x01, 8, 6, 0, 0, 0])
    expect(pngSize(bytes, 'ui.png')).toEqual({ width: 2048, height: 1025 })
  })

  it('refuses a file that is not a PNG', () => {
    expect(() => pngSize(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, ...header.slice(4), 0, 0, 0, 0]), 'ui.png')).toThrow('ui.png is not a PNG')
  })
})

describe('writing the border-image stylesheet', () => {
  it('writes a border-image rule per part, slices at twice kit units, one rule per state', () => {
    const parts = [
      { name: 'panel.dialog', stretch: 'nine', insets: { top: 70, right: 70, bottom: 40, left: 130 }, viewBox: { w: 560, h: 360 } },
      { name: 'button.primary', stretch: 'three', insets: { right: 32, left: 32 }, viewBox: { w: 340, h: 68 }, states: ['normal', 'hover', 'pressed'] },
      { name: 'button.secondary', stretch: 'three', insets: { right: 34, left: 80 }, viewBox: { w: 240, h: 56 }, states: ['normal', 'hover', 'pressed', 'disabled'] },
    ]
    expect(cssRules(parts, 0.5, '/assets/skin/css')).toBe(`/* generated by scripts/skin/build.mjs from scripts/skin/manifest.json */
.skin-panel-dialog {
  border-style: solid;
  border-width: 35px 35px 20px 65px;
  border-image: url(/assets/skin/css/panel-dialog.png) 140 140 80 260 fill / 35px 35px 20px 65px stretch;
}
.skin-button-primary {
  box-sizing: border-box;
  height: 34px;
  border-style: solid;
  border-width: 0 16px 0 16px;
  border-image: url(/assets/skin/css/button-primary-normal.png) 0 64 0 64 fill / 0 16px 0 16px stretch;
}
.skin-button-primary:hover { border-image-source: url(/assets/skin/css/button-primary-hover.png); }
.skin-button-primary:active { border-image-source: url(/assets/skin/css/button-primary-pressed.png); }
.skin-button-primary[disabled] { border-image-source: url(/assets/skin/css/button-primary-normal.png); opacity: 0.4; }
.skin-button-secondary {
  box-sizing: border-box;
  height: 28px;
  border-style: solid;
  border-width: 0 17px 0 40px;
  border-image: url(/assets/skin/css/button-secondary-normal.png) 0 68 0 160 fill / 0 17px 0 40px stretch;
}
.skin-button-secondary:hover { border-image-source: url(/assets/skin/css/button-secondary-hover.png); }
.skin-button-secondary:active { border-image-source: url(/assets/skin/css/button-secondary-pressed.png); }
.skin-button-secondary[disabled] { border-image-source: url(/assets/skin/css/button-secondary-disabled.png); }
`)
  })

  it('cuts the slices at the scale the slice files were drawn at', () => {
    const dialog = { name: 'panel.dialog', stretch: 'nine', insets: { top: 70, right: 70, bottom: 40, left: 130 }, viewBox: { w: 560, h: 360 } }
    expect(cssRules([dialog], 0.5, '/assets/skin/css', 1.5)).toContain('panel-dialog.png) 105 105 60 195 fill / 35px 35px 20px 65px stretch;')
  })
})
