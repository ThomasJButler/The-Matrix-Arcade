import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { readTokens, recolourSvg } from './colour.mjs'
import { applyEdits, checkSvg, sizeSvg } from './svg.mjs'
import { packAtlas, shelfPack } from './pack.mjs'
import { encodePng } from './png.mjs'
import { atlasJson, caps, checkBuilt, cssFile, cssRules, frameNames, pngSize, scale9Borders } from './atlas.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const bought = join(root, 'desiredassets/bought')
const out = join(root, 'public/assets/skin')
const stylesheet = join(root, 'src/styles/skin.css')
const manifest = JSON.parse(readFileSync(join(root, 'scripts/skin/manifest.json'), 'utf8'))

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`

const toPng = ({ w, h, b64 }) => encodePng(w, h, Buffer.from(b64, 'base64'))

const fail = (message) => {
  console.error(`skin: ${message}`)
  process.exit(1)
}

const checkOutputs = () => {
  const atlas = JSON.parse(readFileSync(join(out, 'ui.json'), 'utf8'))
  const png = readFileSync(join(out, 'ui.png'))
  const { width, height } = pngSize(png, 'ui.png')
  const cssDir = join(out, 'css')
  const cssBytes = readdirSync(cssDir).filter((f) => f.endsWith('.png')).reduce((sum, f) => sum + statSync(join(cssDir, f)).size, 0)
  return {
    problems: checkBuilt({ names: frameNames(manifest.parts), atlas, png: { bytes: png.length, width, height }, cssBytes }),
    summary: `ui.png ${width}x${height} ${kb(png.length)}, ${Object.keys(atlas.frames).length} frames; CSS slices ${kb(cssBytes)}`,
  }
}

const states = (part) =>
  part.states
    ? Object.entries(part.states).map(([state, s]) => ({ frame: `${part.name}.${state}`, state, ...s }))
    : [{ frame: part.name, file: part.file, edits: part.edits }]

const readSvg = (kitDir, part, s, tokens) => {
  const label = `${part.name}: ${s.file}`
  const raw = checkSvg(readFileSync(join(kitDir, s.file), 'utf8'), label)
  const edited = applyEdits(raw, s.edits ?? [], label)
  return checkSvg(recolourSvg(edited, tokens, s.tone ?? part.tone), label)
}

// runs inside the page: nothing here may load a URL but its own blobs
const installPage = () => {
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  const drawn = new Map()
  const fromBlob = async (parts, type) => {
    const bitmap = await createImageBitmap(new Blob(parts, { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const c = canvas(bitmap.width, bitmap.height)
    c.getContext('2d').drawImage(bitmap, 0, 0)
    return c
  }
  const fromSvg = async (svg, w, h) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    const img = new Image()
    img.src = url
    await img.decode()
    URL.revokeObjectURL(url)
    const c = canvas(w, h)
    c.getContext('2d').drawImage(img, 0, 0, w, h)
    return c
  }
  const fromBase64 = (b64) => fromBlob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))], 'image/png')
  // raw RGBA goes back to node, whose encoder packs tighter
  const png = (c) => {
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let text = ''
    for (let i = 0; i < data.length; i += 0x8000) text += String.fromCharCode.apply(null, data.subarray(i, i + 0x8000))
    return { w: c.width, h: c.height, b64: btoa(text) }
  }
  const sliced = (ctx, src, b, x, y, w, h) => {
    const sw = src.width
    const sh = src.height
    // Phaser's NineSlice cut: corners fixed, edges and centre stretched
    const [l, r, t, bo] = [b.x, sw - b.x - b.w, b.y, sh - b.y - b.h]
    const cols = [[0, l, 0, l], [l, b.w, l, w - l - r], [sw - r, r, w - r, r]]
    const three = t === 0 && b.h === sh
    const rows = three ? [[0, sh, 0, sh]] : [[0, t, 0, t], [t, b.h, t, h - t - bo], [sh - bo, bo, h - bo, bo]]
    for (const [sx, sW, dx, dW] of cols) {
      for (const [sy, sH, dy, dH] of rows) {
        if (sW > 0 && sH > 0 && dW > 0 && dH > 0) ctx.drawImage(src, sx, sy, sW, sH, x + dx, y + dy, dW, dH)
      }
    }
  }
  const guides = (ctx, f, x, y, s) => {
    ctx.strokeStyle = '#FF00FF'
    ctx.lineWidth = 1
    const line = (x1, y1, x2, y2) => {
      ctx.beginPath()
      ctx.moveTo(Math.round(x1) + 0.5, Math.round(y1) + 0.5)
      ctx.lineTo(Math.round(x2) + 0.5, Math.round(y2) + 0.5)
      ctx.stroke()
    }
    const b = f.borders
    for (const gx of b ? [b.x, b.x + b.w] : f.segments ?? []) line(x + gx * s, y, x + gx * s, y + f.h * s)
    if (b && !(b.y === 0 && b.h === f.h)) for (const gy of [b.y, b.y + b.h]) line(x, y + gy * s, x + f.w * s, y + gy * s)
  }
  window.skin = {
    drawSvgs: async (items) => {
      for (const { key, svg, w, h } of items) drawn.set(key, await fromSvg(svg, w, h))
    },
    drawPngs: async (items) => {
      for (const { key, b64 } of items) drawn.set(key, await fromBase64(b64))
    },
    encode: (keys) => keys.map((key) => png(drawn.get(key))),
    atlas: ({ width, height, pad, frames }) => {
      const c = canvas(width, height)
      const ctx = c.getContext('2d')
      ctx.imageSmoothingEnabled = false
      for (const [key, { x, y, w, h }] of Object.entries(frames)) {
        const src = drawn.get(key)
        ctx.drawImage(src, x, y)
        // extrude edges into the gutter: linear sampling never sees a neighbour
        ctx.drawImage(src, 0, 0, w, 1, x, y - pad, w, pad)
        ctx.drawImage(src, 0, h - 1, w, 1, x, y + h, w, pad)
        ctx.drawImage(src, 0, 0, 1, h, x - pad, y, pad, h)
        ctx.drawImage(src, w - 1, 0, 1, h, x + w, y, pad, h)
        ctx.drawImage(src, 0, 0, 1, 1, x - pad, y - pad, pad, pad)
        ctx.drawImage(src, w - 1, 0, 1, 1, x + w, y - pad, pad, pad)
        ctx.drawImage(src, 0, h - 1, 1, 1, x - pad, y + h, pad, pad)
        ctx.drawImage(src, w - 1, h - 1, 1, 1, x + w, y + h, pad, pad)
      }
      return png(c)
    },
    nearest: (key, w, h) => {
      const c = canvas(w, h)
      const ctx = c.getContext('2d')
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(drawn.get(key), 0, 0, w, h)
      return png(c)
    },
    skyline: ({ layers, width, rooftops }) => {
      const first = drawn.get(layers[0].key)
      const height = Math.round((first.height * width) / first.width)
      const flat = canvas(first.width, first.height)
      const fctx = flat.getContext('2d')
      for (const { key, colour } of layers) {
        const src = drawn.get(key)
        const data = src.getContext('2d').getImageData(0, 0, src.width, src.height)
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16))
        for (let i = 0; i < data.data.length; i += 4) {
          data.data[i] = r
          data.data[i + 1] = g
          data.data[i + 2] = b
        }
        const tinted = canvas(src.width, src.height)
        tinted.getContext('2d').putImageData(data, 0, 0)
        fctx.drawImage(tinted, 0, 0)
      }
      const scaled = canvas(width, height)
      const sctx = scaled.getContext('2d')
      sctx.imageSmoothingEnabled = false
      sctx.drawImage(flat, 0, 0, width, height)
      const alpha = sctx.getImageData(0, 0, width, height).data
      const filled = (y) => {
        for (let x = 0; x < width; x++) if (alpha[(y * width + x) * 4 + 3]) return true
        return false
      }
      let top = 0
      while (top < height - 1 && !filled(top)) top++
      // only the rooftops: the rest of the city is solid below them
      const strip = canvas(width, Math.min(rooftops, height - top))
      strip.getContext('2d').drawImage(scaled, 0, -top)
      return png(strip)
    },
    contact: ({ width, height, cells }) => {
      const c = canvas(width, height)
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, width, height)
      ctx.font = '12px monospace'
      for (const f of cells) {
        const src = drawn.get(f.key)
        ctx.fillStyle = '#CCFFCC'
        ctx.fillText(f.name, f.x, f.y + 12)
        let x = f.x
        for (const s of f.scales) {
          ctx.imageSmoothingEnabled = s !== 1 || !f.pixel
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(src, x, f.y + 18, f.w * s, f.h * s)
          guides(ctx, f, x, f.y + 18, s)
          x += f.w * s + 16
        }
      }
      return png(c)
    },
    stretch: ({ width, height, rows }) => {
      const c = canvas(width, height)
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, width, height)
      ctx.font = '12px monospace'
      for (const row of rows) {
        for (const t of row.targets) {
          ctx.fillStyle = '#CCFFCC'
          ctx.fillText(`${row.name} ${t.w}x${t.h} (atlas px)`, t.x, t.y + 12)
          sliced(ctx, drawn.get(row.key), row.borders, t.x, t.y + 18, t.w, t.h)
        }
      }
      return png(c)
    },
  }
}

const contactLayout = (frames, extras) => {
  const cells = [
    ...frames.map((f) => ({ ...f, scales: [0.5, 1.5] })),
    ...extras.map((f) => ({ ...f, scales: [1], pixel: true })),
  ].map((f) => ({ ...f, cw: Math.ceil(f.scales.reduce((sum, s) => sum + f.w * s + 16, 0)), ch: Math.ceil(Math.max(...f.scales.map((s) => f.h * s)) + 30) }))
  const packed = shelfPack(cells.map((f) => ({ name: f.key, w: Math.max(f.cw, f.name.length * 8), h: f.ch })), 2400, 8)
  return { width: packed.width, height: packed.height, cells: cells.map((f) => ({ ...f, x: packed.frames[f.key].x, y: packed.frames[f.key].y })) }
}

const stretchLayout = (frames, names) => {
  let y = 8
  let width = 0
  const rows = names.map((name) => {
    const f = frames.find((frame) => frame.name === name)
    const b = f.borders
    const minW = f.w - b.w + 24
    const minH = f.h - b.h + 24
    const three = b.y === 0 && b.h === f.h
    const sizes = three
      ? [[minW, f.h], [f.w, f.h], [f.w * 3, f.h]]
      : [[minW, minH], [f.w * 2, Math.max(minH, Math.round(f.h * 0.5))], [Math.max(minW, Math.round(f.w * 0.6)), Math.round(f.h * 1.6)]]
    let x = 8
    const targets = sizes.map(([w, h]) => {
      const t = { x, y, w, h }
      x += Math.max(w, (name.length + 22) * 8) + 24
      return t
    })
    width = Math.max(width, x)
    y += Math.max(...sizes.map(([, h]) => h)) + 40
    return { name, key: f.key, borders: b, targets }
  })
  return { width, height: y, rows }
}

const build = async (sheetDir) => {
  if (!existsSync(bought)) {
    fail('desiredassets/bought/ is missing. The skin is drawn from the bought kit, which is never in git: put the downloads back there, or run with --check to test what is built.')
  }
  const kitsDir = join(bought, manifest.kit.folder)
  const kitName = existsSync(kitsDir) && readdirSync(kitsDir).sort().find((n) => n.startsWith(manifest.kit.startsWith))
  if (!kitName) fail(`no folder starting "${manifest.kit.startsWith}" in desiredassets/bought/${manifest.kit.folder}`)
  const kitDir = join(kitsDir, kitName)
  const tokens = readTokens(readFileSync(join(root, manifest.tokens), 'utf8'))

  const atlasItems = []
  const cssItems = []
  const frames = []
  for (const part of manifest.parts) {
    const scale = part.unit * 2
    for (const s of states(part)) {
      const svg = readSvg(kitDir, part, s, tokens)
      const sized = sizeSvg(svg, scale, `${part.name}: ${s.file}`)
      atlasItems.push({ key: s.frame, svg: sized.svg, w: sized.w, h: sized.h })
      const extra = {}
      const borders = scale9Borders(part, sized.w, sized.h, scale)
      if (borders) extra.scale9Borders = borders
      if (part.segments) extra.segments = part.segments.map((x) => Math.round(x * scale))
      frames.push({ name: s.frame, key: s.frame, w: sized.w, h: sized.h, borders, segments: extra.segments, extra })
      if (part.css) {
        const css = sizeSvg(svg, manifest.cssScale, s.file)
        cssItems.push({ key: `css:${cssFile(part.name, part.states ? s.state : undefined)}`, svg: css.svg, w: css.w, h: css.h })
      }
    }
  }

  const packed = packAtlas(frames.map((f) => ({ name: f.name, w: f.w, h: f.h })), manifest.pad, caps.atlasSide)
  const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 })
    await page.route('**/*', (route) => route.abort())
    await page.setContent('<!doctype html><title>skin</title>')
    await page.evaluate(installPage)

    await page.evaluate((items) => window.skin.drawSvgs(items), [...atlasItems, ...cssItems])
    const atlasPng = toPng(await page.evaluate((args) => window.skin.atlas(args), { ...packed, pad: manifest.pad }))
    const cssPngs = await page.evaluate((keys) => window.skin.encode(keys), cssItems.map((i) => i.key))

    const backdropItems = manifest.backdrops.files.map((f) => ({ key: `backdrop:${f}`, b64: readFileSync(join(kitDir, manifest.backdrops.from, f)).toString('base64') }))
    const games = Object.entries(manifest.games)
    const gameItems = games.flatMap(([id, g]) => [
      ...(g.skyline?.layers ?? []).map((l, i) => ({ key: `${id}:layer${i}`, b64: readFileSync(join(bought, l.file)).toString('base64') })),
      ...Object.entries(g.strips).map(([name, file]) => ({ key: `${id}:${name}`, b64: readFileSync(join(bought, file)).toString('base64') })),
    ])
    await page.evaluate((items) => window.skin.drawPngs(items), [...backdropItems, ...gameItems])
    const { width: bw, height: bh } = manifest.backdrops
    const backdropPngs = await Promise.all(backdropItems.map((i) => page.evaluate(([key, w, h]) => window.skin.nearest(key, w, h), [i.key, bw, bh])))
    const gamePngs = []
    for (const [id, g] of games) {
      // a game with only strips, such as sparks, has no skyline to build
      const layers = (g.skyline?.layers ?? []).map((l, i) => ({ key: `${id}:layer${i}`, colour: l.colour }))
      if (g.skyline) gamePngs.push({ path: `games/${id}/skyline.png`, png: toPng(await page.evaluate((args) => window.skin.skyline(args), { layers, width: g.skyline.width, rooftops: g.skyline.height })) })
      const names = Object.keys(g.strips)
      const strips = await page.evaluate((keys) => window.skin.encode(keys), names.map((n) => `${id}:${n}`))
      names.forEach((n, i) => gamePngs.push({ path: `games/${id}/${n}.png`, png: toPng(strips[i]) }))
    }

    for (const dir of ['css', 'backdrops', 'games']) rmSync(join(out, dir), { recursive: true, force: true })
    mkdirSync(join(out, 'css'), { recursive: true })
    mkdirSync(join(out, 'backdrops'), { recursive: true })
    writeFileSync(join(out, 'ui.png'), atlasPng)
    const json = atlasJson(packed, frames.map((f) => ({ name: f.name, ...f.extra })))
    writeFileSync(join(out, 'ui.json'), JSON.stringify(json, null, 2) + '\n')
    cssItems.forEach((item, i) => writeFileSync(join(out, 'css', item.key.slice(4)), toPng(cssPngs[i])))
    const cssParts = manifest.parts.filter((p) => p.css).map((p) => ({
      ...p,
      states: p.states && Object.keys(p.states),
      viewBox: sizeSvg(readSvg(kitDir, p, states(p)[0], tokens), 1, p.name).viewBox,
    }))
    writeFileSync(stylesheet, cssRules(cssParts, manifest.cssUnit, '/assets/skin/css', manifest.cssScale))
    manifest.backdrops.files.forEach((f, i) => writeFileSync(join(out, 'backdrops', f), toPng(backdropPngs[i])))
    for (const { path, png } of gamePngs) {
      mkdirSync(dirname(join(out, path)), { recursive: true })
      writeFileSync(join(out, path), png)
    }

    if (sheetDir) {
      mkdirSync(join(sheetDir, 'parts'), { recursive: true })
      const partPngs = await page.evaluate((keys) => window.skin.encode(keys), frames.map((f) => f.key))
      frames.forEach((f, i) => writeFileSync(join(sheetDir, 'parts', `${f.name}.png`), toPng(partPngs[i])))
      await page.evaluate((items) => window.skin.drawPngs(items), gamePngs.map((g) => ({ key: g.path, b64: g.png.toString('base64') })))
      const extras = gamePngs.map((g) => {
        const { width, height } = pngSize(g.png, g.path)
        return { name: g.path, key: g.path, w: width, h: height }
      })
      const contact = await page.evaluate((args) => window.skin.contact(args), contactLayout(frames, extras))
      writeFileSync(join(sheetDir, 'contact.png'), toPng(contact))
      const names = ['button.primary.normal', 'button.secondary.normal', 'panel.dialog', 'panel.screen', 'plate']
      const stretch = await page.evaluate((args) => window.skin.stretch(args), stretchLayout(frames, names))
      writeFileSync(join(sheetDir, 'stretch.png'), toPng(stretch))
      console.log(`skin: contact sheet, stretch sheet and ${frames.length} part PNGs in ${sheetDir}`)
    }
  } finally {
    await browser.close()
  }

  const games = gamesSummary()
  const { problems, summary } = checkOutputs()
  console.log(`skin: ${summary}`)
  console.log(`skin: ${games}`)
  if (problems.length) fail(problems.join('; '))
}

const gamesSummary = () => {
  const dir = join(out, 'games')
  const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.png')).sort()
  return files.map((f) => {
    const bytes = readFileSync(join(dir, f))
    const { width, height } = pngSize(bytes, f)
    return `games/${f} ${width}x${height} ${kb(bytes.length)}`
  }).join(', ')
}

const args = process.argv.slice(2)
if (args.includes('--check')) {
  let checked
  try {
    checked = checkOutputs()
  } catch (error) {
    fail(`cannot read the built skin: ${error.message}`)
  }
  if (checked.problems.length) fail(checked.problems.join('; '))
  console.log(`skin: ok, ${checked.summary}`)
} else {
  const sheetAt = args.indexOf('--sheet')
  if (sheetAt >= 0 && !args[sheetAt + 1]) fail('--sheet needs a folder to write the contact sheet to')
  await build(sheetAt >= 0 ? resolve(args[sheetAt + 1]) : undefined).catch((error) => fail(error.message))
}
