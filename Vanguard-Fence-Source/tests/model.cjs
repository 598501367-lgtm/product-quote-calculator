// Run with node --test tests/model.cjs. Bundle the shipping TypeScript only in RAM.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { buildSync } = require('esbuild')

const moduleText = buildSync({
  entryPoints: [join(__dirname, '../src/model.ts')],
  platform: 'node',
  bundle: true,
  format: 'cjs',
  write: false,
}).outputFiles[0].text
const model = { exports: {} }
new Function('module', 'exports', moduleText)(model, model.exports)
const { initial, estimate, csv, ceilSale } = model.exports

const quote = (settings = {}) =>
  estimate({ ...initial, ...settings, rates: { ...initial.rates, ...settings.rates } })
const byItem = (q, pattern) => q.rows.find((row) => pattern.test(row.label))
const sum = (rows) => rows.reduce((n, row) => n + row.total, 0)
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} vs ${expected}`)

function checkTotals(q) {
  const s = q.sale
  for (const v of [q.cost, q.baseCost, q.delta, q.bid, q.min, q.profit, q.materials, q.daily, q.travel])
    assert.ok(Number.isSafeInteger(v), 'Every monetary result must be a whole number of cents.')
  for (const row of q.rows) {
    assert.ok(row.quantity > 0 && Number.isSafeInteger(row.rate) && Number.isSafeInteger(row.total))
    assert.ok(['Crew', 'Travel', 'Supply', 'Removal'].includes(row.section))
  }
  assert.equal(q.cost, sum(q.rows))
  assert.equal(q.materials, sum(q.rows.filter((row) => row.section === 'Supply')))
  assert.equal(q.fixedCost, q.materials + sum(q.rows.filter((row) => row.section === 'Removal')))
  assert.equal(q.travel, sum(q.rows.filter((row) => row.section === 'Travel')))
  assert.equal(q.days * q.cycle, sum(q.rows.filter((row) => row.section === 'Crew')))
  assert.equal(q.cost, q.baseCost + q.delta)
  assert.equal(q.profit, q.bid - q.cost)
  close(q.margin, (q.profit * 100) / q.bid)
  close(q.bid, s.bid * 100)
  assert.equal(q.low, q.profit * 100 < s.floor * q.bid)
  // Raising the bid to the suggested floor works, and one cent less fails.
  assert.ok(q.min * (100 - s.floor) >= q.cost * 100)
  assert.ok((q.min - 1) * (100 - s.floor) < q.cost * 100)
  if (!s.fixed) {
    assert.ok(q.bid * (100 - s.target) >= q.baseCost * 100)
    assert.ok((q.bid - 1) * (100 - s.target) < q.baseCost * 100)
  }
  if (!q.low && q.daily > 0) {
    const unused = q.paceLimit - q.days
    assert.ok(Number.isInteger(unused) && unused >= 0)
    assert.ok((q.cost + unused * q.daily) * 100 <= q.bid * (100 - s.floor))
    assert.ok((q.cost + (unused + 1) * q.daily) * 100 > q.bid * (100 - s.floor))
  }
}

test('800 LF example reconciles the takeoff, site work and bid', () => {
  const q = quote()
  assert.deepEqual([q.lf, q.posts, q.planned, q.days], [784, 82, 4, 4])
  assert.equal(byItem(q, /concrete/i).quantity, 164)
  assert.equal(byItem(q, /gate/i).quantity, 1)
  assert.equal(byItem(q, /site labor/i).quantity, 128)
  assert.deepEqual([q.materials, q.daily, q.cost], [1160000, 160000, 1800000])
  assert.deepEqual([q.bid, q.profit, q.margin, q.min, q.low], [2400000, 600000, 25, 2250000, false])
  checkTotals(q)
})

test('an extra day holds the customer price and drops the margin until repriced', () => {
  const late = quote({ extra: 1 })
  assert.deepEqual([late.planned, late.days, late.cost, late.bid], [4, 5, 1960000, 2400000])
  assert.deepEqual([late.profit, late.min, late.low], [440000, 2450000, true])
  close(late.margin, 18 + 1 / 3)
  const fixed = quote({ extra: 1, fixed: true, bid: late.min / 100 })
  assert.equal(fixed.margin, 20)
  assert.equal(fixed.low, false)
  assert.equal(quote({ extra: 1, fixed: true, bid: 24499.99 }).low, true)
  const changed = quote({ extra: 1, fixed: true, bid: 24500, tearout: true })
  assert.deepEqual([changed.bid, changed.low], [2450000, true])
  for (const q of [late, fixed, changed]) checkTotals(q)
})

test('calculated bids use the total run and round workdays and minimum prices upward', () => {
  for (const [length, pace, planned] of [
    [50, 5000, 1],
    [799, 200, 4],
    [800, 200, 4],
    [801, 200, 5],
    [50000, 10, 5000],
  ]) {
    const q = quote({ length, pace, extra: 3 })
    assert.equal(q.planned, planned)
    assert.equal(q.days, planned + 3)
    checkTotals(q)
  }
  assert.equal(ceilSale(80140000, 22), 102743590)
  assert.equal(ceilSale(10, 0), 10)
  const tooLow = quote({ fixed: true, bid: 100 })
  assert.ok(tooLow.low && tooLow.profit < 0 && tooLow.margin < 0)
  checkTotals(tooLow)
})

test('fixed and automatic prices respond differently to a rate change and preserve client identity', () => {
  const custom = { client: 'Clarke & Sons', currency: 'CAD', rates: { post: 21, wage: 42 } }
  const base = quote(),
    auto = quote(custom),
    fixed = quote({ ...custom, fixed: true, bid: 24000 })
  assert.equal(auto.cost - base.cost, (82 + 128 * 2) * 100)
  assert.equal(auto.cost, fixed.cost)
  assert.equal(fixed.bid, base.bid)
  assert.ok(auto.bid > base.bid)
  assert.deepEqual([auto.sale.client, auto.sale.currency], [custom.client, 'CAD'])
  assert.equal(quote({ currency: 'CAD' }).bid, base.bid)
  assert.deepEqual(quote(), base)
  checkTotals(auto)
  checkTotals(fixed)
})

test('the gate divides the run, post methods are exclusive, removal uses gross LF', () => {
  const q = quote({ length: 97, gate: 16, spacing: 10, method: 'driven', barb: true, tearout: true })
  assert.deepEqual([q.lf, q.posts], [81, 11]) // 40 and 41 ft sections, four plus five bays
  assert.equal(byItem(q, /driven/i).quantity, 11)
  assert.equal(byItem(q, /concrete/i), undefined)
  assert.equal(byItem(q, /barbed/i).quantity, 81)
  assert.equal(byItem(q, /tear.out/i).quantity, 97)
  const plain = quote({ length: 97, gate: 0, spacing: 10, bags: 3 })
  assert.equal(plain.posts, 11)
  assert.equal(byItem(plain, /gate|driven|barbed/i), undefined)
  assert.equal(byItem(plain, /concrete/i).quantity, 33)
  checkTotals(q)
  checkTotals(plain)
})

test('local, daily commute and lodging count exactly the incurred trips, rooms and per diems', () => {
  const commute = quote({ travel: 'commute' }),
    stay = quote({ travel: 'stay' })
  assert.equal(quote().travel, 0)
  assert.equal(commute.trips, 4)
  assert.equal(commute.travel, (3 * 4 * 40 + 75) * 4 * 100)
  assert.equal(stay.trips, 1)
  assert.equal(stay.travel, (3 * 4 * 40 + 75 + 3 * 2 * 140 + 4 * 4 * 55) * 100)
  assert.equal(stay.daily, (1600 + 2 * 140 + 4 * 55) * 100)
  const odd = quote({ crew: 5, travel: 'stay', pace: 1000 })
  assert.equal(odd.rooms, 3)
  assert.equal(byItem(odd, /lodging/i), undefined)
  assert.equal(odd.travel, (3 * 5 * 40 + 75 + 5 * 55) * 100)
  for (const q of [commute, stay, odd]) checkTotals(q)
})

test('fractional driving hours and odd cents cannot move the original bid under delay', () => {
  const setup = { travel: 'commute', crew: 3, drive: 0.25, rates: { wage: 40.01 } }
  const regular = quote(setup)
  for (const extra of [1, 2, 3]) {
    const q = quote({ ...setup, extra })
    assert.equal(q.baseCost, regular.cost)
    assert.equal(q.bid, regular.bid)
    assert.equal(q.delta, q.cost - regular.cost)
    checkTotals(q)
  }
})

test('half-cent unit prices round up before multiplying by quantity', () => {
  const q = quote({ gauge: 11, rates: { wire: 4.1 } })
  assert.equal(byItem(q, /rails/i).rate, 349)
  assert.equal(byItem(q, /rails/i).total, q.lf * 349)
})

test('4,608 combinations reconcile by component, crew plan, delay and pricing mode', () => {
  let count = 0
  for (const height of [6, 8, 10])
    for (const gate of [0, 12, 16, 20])
      for (const gauge of [9, 11])
        for (const method of ['concrete', 'driven'])
          for (const barb of [true, false])
            for (const tearout of [true, false])
              for (const travel of ['local', 'commute', 'stay'])
                for (const fixed of [true, false]) {
                  const settings = {
                    height,
                    gate,
                    gauge,
                    method,
                    barb,
                    tearout,
                    travel,
                    fixed,
                    length: 863,
                    crew: 5,
                    pace: 217,
                    spacing: 8,
                    drive: 2.75,
                  }
                  const start = quote(settings)
                  for (const extra of [0, 1, 2, 3]) {
                    const q = quote({ ...settings, extra })
                    assert.equal(q.bid, start.bid)
                    assert.equal(q.cost - start.cost, q.delta)
                    assert.equal(q.baseCost, start.cost)
                    assert.equal(q.days, 4 + extra)
                    assert.equal(q.lf + gate, settings.length)
                    checkTotals(q)
                    ++count
                  }
                }
  assert.equal(count, 4608)
})

test('crew CSV contains only the field list, internal CSV contains reconciled financials', () => {
  const field = (x) => (typeof x === 'number' ? String(x) : '"' + x + '"')
  for (const currency of ['USD', 'CAD']) {
    const q = quote({
      client: 'North, "West"',
      travel: 'stay',
      barb: true,
      tearout: true,
      extra: 2,
      currency,
      fixed: true,
      bid: 22222.81,
    })
    const crew = csv(q, true),
      office = csv(q, false)
    for (const text of [crew, office]) {
      assert.ok(text.startsWith('\ufeff'))
      assert.match(text, /"North, ""West"""/)
      assert.ok(text.includes('"Crew-days",6'))
      assert.ok(text.includes('"Tear-out & disposal"'))
      assert.ok(text.includes('"3-strand barbed wire kit"'))
    }
    assert.doesNotMatch(
      crew,
      /price|rate|subtotal|bid|cost|profit|margin|payroll|site labor|lodging|per diem|USD|CAD|\$|22222\.81/i,
    )
    const records = crew.split('\r\n')
    const heading = records.indexOf('"Category","Item","Quantity","Unit"')
    assert.ok(heading > 0)
    assert.deepEqual(
      records.slice(heading + 1),
      q.rows
        .filter((row) => ['Supply', 'Removal'].includes(row.section))
        .map((row) => [row.section, row.label, row.quantity, row.unit].map(field).join(',')),
    )
    assert.ok(office.includes('"Unit rate (' + currency + ')"'))
    assert.ok(office.includes('"Subtotal (' + currency + ')"'))
    for (const [k, v] of [
      ['Total cost', q.cost / 100],
      ['Bid', q.bid / 100],
      ['Gross profit', q.profit / 100],
      ['Gross margin', q.margin.toFixed(2) + '%'],
    ])
      assert.ok(office.includes('"' + k + '",' + field(v)))
    assert.ok(office.includes('"Lodging"'))
  }
})

test('CSV escapes name fields beginning with spreadsheet formula characters', () => {
  for (const client of ['=A1', '+1', '-1', '@name', '  =A1']) {
    const q = quote({ client })
    for (const field of [true, false])
      assert.ok(
        csv(q, field)
          .split('\r\n')[0]
          .endsWith('"\'' + client + '"'),
      )
  }
})
