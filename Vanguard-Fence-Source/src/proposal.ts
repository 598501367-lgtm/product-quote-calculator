import { jsPDF } from 'jspdf'
import type { Settings } from './model'

const ink = '#111B24',
  muted = '#4C5E6D',
  rule = '#D1DBE2',
  yellow = '#F9BC00'
const L = 38,
  R = 574,
  center = 306
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const units = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

// Draw a representative section rather than compressing a long run to the page width.
function elevation(doc: jsPDF, s: Settings) {
  const base = 251 + 4.5 * s.height + (s.barb ? 10 : 0)
  const x0 = 90,
    x1 = 536
  const scale = 9
  const top = base - s.height * scale
  const gate = s.gate * scale
  const mid = (x0 + x1) / 2
  const line = (x: number, y: number, a: number, b: number, color: string, w = 0.55) =>
    doc.setDrawColor(color).setLineWidth(w).line(x, y, a, b)
  const rect = (x: number, y: number, w: number, h: number, color: string) =>
    doc.setFillColor(color).rect(x, y, w, h, 'F')
  const label = (str: string, x: number, y: number) =>
    doc.setFont('courier', 'bold').setFontSize(9).setTextColor('#325B70').text(str, x, y, { align: 'center' })

  rect(L, 175, R - L, 178, '#F5F8FA')
  for (let i = 0; i < 41; i++)
    for (let j = 0; j < 13; j++) rect(45 + i * 13, 186 + j * 13, 0.85, 0.85, '#D6DFE5')
  line(x0 - 14, base + 1, x1 + 14, base + 1, '#637785', 0.83)
  doc.setLineWidth(0.45).setDrawColor('#9CAEB8')
  for (let x = x0 - 10; x < x1 + 13; x += 4.7) doc.moveTo(x, base + 2).lineTo(x - 3.7, base + 5.7)
  doc.stroke()

  // Intersect both families of diagonals with the fabric boundary.
  function fabric(a: number, b: number, t: number, h: number) {
    rect(a, t, b - a, h, '#EAF0F3')
    doc.setDrawColor(s.gauge === 9 ? '#536571' : '#687E8B').setLineWidth(s.gauge === 9 ? 0.48 : 0.34)
    const dx = h * 0.72
    for (let u = a - dx; u < b; u += 5.8) {
      const v = Math.max(a, u),
        w = Math.min(b, u + dx)
      const vY = (v - u) / 0.72,
        wY = (w - u) / 0.72
      doc.moveTo(v, t + vY).lineTo(w, t + wY)
      doc.moveTo(v, t + h - vY).lineTo(w, t + h - wY)
    }
    doc.stroke()
  }
  function pipe(x: number, y: number, a: number, b: number, d: number) {
    line(x, y, a, b, '#263540', d)
    line(x, y, a, b, '#A3B1BB', d * 0.62)
    line(x - 0.15, y - 0.24, a - 0.15, b - 0.24, '#EFF4F7', d * 0.2)
  }
  function post(x: number, terminal: boolean) {
    const d = terminal ? 5.5 : 3.4
    if (s.barb) pipe(x, top - 19, x, top, 1.9)
    pipe(x, top - 2, x, base + 1, d)
    rect(x - d * 0.65, top - 3.4, d * 1.3, 2.1, '#253947')
    for (const y of [top + 2, base - 7]) rect(x - d * 0.62, y, d * 1.24, 1.5, '#3F5261')
    if (s.method === 'concrete') rect(x - d * 0.86, base - 1, d * 1.72, 2, '#7C8A94')
  }
  function panels(a: number, b: number, n: number) {
    fabric(a, b, top + 1, base - top - 4)
    pipe(a, top, b, top, 2.8)
    line(a, base - 3, b, base - 3, '#435762', 0.85)
    for (let j = 0; j <= n; j++) post(a + (j * (b - a)) / n, j === 0 || j === n)
  }
  const marker = '#607F90'
  if (gate) {
    const a = mid - gate / 2,
      b = mid + gate / 2,
      t = top + 2,
      y = base - 4
    panels(x0, a, 2)
    panels(b, x1, 2)
    for (const [hinge, end] of [
      [a + 5, mid - 1.6],
      [b - 5, mid + 1.6],
    ]) {
      const p = Math.min(hinge, end),
        q = Math.max(hinge, end)
      fabric(p, q, t, y - t)
      pipe(hinge, t + 1, end, y - 1, 2.1)
      for (const x of [hinge, end]) pipe(x, t, x, y, 2.6)
      for (const Y of [t, y]) pipe(p - 1, Y, q + 1, Y, 2.6)
      for (const Y of [t + 7, y - 8]) rect(hinge < mid ? hinge - 5 : hinge - 1, Y, 6, 3, '#20313C')
    }
    rect(mid - 4.5, (t + y) / 2 - 3.6, 9, 7.2, ink)
    rect(mid - 3.5, (t + y) / 2 - 2.6, 7, 5.2, yellow)
    for (const x of [a, b]) {
      line(x, base + 7, x, base + 18, marker)
      line(x - 2.8, base + 17, x + 2.8, base + 11, marker, 1)
    }
    line(a, base + 14, b, base + 14, marker)
    label(s.gate + ' ft gate opening', mid, base + 28)
  } else {
    panels(x0, x1, 5)
    label('Continuous run', mid, base + 25)
  }
  if (s.barb) {
    for (const y of [top - 6, top - 12, top - 18]) {
      const runs = gate
        ? [
            [x0, mid - gate / 2],
            [mid + gate / 2, x1],
          ]
        : [[x0, x1]]
      for (const [a, b] of runs) {
        line(a, y, b, y, '#3F5560', 0.56)
        for (let x = a + 6; x < b - 1.2; x += 13.5) {
          line(x - 1.2, y - 1.4, x + 1.2, y + 1.4, '#415768', 0.54)
          line(x - 1.2, y + 1.4, x + 1.2, y - 1.4, '#415768', 0.54)
        }
      }
    }
  }
  for (const y of [top, base]) {
    line(68, y, x0 - 6, y, marker)
    line(70, y + 3, 76, y - 3, marker, 1)
  }
  line(73, top, 73, base, marker)
  label(s.height + ' ft', 57, (top + base) / 2 + 3)
  doc
    .setDrawColor(rule)
    .setLineWidth(0.5)
    .rect(L, 175, R - L, 178, 'S')
}

