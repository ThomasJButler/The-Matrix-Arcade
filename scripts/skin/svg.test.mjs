import { describe, expect, it } from 'vitest'
import { applyEdits, checkSvg, sizeSvg } from './svg.mjs'

describe('checking an SVG is safe to draw', () => {
  it.each([
    ['a script', '<svg><script>alert(1)</script></svg>'],
    ['a script in capitals', '<svg><SCRIPT src="x.js"/></svg>'],
    ['a foreignObject', '<svg><foreignObject><div/></foreignObject></svg>'],
    ['an event attribute', '<svg><rect onload="go()"/></svg>'],
    ['an event attribute with spaces', '<svg><rect onclick = "go()"/></svg>'],
    ['an outside link', '<svg><image href="https://example.com/a.png"/></svg>'],
    ['a file link', '<svg><use xlink:href="file:///etc/passwd#x"/></svg>'],
  ])('refuses an SVG that holds %s', (_, svg) => {
    expect(() => checkSvg(svg, 'part.svg')).toThrow(/^part\.svg: refused/)
  })

  it('passes the kit\'s own markup: gradients, filters, fragment links, words like "one" or "button"', () => {
    const svg = '<svg viewBox="0 0 10 10"><defs><linearGradient id="g"><stop stop-color="#000"/></linearGradient>'
      + '<filter id="glow"><feGaussianBlur stdDeviation="2"/></filter></defs>'
      + '<rect fill="url(#g)" filter="url(#glow)" data-name="button one"/><use href="#g"/></svg>'
    expect(checkSvg(svg, 'part.svg')).toBe(svg)
  })
})

describe('editing kit markup', () => {
  it('swaps each piece of markup in turn', () => {
    const svg = '<rect id="fill" width="228"/><polygon fill="#A6F04A"/>'
    const edits = [['<rect id="fill" width="228"/>', ''], ['fill="#A6F04A"', 'fill="#171B20"']]
    expect(applyEdits(svg, edits, 'bar.svg')).toBe('<polygon fill="#171B20"/>')
  })

  it.each([
    ['is missing', '<rect/>', 0],
    ['appears twice', '<b/><b/>', 2],
  ])('stops when the markup to swap %s, so a changed kit file is noticed', (_, svg, count) => {
    expect(() => applyEdits(svg, [['<b/>', '']], 'bar.svg')).toThrow(`bar.svg: expected one <b/>, found ${count}`)
  })
})

describe('sizing an SVG to draw', () => {
  it('sizes the root at the scale it is drawn, rounded to whole pixels, leaving inner sizes alone', () => {
    const svg = '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="340" height="68" viewBox="0 0 340 68">'
      + '<rect width="4" height="22.4"/></svg>'
    expect(sizeSvg(svg, 0.8, 'btn.svg')).toEqual({
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 68" width="272" height="54" preserveAspectRatio="none">'
        + '<rect width="4" height="22.4"/></svg>',
      w: 272,
      h: 54,
      viewBox: { w: 340, h: 68 },
    })
  })
})
