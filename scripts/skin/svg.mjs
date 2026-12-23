const refusals = [
  [/<script/i, 'a <script>'],
  [/foreignObject/i, 'a foreignObject'],
  [/\son[a-z]+\s*=/i, 'an on... event attribute'],
  [/href\s*=\s*["'](?!#)/i, 'an href that is not a #fragment'],
]

export const applyEdits = (svg, edits, label) =>
  edits.reduce((out, [from, to]) => {
    const count = out.split(from).length - 1
    if (count !== 1) throw new Error(`${label}: expected one ${from}, found ${count}`)
    return out.replace(from, () => to)
  }, svg)

export const sizeSvg = (svg, scale, label) => {
  const body = svg.slice(svg.indexOf('<svg'))
  const root = body.match(/^<svg[^>]*>/)?.[0] ?? ''
  const box = root.match(/viewBox="\s*0[\s,]+0[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/)
  if (!box) throw new Error(`${label}: no viewBox starting at 0 0 on the root <svg>`)
  const viewBox = { w: Number(box[1]), h: Number(box[2]) }
  const w = Math.round(viewBox.w * scale)
  const h = Math.round(viewBox.h * scale)
  const bare = root.replace(/\s(?:width|height|preserveAspectRatio)="[^"]*"/g, '').replace(/\s*\/?>$/, '')
  const sized = `${bare} width="${w}" height="${h}" preserveAspectRatio="none">`
  return { svg: sized + body.slice(root.length), w, h, viewBox }
}

export const checkSvg = (svg, label) => {
  for (const [pattern, what] of refusals) {
    if (pattern.test(svg)) throw new Error(`${label}: refused, it holds ${what}`)
  }
  return svg
}
