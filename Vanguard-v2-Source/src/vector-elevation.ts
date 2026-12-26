import type { jsPDF } from 'jspdf'

// This deliberately handles only the geometry used by Elevation.tsx. All positions
// come from the rendered SVG, so the PDF never needs a second fence layout model.
export function vectorElevation(doc: jsPDF, svg: SVGSVGElement, left: number, top: number, width: number) {
  const s = width / 900
  const defs = new Map(Array.from(svg.querySelectorAll('defs > [id]'), (e) => [e.id, e]))
  const num = (e: Element, k: string, fallback = 0) => Number(e.getAttribute(k) ?? fallback)
  const numbers = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g
  const reference = (str: string) => defs.get(str.slice(5, -1))
  const stop = (g: Element | undefined, i: number) => g?.children[i]?.getAttribute('stop-color') || '#292e30'
  const tone = (str: string) => (str.startsWith('url(') ? stop(reference(str), 1) : str)
  doc.saveGraphicsState()
  doc.setFillColor('#F7F9FB').rect(left, top, width, 310 * s, 'F')
  doc.setFillColor('#D6DEE6')
  for (let X = 10; X < 900; X += 16)
    for (let Y = 11; Y < 310; Y += 16) doc.rect(left + X * s, top + Y * s, 1.35 * s, 1.35 * s, 'F')

  function draw(el: Element, dx: number, dy: number, inherited: string) {
    const tag = el.localName
    if (tag === 'defs') return
    const tf = el.getAttribute('transform') || ''
    const tr = tf.match(/translate\(([^)]+)\)/)?.[1].match(numbers)
    const tx = dx + Number(tr?.[0] || 0),
      ty = dy + Number(tr?.[1] || 0)
    const X = (v: number) => left + (tx + v) * s,
      Y = (v: number) => top + (ty + v) * s
    const fill = el.getAttribute('fill') || inherited
    const stroke = el.getAttribute('stroke') || 'none'
    const hasFill = fill !== 'none',
      hasStroke = stroke !== 'none'
    const style = hasStroke ? (hasFill ? 'FD' : 'S') : 'F'
    const pen = () => doc.setDrawColor(tone(stroke)).setLineWidth(num(el, 'stroke-width', 1) * s)
    if (tag === 'g' || tag === 'svg') {
      for (const child of Array.from(el.children)) draw(child, tx, ty, fill)
      return
    }
    const x = X(num(el, 'x')),
      y = Y(num(el, 'y'))
    if (tag === 'text') {
      const vertical = tf.includes('rotate(-90)')
      const label = (el.textContent || '').replace(/[–—]/g, '-')
      doc
        .setFont('courier', 'bold')
        .setTextColor(tone(fill))
        .setFontSize(s * num(el, 'font-size', 14))
      const half = doc.getTextWidth(label) / 2
      if (vertical) doc.text(label, x, y + half, { angle: 90 })
      else doc.text(label, x - half, y)
      return
    }
    if (hasStroke) pen()
    if (hasFill) doc.setFillColor(tone(fill))
    if (tag === 'circle') {
      doc.circle(X(num(el, 'cx')), Y(num(el, 'cy')), num(el, 'r') * s, style)
    } else if (tag === 'rect') {
      const w = num(el, 'width') * s,
        h = num(el, 'height') * s
      const def = reference(fill)
      if (def?.localName === 'pattern') {
        const stepX = num(def, 'width', 7),
          stepY = num(def, 'height', 7)
        if (def.id.endsWith('mesh')) {
          doc.setFillColor('#EDF2F5').rect(x, y, w, h, 'F')
          doc.setDrawColor('#384147').setLineWidth(num(def.querySelector('path')!, 'stroke-width', 1) * s)
          for (let i = X(0.5); i < x + w; i += stepX * s) if (i >= x) doc.moveTo(i, y).lineTo(i, y + h)
          for (let j = Y(0.55); j < y + h; j += stepY * s) if (j >= y) doc.moveTo(x, j).lineTo(x + w, j)
          doc.stroke()
        } else {
          doc.setDrawColor('#a6b1ba').setLineWidth(s)
          for (let i = 0; i + h <= w; i += stepX * s) doc.moveTo(x + i, y + h).lineTo(x + i + h, y)
          doc.stroke()
        }
        if (hasStroke) pen().rect(x, y, w, h, 'S')
      } else {
        const r = Math.min(w / 2, h / 2, num(el, 'rx') * s)
        if (r > 0) doc.roundedRect(x, y, w, h, r, r, style)
        else doc.rect(x, y, w, h, style)
        // Keep slim highlight and shade strips as vectors even on the longest run.
        if (def?.id.endsWith('coat')) {
          doc.setFillColor(stop(def, 2)).rect(x + w * 0.18, y + w * 0.07, w * 0.12, h - w * 0.14, 'F')
          doc.setFillColor(stop(def, 0)).rect(x + w * 0.84, y + w * 0.07, w * 0.13, h - w * 0.14, 'F')
        }
        if (def?.id.endsWith('steel')) doc.setFillColor(stop(def, 0)).rect(x, y, w, h * 0.18, 'F')
      }
    } else if (tag === 'path') {
      // The elevation uses explicit straight-line commands with absolute or relative points.
      const tokens = (el.getAttribute('d') || '').match(new RegExp(numbers.source + '|[a-zA-Z]', 'g')) || []
      let i = 0,
        a = 0,
        b = 0,
        origX = 0,
        origY = 0
      while (i < tokens.length) {
        const op = tokens[i++],
          cmd = op.toUpperCase(),
          relative = op !== cmd
        if (cmd === 'Z') {
          doc.close()
          a = origX
          b = origY
          continue
        }
        if (!['M', 'L', 'V', 'H'].includes(cmd)) throw new Error('Unsupported drawing segment.')
        if (cmd !== 'V') a = (relative ? a : 0) + Number(tokens[i++])
        if (cmd !== 'H') b = (relative ? b : 0) + Number(tokens[i++])
        if (cmd === 'M') {
          origX = a
          origY = b
          doc.moveTo(X(a), Y(b))
        } else doc.lineTo(X(a), Y(b))
      }
      if (hasStroke && hasFill) doc.fillStroke()
      else if (hasStroke) doc.stroke()
      else doc.fill()
    }
  }
  draw(svg, 0, 0, '#000000')
  doc.restoreGraphicsState()
}
