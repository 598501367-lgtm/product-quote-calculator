// All prices in Settings use major units. Convert to integer cents for calculation.
export const rateList = [
  ['wire', 'Fabric & rails / LF', 8.75, '6 ft, 9 ga. Other heights scale by height. 11 ga costs 15% less.'],
  ['post', 'Post with fittings', 20, 'Includes terminal posts, fittings and caps.'],
  ['bag', 'Concrete / bag', 7.5, '80 lb bag. Set the allowance below to suit the job.'],
  ['driving', 'Driving allowance / post', 19, 'Replaces the bag allowance on driven jobs.'],
  ['gateKit', '16 ft double gate', 1870, 'Hardware included. Scales by opening width.'],
  ['topWire', 'Barbed wire / LF', 1.2, 'All three strands and support arms combined.'],
  ['removal', 'Removal / LF', 4, 'Subcontracted removal and haul-off.'],
  ['wage', 'Loaded cost / person-hour', 40, 'Includes payroll burden.'],
  ['equipment', 'Equipment / day', 320, 'Charged for every scheduled and extra crew-day.'],
  ['vehicle', 'Vehicle / round trip', 75, 'One crew vehicle. Enter total running cost per trip.'],
  ['room', 'Room / night', 140, 'Two people per room, rounded up.'],
  ['meals', 'Per diem / person', 55, 'For every on-site day when staying overnight.'],
] as const
export type RateKey = (typeof rateList)[number][0]
export type Rates = Record<RateKey, number>
export type Settings = {
  client: string
  length: number
  height: number
  gate: number
  gauge: number
  barb: boolean
  tearout: boolean
  method: 'concrete' | 'driven'
  currency: 'USD' | 'CAD'
  bid: number
  fixed: boolean
  crew: number
  pace: number
  shift: number
  bags: number
  spacing: number
  travel: 'local' | 'commute' | 'stay'
  drive: number
  extra: number
  target: number
  floor: number
  rates: Rates
}
export const initial: Settings = {
  client: 'Ridgeline Logistics',
  length: 800,
  height: 6,
  gate: 16,
  gauge: 9,
  barb: false,
  tearout: false,
  method: 'concrete',
  currency: 'USD',
  bid: 24000,
  fixed: false,
  crew: 4,
  pace: 200,
  shift: 8,
  bags: 2,
  spacing: 10,
  travel: 'local',
  drive: 1.5,
  extra: 0,
  target: 25,
  floor: 20,
  rates: Object.fromEntries(rateList.map(([k, , n]) => [k, n])) as Rates,
}
export const decimals = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
export const qty = (n: number) => decimals.format(n)
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const money = (c: number) => usd.format(c / 100)
export const short = (c: number) => money(c).replace(/\.00$/, '')
export const cents = (n: number) => Math.round(n * 100)
export const ceilSale = (cost: number, margin: number) => Math.ceil((cost * 100) / (100 - margin))
export type Row = {
  label: string
  quantity: number
  unit: string
  rate: number
  total: number
  section: 'Supply' | 'Removal' | 'Crew' | 'Travel'
}
export function estimate(input: Settings) {
  const s = input,
    r = s.rates,
    lf = s.length - s.gate,
    posts = s.gate
      ? Math.ceil(Math.floor(lf / 2) / s.spacing) + Math.ceil(Math.ceil(lf / 2) / s.spacing) + 2
      : Math.ceil(lf / s.spacing) + 1
  const planned = Math.ceil(s.length / s.pace),
    days = planned + s.extra
  const rows: Row[] = []
  const add = (
    label: string,
    quantity: number,
    unit: string,
    rate: number,
    section: Row['section'] = 'Supply',
    total = Math.round(quantity * rate),
  ) => {
    if (quantity > 0) rows.push({ label, quantity, unit, rate, total, section })
  }
  const wire = Math.round((cents(r.wire) * s.height * (s.gauge === 9 ? 100 : 85)) / 600)
  add(s.height + ' ft chain-link, ' + s.gauge + ' ga & rails', lf, 'LF', wire)
  add('Posts & fittings', posts, 'ea', cents(r.post))
  if (s.method === 'concrete') add('Concrete mix, 80 lb', posts * s.bags, 'bags', cents(r.bag))
  else add('Driven post allowance', posts, 'ea', cents(r.driving))
  if (s.gate) add(s.gate + ' ft double swing gate', 1, 'set', Math.round((cents(r.gateKit) * s.gate) / 16))
  if (s.barb) add('3-strand barbed wire kit', lf, 'LF', cents(r.topWire))
  const materials = rows.reduce((sum, row) => sum + row.total, 0)
  if (s.tearout) add('Tear-out & disposal', s.length, 'LF', cents(r.removal), 'Removal')
  const fixedCost = rows.reduce((sum, row) => sum + row.total, 0)
  const laborDay = Math.round(cents(r.wage) * s.shift * s.crew),
    cycle = laborDay + cents(r.equipment)
  const rooms = Math.ceil(s.crew / 2)
  const trips = s.travel === 'local' ? 0 : s.travel === 'commute' ? days : 1
  const tripCost = Math.round(2 * s.drive * s.crew * cents(r.wage)) + cents(r.vehicle)
  const onsite = s.travel === 'stay'
  add('Site labor', days * s.shift * s.crew, 'hr', cents(r.wage), 'Crew', laborDay * days)
  add('Equipment', days, 'days', cents(r.equipment), 'Crew')
  add(
    'Paid drive time',
    Math.round(s.drive * 2 * s.crew * trips * 100) / 100,
    'hr',
    cents(r.wage),
    'Travel',
    trips * (tripCost - cents(r.vehicle)),
  )
  add('Vehicle', trips, 'trips', cents(r.vehicle), 'Travel')
  if (onsite) {
    add('Lodging', (days - 1) * rooms, 'rooms × nights', cents(r.room), 'Travel')
    add('Per diem', s.crew * days, 'person-days', cents(r.meals), 'Travel')
  }
  const daily =
    cycle +
    (onsite ? rooms * cents(r.room) + s.crew * cents(r.meals) : s.travel === 'commute' ? tripCost : 0)
  const cost = rows.reduce((sum, row) => sum + row.total, 0)
  const travel = cost - fixedCost - days * cycle
  const delta = s.extra * daily
  const baseCost = cost - delta
  const baseline = ceilSale(baseCost, s.target)
  const bid = s.fixed ? cents(s.bid) : baseline
  const min = ceilSale(cost, s.floor)
  const profit = bid - cost
  const margin = (profit / bid) * 100
  const low = bid < min
  const sale = { ...s, bid: bid / 100 }
  const paceLimit =
    daily > 0 ? days + Math.floor((Math.floor((bid * (100 - s.floor)) / 100) - cost) / daily) : null
  return {
    sale,
    rows,
    lf,
    posts,
    materials,
    cost,
    fixedCost,
    planned,
    days,
    travel,
    cycle,
    trips,
    tripCost,
    rooms,
    daily,
    baseCost,
    baseline,
    bid,
    min,
    profit,
    margin,
    low,
    delta,
    paceLimit,
  }
}
export type Result = ReturnType<typeof estimate>
export function csv(q: Result, field: boolean) {
  const s = q.sale
  const lines: (string | number)[][] = [
    [field ? 'VP-1048 · Crew sheet · Sample' : 'VP-1048 · Internal cost estimate · Sample', s.client],
    ['Gross footage (LF)', s.length],
    ['Fence fabric (LF)', q.lf],
    ['Height (ft)', s.height],
    ['Wire gauge', s.gauge],
    ['Gate width (ft)', s.gate],
    ['Post setting', s.method],
    ['Max spacing (ft)', s.spacing],
    ['Removal', s.tearout ? 'Full run' : 'No'],
    ['Crew members', s.crew],
    ['Crew-days', q.days],
    ['Travel', s.travel],
    ['Site checks', 'Verify property boundaries, utility locates, plan and quantities before work.'],
    [],
    [
      'Category',
      'Item',
      'Quantity',
      'Unit',
      ...(field ? [] : ['Unit rate (' + s.currency + ')', 'Subtotal (' + s.currency + ')']),
    ],
    ...q.rows
      .filter((l) => !field || l.section === 'Supply' || l.section === 'Removal')
      .map((l) => [
        l.section,
        l.label,
        l.quantity,
        l.unit,
        ...(field ? [] : [(l.rate / 100).toFixed(2), (l.total / 100).toFixed(2)]),
      ]),
  ]
  if (!field)
    lines.push(
      [],
      ['Total cost', q.cost / 100],
      ['Bid', q.bid / 100],
      ['Gross profit', q.profit / 100],
      ['Gross margin', q.margin.toFixed(2) + '%'],
    )
  const escape = (v: string | number) =>
    typeof v === 'number'
      ? v
      : '"' +
        (/^[\s]*[=+@-]/.test(v) && !/^-?[0-9]+\.\d{2}%$/.test(v) ? "'" : '') +
        v.replace(/"/g, '""') +
        '"'
  return '\ufeff' + lines.map((row) => row.map(escape).join(',')).join('\r\n')
}
