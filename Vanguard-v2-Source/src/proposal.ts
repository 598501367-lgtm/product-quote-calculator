import { vectorElevation } from './vector-elevation'
import { jsPDF } from 'jspdf'
import type { Quote } from './types'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const cash = (cents: number) => usd.format(cents / 100)
const ink = '#111921',
  muted = '#506071',
  border = '#D4DDE4'

export async function makeProposal(q: Quote, drawing: SVGSVGElement): Promise<Uint8Array<ArrayBuffer>> {
  if (q.lines.reduce((sum, l) => sum + l.amount, 0) !== q.price) {
    throw new Error('The quoted items do not add up to the total.')
  }
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true, putOnlyUsedFonts: true, precision: 4 })
  doc.setProperties({
    title: 'Vanguard Perimeter | ' + q.id,
    author: 'Vanguard Perimeter',
    subject: 'Illustrative quotation for Northstar Logistics',
  })
  const L = 36,
    R = doc.internal.pageSize.getWidth() - L,
    W = R - L
  function text(
    s: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    face: 'body' | 'bold' | 'mono' | 'amount' = 'body',
    right = false,
    width = W,
    tracking = 0,
  ) {
    const content = s.replace(/[–—‑]/g, '-').replace(/[×]/g, 'x').replace(/[→]/g, 'to')
    doc.setFont(
      face === 'mono' || face === 'amount' ? 'courier' : 'helvetica',
      face === 'amount' || face === 'bold' ? 'bold' : 'normal',
    )
    doc.setTextColor(color).setFontSize(size)
    const natural = doc.getTextWidth(content)
    const fitted = Math.min(
      size,
      (size * (width - Math.max(content.length - 1, 0) * tracking)) / Math.max(natural, 1),
    )
    doc.setFontSize(fitted)
    doc.text(content, x, y, { align: right ? 'right' : 'left', charSpace: tracking })
  }
  function caption(s: string, x: number, y: number) {
    text(s.toUpperCase(), x, y, 7.4, muted, 'bold', false, W, 0.75)
  }
  function rule(y: number, x1 = L, x2 = R, c = border, w = 0.6) {
    doc.setDrawColor(c).setLineWidth(w).line(x1, y, x2, y)
  }
  function polygon(coords: number[][], color: string) {
    const points = coords.slice(1).map(([x, y], i) => [(x - coords[i][0]) * 0.85, (y - coords[i][1]) * 0.85])
    doc
      .setFillColor(color)
      .lines(points, L + coords[0][0] * 0.85, 32 + coords[0][1] * 0.85, [1, 1], 'F', true)
  }
  polygon(
    [
      [0, 2],
      [9, 2],
      [16, 21],
      [26, 2],
      [35, 2],
      [20, 30],
      [11, 30],
    ],
    '#09090B',
  )
  polygon(
    [
      [30, 14],
      [39, 14],
      [30, 30],
      [21, 30],
    ],
    '#F5B900',
  )
  text('VANGUARD', L + 42, 43, 12, ink, 'bold', false, 114, 0.42)
  text('PERIMETER', L + 42, 55, 9, ink, 'bold', false, 114, 1.62)
  text('Sales quotation', R, 43, 16, ink, 'bold', true)
  text(q.id, R, 57, 10, muted, 'mono', true)
  rule(73, L, R, ink, 1)
  caption('Prepared for', L, 96)
  text('Northstar Logistics', L, 120, 20, ink, 'bold')
  const facts = [
    ['Issued', q.issued],
    ['Valid until', q.valid],
    ['Delivery terms', q.terms],
  ]
  facts.forEach(([label, value], i) => {
    text(label, 345, 95 + 15 * i, 9, muted)
    text(value, R, 95 + 15 * i, 9.5, ink, 'mono', true, 145)
  })
  rule(142)
  text(q.product, L, 165, 13, ink, 'bold', false, 360)
  text('Front elevation', R, 165, 9, muted, 'body', true)
  const viewY = 178,
    viewH = (W * 310) / 900
  vectorElevation(doc, drawing, L, viewY, W)
  doc.setDrawColor(border).setLineWidth(0.6).rect(L, viewY, W, viewH)
  const cfg = q.config
  const specs: [string, string, number, number][] = [
    ['Span', cfg.span.toFixed(1) + ' m', L, 69],
    ['Height', cfg.height.toFixed(1) + ' m', L + 86, 69],
    ['Corners', String(cfg.corners), L + 171, 59],
    ['Gates', String(Number(cfg.swing) + Number(cfg.slide)), L + 247, 48],
    ['Finish', q.finish, L + 316, W - 316],
  ]
  for (const [k, v, x, w] of specs) {
    caption(k, x, 378)
    text(v, x, 394, 10, ink, 'mono', false, w)
  }
  const partNames: Record<string, string> = {
    panel: cfg.kind === 'barrier' ? 'rail assembly' : 'panel',
    post: 'post',
    slide: 'sliding gate',
    swing: 'swing gate',
    base: 'base plate',
    bolt: 'anchor bolt',
    fix: 'fixing kit',
  }
  const spares = (q.parts || [])
    .filter((p) => p.qty > p.auto)
    .map((p) => {
      const n = p.qty - p.auto
      const label = partNames[p.key] || p.name.toLowerCase()
      return n + ' ' + (n === 1 ? label : label.endsWith('y') ? label.slice(0, -1) + 'ies' : label + 's')
    })
    .join(', ')
  if (spares) {
    text('Spares included', L, 414, 8.5, muted, 'bold')
    text(spares, L + 78, 414, 8.75, ink, 'body', false, W - 78)
  }
  const top = spares ? 455 : 435
  const rowHeight = Math.min(54, (650 - top) / Math.max(q.lines.length, 1))
  doc.setFillColor('#EDF1F4').rect(L, top - 25, W, 25, 'F')
  caption('Proposed scope', L + 10, top - 9)
  text('AMOUNT (USD)', R - 10, top - 9, 7.6, muted, 'bold', true, 110)
  q.lines.forEach((line, i) => {
    const y = top + i * rowHeight
    const mid = y + rowHeight / 2
    text(line.name, L + 10, mid - 2, 10, ink, 'bold', false, W - 160)
    text(line.detail, L + 10, mid + 10, 9, muted, 'body', false, W - 160)
    text(cash(line.amount), R - 10, mid + 3.5, 10.5, ink, 'mono', true, 118)
    rule(y + rowHeight)
  })
  const baseline = top + q.lines.length * rowHeight
  rule(baseline, L, R, ink, 0.95)
  text('Total (USD)', L + 10, baseline + 29, 12, ink, 'bold')
  text(
    cfg.freight ? 'Freight included / Tax excluded' : 'Freight excluded / Tax excluded',
    L + 95,
    baseline + 29,
    9,
    muted,
  )
  text(cash(q.price), R - 10, baseline + 31, 20, ink, 'amount', true)
  rule(baseline + 45)
  caption('Acceptance', L, 728)
  rule(766, L, L + 300, muted)
  rule(766, R - 145, R, muted)
  text('Authorized signature', L, 780, 9, muted)
  text('Date', R - 145, 780, 9, muted)
  text(
    'Illustrative quotation only. Sample prices and dimensions do not constitute a binding offer.',
    L,
    808,
    8,
    muted,
  )
  text('1 / 1', R, 808, 8, muted, 'mono', true)
  return new Uint8Array(doc.output('arraybuffer'))
}
