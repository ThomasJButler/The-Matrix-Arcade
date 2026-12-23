import { describe, expect, it } from 'vitest'
import { mapColour, readTokens, recolourSvg } from './colour.mjs'

const themeCss = `:root {
  --matrix-primary: #00FF00;
  --matrix-secondary: #003300;
  --matrix-accent: #00FFAA;
  --matrix-dark: #001100;
  --matrix-light: #CCFFCC;
  --matrix-error: #FF3366;
  --matrix-warning: #FFAA00;
}`

describe('reading the arcade tokens', () => {
  it('reads the seven arcade tokens the skin maps onto', () => {
    expect(readTokens(themeCss)).toEqual({
      primary: '#00FF00',
      secondary: '#003300',
      accent: '#00FFAA',
      dark: '#001100',
      light: '#CCFFCC',
      error: '#FF3366',
      warning: '#FFAA00',
    })
  })
})

describe('mapping one kit colour', () => {
  const tokens = readTokens(themeCss)

  // the ends of the grey rows in the colour table in docs/redesign/map.md
  it.each([
    ['#FFFFFF', '#CCFFCC'],
    ['#000000', '#001100'],
  ])('puts the grey %s at the end of the green ramp as %s', (kit, arcade) => {
    expect(mapColour(kit, tokens)).toBe(arcade)
  })

  // relative luminance as WCAG 2 defines it
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }

  // Tom, 17 Dec: greys keep their own lightness and just go green
  it.each(['#ECEFF6', '#DCE3EE', '#A9B3C4', '#586170', '#596270', '#3B424E', '#2D323B', '#272D36'])(
    'keeps the lightness of the grey %s and turns it green',
    (kit) => {
      const got = mapColour(kit, tokens)
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(got.slice(i, i + 2), 16))
      expect(r).toBe(b)
      expect(g).toBeGreaterThan(r)
      expect(luminance(got) / luminance(kit)).toBeGreaterThan(0.9)
      expect(luminance(got) / luminance(kit)).toBeLessThan(1.1)
    },
  )

  it.each(['#1A1A1A', '#0E1013', '#0A0A0A'])('keeps the near-black %s on the dark end of the ramp', (kit) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(mapColour(kit, tokens).slice(i, i + 2), 16))
    expect([r, b]).toEqual([0, 0])
    expect(g).toBeGreaterThanOrEqual(0x11)
    expect(g).toBeLessThanOrEqual(0x33)
  })

  // the lime rows: paler moves towards light, darker keeps the kit's ratio
  it.each([
    ['#A6F04A', '#00FF00'],
    ['#C8FA7A', '#35FF35'],
    ['#D2FA96', '#56FF56'],
    ['#5D941A', '#009D00'],
    ['#4A7A12', '#008200'],
  ])('keeps the shade of lime %s as %s, so a gradient stays a gradient', (kit, arcade) => {
    expect(mapColour(kit, tokens)).toBe(arcade)
  })

  it.each([
    ['#35D6E8', '#00FFAA'],
    ['#FFB020', '#FFAA00'],
    ['#DC2626', '#FF3366'],
  ])('moves the kit colour %s onto its token as %s', (kit, arcade) => {
    expect(mapColour(kit, tokens)).toBe(arcade)
  })

  // Tom, 17 Dec: the darkest red stop should be darker, about #6B152B
  it('makes the darkest red stop #5C0000 darker than the stop above it, #8B0000', () => {
    const sum = (hex) => [1, 3, 5].reduce((total, i) => total + parseInt(hex.slice(i, i + 2), 16), 0)
    expect(mapColour('#5C0000', tokens)).toBe('#6B152B')
    expect(sum(mapColour('#5C0000', tokens))).toBeLessThan(sum(mapColour('#8B0000', tokens)))
  })

  it.each([
    ['#35D6E8', 'error', '#FF3366'],
    ['#A6F04A', 'error', '#FF3366'],
    ['#FFB020', 'primary', '#00FF00'],
    ['#DC2626', 'secondary', '#003300'],
  ])('forces %s onto --matrix-%s as %s', (kit, forced, arcade) => {
    expect(mapColour(kit, tokens, forced)).toBe(arcade)
  })

  it('leaves a grey on the ramp when a tone is forced', () => {
    expect(mapColour('#586170', tokens, 'error')).toBe(mapColour('#586170', tokens))
  })

  const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

  it.each([
    ['#7EEBF7', '#00FFAA'],
    ['#FFD475', '#FFAA00'],
    ['#EF4444', '#FF3366'],
  ])('lands the paler stop %s between its token %s and --matrix-light', (kit, token) => {
    const got = channels(mapColour(kit, tokens))
    const from = channels(token)
    const to = channels('#CCFFCC')
    got.forEach((c, i) => expect(c).toBeGreaterThanOrEqual(Math.min(from[i], to[i])))
    got.forEach((c, i) => expect(c).toBeLessThanOrEqual(Math.max(from[i], to[i])))
    expect(got).not.toEqual(from)
  })

  it.each([
    ['#147380', '#00FFAA'],
    ['#8A5200', '#FFAA00'],
    ['#9E0B0B', '#FF3366'],
  ])('makes the darker stop %s a darker %s with the same hue', (kit, token) => {
    const got = channels(mapColour(kit, tokens))
    const from = channels(token)
    const k = got[0] + got[1] + got[2]
    const t = from[0] + from[1] + from[2]
    expect(k).toBeLessThan(t)
    got.forEach((c, i) => expect(c / k).toBeCloseTo(from[i] / t, 1))
  })
})

describe('recolouring an SVG', () => {
  const tokens = readTokens(themeCss)

  it('maps every colour attribute, stops and short hex too, and leaves references alone', () => {
    const svg = '<defs><linearGradient id="abc"><stop stop-color="#A6F04A"/></linearGradient></defs>'
      + '<rect fill="#000" stroke="#FFFFFF"/><path fill="url(#abc)" stroke="#DC2626"/>'
    expect(recolourSvg(svg, tokens)).toBe(
      '<defs><linearGradient id="abc"><stop stop-color="#00FF00"/></linearGradient></defs>'
      + '<rect fill="#001100" stroke="#CCFFCC"/><path fill="url(#abc)" stroke="#FF3366"/>',
    )
  })

  it.each([
    '<rect fill="white"/>',
    '<stop stop-color="rgb(166, 240, 74)"/>',
    '<filter><feFlood flood-color="#A6F04A80"/></filter>',
  ])('refuses a colour it cannot map, so nothing slips through in the kit\'s own hue: %s', (svg) => {
    expect(() => recolourSvg(svg, tokens)).toThrow(/unmapped colour/)
  })

  it('touches only colour attributes, never a fragment link that looks like hex', () => {
    const svg = '<use href="#abc"/><a xlink:href="#bad"/>'
    expect(recolourSvg(svg, tokens)).toBe(svg)
  })

  it('lets none, transparent and references through', () => {
    const svg = '<rect fill="none" stroke="transparent"/><path fill="url(#a)" stroke="currentColor"/>'
    expect(recolourSvg(svg, tokens)).toBe(svg)
  })
})
