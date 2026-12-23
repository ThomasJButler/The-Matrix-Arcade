export const packAtlas = (rects, pad, maxSide) => {
  let best = null
  for (let width = 64; width <= maxSide; width *= 2) {
    const packed = shelfPack(rects, width, pad)
    if (!packed || packed.height > maxSide) continue
    if (!best || packed.width * packed.height < best.width * best.height) best = packed
  }
  if (!best) throw new Error(`the atlas does not fit in ${maxSide}x${maxSide}`)
  return best
}

const tallestFirst = (a, b) => b.h - a.h || b.w - a.w || (a.name < b.name ? -1 : 1)

export const shelfPack = (rects, width, pad) => {
  const frames = {}
  let x = 0
  let y = 0
  let shelf = 0
  for (const r of [...rects].sort(tallestFirst)) {
    const w = r.w + pad * 2
    const h = r.h + pad * 2
    if (w > width) return null
    if (x + w > width) {
      x = 0
      y += shelf
      shelf = 0
    }
    frames[r.name] = { x: x + pad, y: y + pad, w: r.w, h: r.h }
    x += w
    shelf = Math.max(shelf, h)
  }
  return { width, height: y + shelf, frames }
}
