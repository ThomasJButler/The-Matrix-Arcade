const colourAttribute = /(\s(?:fill|stroke|stop-color|flood-color|lighting-color|color)=")([^"]*)"/g
const hexColour = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/
const passes = /^(none|transparent|currentColor|url\(#[^)]*\))$/

export const recolourSvg = (svg, tokens, forced) => {
  const left = new Set()
  const out = svg.replace(colourAttribute, (whole, name, value) => {
    if (hexColour.test(value)) return `${name}${mapColour(value, tokens, forced)}"`
    if (!passes.test(value)) left.add(value)
    return whole
  })
  if (left.size) throw new Error(`unmapped colour ${[...left].join(', ')}`)
  return out
}

const tokenNames = ['primary', 'secondary', 'accent', 'dark', 'light', 'error', 'warning']

const toRgb = (hex) => {
  const digits = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1)
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16))
}

const toHex = (rgb) => '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase()

const mix = (a, b, t) => {
  const k = Math.max(0, Math.min(1, t))
  return a.map((x, i) => x + (b[i] - x) * k)
}

const toHsv = ([r, g, b]) => {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const v = max / 255
  const s = max === 0 ? 0 : (max - min) / max
  const d = max - min || 1
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s, v }
}

// the kit's own colour for each family: its shades are measured against it
const families = [
  { from: 60, to: 165, token: 'primary', base: '#A6F04A' },
  { from: 165, to: 300, token: 'accent', base: '#35D6E8' },
  { from: 15, to: 60, token: 'warning', base: '#FFB020' },
]
const red = { token: 'error', base: '#DC2626' }

const familyOf = (h) => families.find((f) => h >= f.from && h < f.to) ?? red

export const mapColour = (hex, tokens, forced) => {
  const rgb = toRgb(hex)
  const { h, s, v } = toHsv(rgb)
  const dark = toRgb(tokens.dark)
  const secondary = toRgb(tokens.secondary)
  const light = toRgb(tokens.light)
  if (s < 0.25 || v < 0.22) {
    // a grey keeps its value and goes green, paler as it nears light
    const low = toHsv(secondary).v
    const green = v <= low ? 1 : 1 - ((1 - toHsv(light).s) * (v - low)) / (1 - low)
    return toHex([v * (1 - green), v, v * (1 - green)].map((c, i) => Math.max(c * 255, dark[i])))
  }
  const family = familyOf(h)
  const tone = toRgb(tokens[forced ?? family.token])
  const base = toHsv(toRgb(family.base))
  const paler = mix(tone, light, 1 - s / base.s)
  return toHex(paler.map((c) => c * Math.min(1, v / base.v)))
}

export const readTokens = (css) => {
  const tokens = {}
  for (const name of tokenNames) {
    const found = css.match(new RegExp(`--matrix-${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`))
    if (!found) throw new Error(`--matrix-${name} is not a six-digit colour in the theme`)
    tokens[name] = found[1].toUpperCase()
  }
  return tokens
}
