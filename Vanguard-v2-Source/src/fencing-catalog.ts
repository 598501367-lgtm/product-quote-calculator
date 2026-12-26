import type { Config, Part, Quote, SalesLine } from './types.ts'
export const products = {
  fence: {
    label: 'Mesh fence',
    name: 'Modular perimeter fence',
    sku: 'PNL',
    part: 'Welded mesh panel',
    price: 36500,
    kg: 31,
    post: 17800,
  },
  barrier: {
    label: 'Impact barrier',
    name: 'Heavy impact barrier',
    sku: 'RLS',
    part: 'Impact rail assembly',
    price: 49200,
    kg: 59,
    post: 24800,
  },
  enclosure: {
    label: 'Machine guard',
    name: 'Machine safety enclosure',
    sku: 'GRD',
    part: 'Machine guard panel',
    price: 41600,
    kg: 34,
    post: 15600,
  },
} as const
export const finishes: Record<
  string,
  { label: string; color: string; edge: string; light: string; pct: number }
> = {
  '1023': { label: 'Traffic yellow', color: '#ffc408', edge: '#bc7f00', light: '#ffe68a', pct: 100 },
  '9005': { label: 'Jet black', color: '#222428', edge: '#08090c', light: '#656a70', pct: 104 },
  '7016': { label: 'Anthracite grey', color: '#515c65', edge: '#202b35', light: '#98a3ad', pct: 102 },
}
export const DEFAULT: Config = {
  kind: 'fence',
  height: 2.2,
  span: 12,
  corners: 0,
  ral: '1023',
  swing: false,
  slide: true,
  distributor: false,
  freight: true,
  install: false,
  margin: 35,
  extras: {},
}
export const floor = 22
export const distributorDiscount = 7
export const minimumPrice = (cost: number) => Math.ceil((100 * cost) / (100 - floor))
// The slider adjusts the pre-discount margin in whole percentage points.
export const policyTarget = (distributor: boolean) =>
  Math.ceil(100 - ((100 - floor) * (distributor ? 100 - distributorDiscount : 100)) / 100)