/** Only client-facing scope and the proposed price are included in the document. */
export function makeProposal(s: Settings): Uint8Array<ArrayBuffer> {
  if (!(s.length > s.gate && s.bid > 0 && Number.isFinite(s.bid)))
    throw new Error('Enter a valid run length and bid amount.')
  const d = new jsPDF({ unit: 'pt', format: 'letter', compress: true, putOnlyUsedFonts: true, precision: 3 })
  d.setProperties({
    title: 'VP-1048 | Commercial chain-link fence',
    author: 'Vanguard Perimeter',
    subject: 'Sample proposal',
  })
  function text(
    str: string,
    x: number,
    y: number,
    pt: number,
    face: 'regular' | 'bold' | 'mono' | 'total' = 'regular',
    color = ink,
    right = false,
    width = R - L,
  ) {
    d.setFont(
      face === 'mono' || face === 'total' ? 'courier' : 'helvetica',
      face === 'bold' || face === 'total' ? 'bold' : 'normal',
    )
    d.setFontSize(pt).setTextColor(color)
    d.setFontSize(Math.min(pt, (pt * width) / Math.max(1, d.getTextWidth(str))))
    d.text(str, x, y, { align: right ? 'right' : 'left' })
  }
  function divider(y: number, start = L, end = R, c = rule, w = 0.55) {
    d.setDrawColor(c).setLineWidth(w).line(start, y, end, y)
  }
  function logo(coords: number[][], color: string) {
    d.setFillColor(color).lines(
      coords.slice(1).map(([x, y], i) => [(x - coords[i][0]) * 0.89, (y - coords[i][1]) * 0.89]),
      L + coords[0][0] * 0.89,
      30 + coords[0][1] * 0.89,
      [1, 1],
      'F',
      true,
    )
  }
  logo(
    [
      [0, 2],
      [9, 2],
      [16, 21],
      [26, 2],
      [35, 2],
      [20, 30],
      [11, 30],
    ],
    '#090C0F',
  )
  logo(
    [
      [30, 14],
      [39, 14],
      [30, 30],
      [21, 30],
    ],
    yellow,
  )
  d.setCharSpace(0.38)
  text('VANGUARD', L + 42, 42, 12.4, 'bold')
  d.setCharSpace(1.66)
  text('PERIMETER', L + 42, 54, 9, 'bold')
  d.setCharSpace(0)
  text('Sample proposal', R, 41, 15, 'bold', ink, true)
  text('VP-1048', R, 55, 10, 'mono', muted, true)
  divider(73, L, R, ink, 1)
  text('Commercial chain-link fence', L, 106, 23, 'bold')
  text('Prepared for', L, 130, 9.6, 'regular', muted)
  const client = s.client.trim().replace(/[\x00-\x1f\x7f]+/g, ' ') || 'Prospective customer'
  // Standard PDF fonts do not contain Asian scripts. Use browser fonts for those names.
  if (/[^\u0020-\u00ff\u2013\u2014\u2018-\u201d]/.test(client) && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = 1000
    canvas.height = 60
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 1000, 60)
    ctx.font = 'bold 42px Arial, sans-serif'
    ctx.fillStyle = ink
    ctx.fillText(client, 0, 44, 1000)
    d.addImage(canvas.toDataURL('image/png'), 'PNG', L + 63, 119, 250, 15)
  } else text(client, L + 63, 130, 10.5, 'bold', ink, false, 250)
  text(
    new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    R,
    130,
    10,
    'regular',
    muted,
    true,
  )
  text('Typical section', L, 165, 10.8, 'bold')
  text('Schematic only. Verify dimensions on site.', R, 165, 8.8, 'regular', muted, true)
  elevation(d, s)
  const total = units.format(s.length)
  const net = units.format(s.length - s.gate)
  const details = [
    ['Total run', total + ' LF'],
    ['Fabric height', s.height + ' ft'],
    ['Wire gauge', s.gauge + ' ga'],
    ['Post setting', s.method === 'concrete' ? 'Concrete' : 'Driven'],
    ['Gate opening', s.gate ? s.gate + ' ft' : 'None'],
  ]
  details.forEach(([k, v], i) => {
    const x = [L, 149, 258, 363, 479][i]
    text(k, x, 377, 9, 'regular', muted)
    text(v, x, 393, 11.4, 'bold')
  })
  divider(410)
  text('Scope of work', L, 434, 13, 'bold')
  const rows = [
    ['Fencing', net + ' LF of chain-link fabric, posts, rails and fittings.'],
    [
      'Access',
      s.gate ? 'One ' + s.gate + ' ft double swing gate with hinges and latch.' : 'No gate is included.',
    ],
    [
      'Top treatment',
      s.barb
        ? 'Three strands of barbed wire along ' + net + ' LF of fencing.'
        : 'No barbed wire is included.',
    ],
    [
      'Existing fence',
      s.tearout ? 'Remove and haul away ' + total + ' LF of existing fence.' : 'Removal is excluded.',
    ],
  ]
  rows.forEach(([k, v], i) => {
    const y = 457 + i * 22
    text(k, L, y, 9.8, 'regular', muted)
    text(v, L + 122, y, 10.3, 'regular', ink, false, R - L - 122)
  })
  d.setFillColor('#EFF3F6').rect(L, 531, R - L, 69, 'F')
  d.setFillColor(yellow).rect(L, 531, 3.2, 69, 'F')
  text('Total proposal (' + s.currency + ')', L + 15, 559, 13, 'bold')
  text('Installation and delivery included. Tax excluded.', L + 15, 581, 9.2, 'regular', muted)
  text(dollars.format(s.bid), R - 14, 560, 21, 'total', ink, true, 238)
  text(dollars.format(s.bid / s.length) + ' per LF on average', R - 14, 581, 9.6, 'regular', muted, true)
  text('Site review', L, 628, 11.6, 'bold')
  text(
    s.gate
      ? 'Before work begins, confirm the fence line and property boundaries, verify the gate location and'
      : 'Before work begins, confirm the fence line and property boundaries and',
    L,
    646,
    10,
    'regular',
    muted,
  )
  text(
    'check the status of public and private utility markings. These checks are pending.',
    L,
    660,
    10,
    'regular',
    muted,
  )
  divider(714, L, center + 52, muted)
  divider(714, center + 80, R, muted)
  text('Customer signature', L, 728, 9, 'regular', muted)
  text('Date', center + 80, 728, 9, 'regular', muted)
  divider(744)
  text(
    'For demonstration only. All prices and dimensions are illustrative. This sample is nonbinding.',
    L,
    760,
    8.4,
    'regular',
    muted,
  )
  text('1 / 1', R, 760, 8.5, 'mono', muted, true)
  return new Uint8Array(d.output('arraybuffer'))
}