export const heights = [1.2, 1.8, 2.2, 2.4]
export const clamp = (a: number, min: number, max: number) => Math.max(min, Math.min(max, a))
export const minSpan = (c: Config) => Math.max(2, (c.swing ? 1 : 0) + (c.slide ? 4 : 0) + 1)
export function normalize(c: Config): Config {
  const span = Math.round(clamp(Number.isFinite(c.span) ? c.span : DEFAULT.span, minSpan(c), 100) * 10) / 10
  const gates = +c.swing + +c.slide
  const maxCorner = Math.min(
    8,
    Math.ceil((Math.round(span * 10) - (c.swing ? 10 : 0) - (c.slide ? 40 : 0)) / 20) + gates - 1,
  )
  return {
    ...c,
    span,
    corners: clamp(Math.round(c.corners), 0, maxCorner),
    height: heights.includes(c.height) ? c.height : 2.2,
    margin: clamp(Math.round(c.margin), 10, 55),
    extras: { ...c.extras },
  }
}
export function calculate(s: Config): Quote {
  const c = normalize(s)
  const product = products[c.kind],
    f = finishes[c.ral]
  const netSpan = (Math.round(c.span * 10) - (c.swing ? 10 : 0) - (c.slide ? 40 : 0)) / 10
  const panels = Math.ceil(netSpan / 2),
    leafWidth = netSpan / panels
  const posts = panels + 1 + Number(c.swing) + Number(c.slide) + c.corners,
    bolts = posts * 4
  const parts: Part[] = []
  const add = (
    key: string,
    sku: string,
    name: string,
    spec: string,
    auto: number,
    unit: number,
    kg: number,
    ral: string,
    note: string,
  ) => {
    const extra = clamp(Math.trunc(c.extras[key] || 0), 0, 999)
    const qty = auto + extra
    parts.push({
      key,
      sku,
      name,
      spec,
      auto,
      qty,
      unit,
      cost: qty * unit,
      kg,
      ral,
      note: note + (extra ? ' +' + extra + ' spare' + (extra > 1 ? 's' : '') + '.' : ''),
    })
  }
  const mm = Math.round(c.height * 1000),
    factor = [0.68, 0.87, 1, 1.09][heights.indexOf(c.height)]
  const unit = (base: number) => Math.round(((base * f.pct) / 100) * factor)
  const wt = (kg: number) => Math.round(kg * factor * 10) / 10
  const ral = 'RAL ' + c.ral,
    width = Math.floor(Math.round(netSpan * 1000) / panels)
  const cutRemainder = Math.round(netSpan * 1000) - width * panels
  const widthLabel = cutRemainder ? width + '–' + (width + 1) : '' + width
  add(
    'panel',
    product.sku + '-' + mm,
    product.part,
    widthLabel + ' × ' + mm + ' mm',
    panels,
    unit(product.price),
    wt(product.kg),
    'RAL 9005',
    cutRemainder
      ? panels - cutRemainder + ' at ' + width + ' mm, ' + cutRemainder + ' at ' + (width + 1) + ' mm.'
      : 'Uniform bays.',
  )
  add(
    'post',
    'PST-' + (c.kind === 'barrier' ? '100' : '80') + '-' + mm,
    'Steel post',
    (c.kind === 'barrier' ? '100 × 100' : '80 × 80') + ' mm',
    posts,
    unit(product.post),
    wt(c.kind === 'barrier' ? 24 : 15),
    ral,
    c.corners ? 'Includes ' + c.corners + ' corner reinforcements.' : 'Includes both end posts.',
  )
  if (c.slide)
    add(
      'slide',
      'GTS-4000',
      'Sliding gate',
      '4,000 × ' + mm + ' mm',
      1,
      unit(202500),
      wt(200),
      ral,
      'Sliding leaf and hardware included.',
    )
  if (c.swing)
    add(
      'swing',
      'GTP-1000',
      'Swing gate',
      '1,000 × ' + mm + ' mm',
      1,
      unit(82500),
      wt(48),
      ral,
      'Pedestrian gate and hinges included.',
    )
  add(
    'base',
    'BPL-160',
    'Base plate',
    '160 × 160 mm',
    posts,
    5200,
    4,
    'Galvanized',
    'One per installed post.',
  )
  add('bolt', 'ANC-M12', 'Anchor bolt', 'M12 × 120 mm', bolts, 550, 0.25, 'Zinc', 'Four per installed post.')
  add(
    'fix',
    'KIT-' + product.sku,
    'Fixing kit',
    '4 clamps / set',
    panels,
    4400,
    1.5,
    'RAL 9005',
    'One kit per installed bay.',
  )
  const weight = Math.round(parts.reduce((sum, p) => sum + p.kg * p.qty, 0) * 100) / 100
  const materials = parts.reduce((sum, p) => sum + p.cost, 0)
  const freight = c.freight ? 7500 + Math.round(weight * 50) : 0
  const installation = c.install
    ? Math.round(6400 * c.span) + c.corners * 4600 + (+c.swing + +c.slide) * 14500
    : 0
  const cost = materials + freight + installation
  const listPrice = Math.ceil((100 * cost) / (100 - c.margin))
  const price = c.distributor ? Math.round((listPrice * (100 - distributorDiscount)) / 100) : listPrice,
    profit = price - cost
  const actual = (profit * 100) / price
  // Allocate freight to material lines, using cumulative rounding so totals always reconcile to the cent.
  const groups: { name: string; detail: string; value: number }[] = []
  const group = (keys: string[], name: string, detail: string) => {
    const g = parts.filter((p) => keys.includes(p.key))
    if (!g.length) return
    groups.push({ name, detail, value: g.reduce((v, p) => v + p.cost, 0) })
  }
  group(
    ['panel'],
    product.name,
    panels +
      (panels === 1 ? ' bay  /  ' : ' bays  /  ') +
      netSpan.toFixed(1) +
      ' m net span  /  ' +
      c.height.toFixed(1) +
      ' m high',
  )
  group(
    ['post', 'fix', 'bolt', 'base'],
    'Posts and mounting hardware',
    posts + ' posts  /  ' + ral + '  /  Base plates and fixings',
  )
  group(['slide'], 'Sliding forklift gate', '4.0 m opening  /  ' + ral)
  group(['swing'], 'Pedestrian swing gate', '1.0 m opening  /  ' + ral)
  const lines: SalesLine[] = []
  let share = 0,
    total = 0
  for (const g of groups) {
    share += g.value
    const next = Math.round(price * ((materials + freight) / cost) * (share / materials))
    lines.push({ name: g.name, detail: g.detail, amount: next - total })
    total = next
  }
  if (installation)
    lines.push({ name: 'Installation', detail: 'Site assembly and fitting', amount: price - total })
  const d = new Date()
  const formatDate = (x: Date) =>
    x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const issued = formatDate(d)
  d.setDate(d.getDate() + 30)
  return {
    id: 'QT-2026-089',
    issued,
    valid: formatDate(d),
    product: product.name,
    finish: f.label + ' · ' + ral,
    terms: c.freight ? 'Delivered' : 'Ex works (EXW)',
    config: c,
    parts,
    lines,
    panels,
    posts,
    bolts,
    netSpan,
    leafWidth,
    weight,
    materials,
    freight,
    installation,
    cost,
    price,
    profit,
    actual,
    needsReview: profit * 100 < price * floor,
  }
}
const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })
export const money = (cents: number) => fmt.format(cents / 100)
