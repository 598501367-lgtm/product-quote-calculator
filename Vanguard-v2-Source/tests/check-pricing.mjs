// Run with node --test tests/check-pricing.mjs. Bundle the actual catalogue
// in memory so Node's package type and its TS loader do not affect the tests.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/fencing-catalog.ts', import.meta.url))],
  write: false,
  bundle: true,
  format: 'esm',
  platform: 'node',
})
const { DEFAULT, normalize, calculate, policyTarget, minimumPrice } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
)

const input = (overrides = {}) => ({ ...DEFAULT, extras: {}, ...overrides })
const quote = (overrides) => calculate(normalize(input(overrides)))
function close(actual, expected, eps = 1e-7) {
  assert.ok(Math.abs(actual - expected) <= eps, `Expected ${expected}, received ${actual}`)
}

function checkMoney(q) {
  const minimum = minimumPrice(q.cost)
  assert.ok(100 * (minimum - q.cost) >= 22 * minimum)
  assert.ok(100 * (minimum - 1 - q.cost) < 22 * (minimum - 1))
  assert.equal(q.needsReview, q.price < minimum)
  for (const cents of [q.price, q.cost, q.profit, q.materials, q.freight, q.installation]) {
    assert.ok(Number.isSafeInteger(cents), 'Store money in integer cents')
  }
  for (const p of q.parts) {
    assert.ok(Number.isSafeInteger(p.qty) && p.qty >= p.auto && p.auto > 0)
    assert.ok(Number.isSafeInteger(p.unit) && p.unit > 0)
    assert.equal(p.cost, p.qty * p.unit)
    assert.ok(p.sku && p.name && p.kg > 0)
  }
  assert.equal(new Set(q.parts.map((p) => p.key)).size, q.parts.length)
  assert.equal(
    q.materials,
    q.parts.reduce((sum, p) => sum + p.cost, 0),
  )
  assert.equal(q.cost, q.materials + q.freight + q.installation)
  assert.equal(q.profit, q.price - q.cost)
  assert.equal(
    q.lines.reduce((sum, l) => sum + l.amount, 0),
    q.price,
  )
  for (const line of q.lines) {
    assert.ok(Number.isSafeInteger(line.amount) && line.name)
  }
  assert.equal(q.needsReview, q.profit * 100 < 22 * q.price)
  close(q.actual, (q.profit * 100) / q.price)
  close(
    q.weight,
    q.parts.reduce((sum, p) => sum + p.kg * p.qty, 0),
    0.051,
  )
}

test('initial quote has the expected quantities, price, landed costs and gross margin', () => {
  const q = quote()
  assert.equal(q.config.span, 12)
  assert.equal(q.config.height, 2.2)
  assert.equal(q.config.slide, true)
  assert.deepEqual([q.panels, q.posts, q.bolts], [4, 6, 24])
  assert.deepEqual([q.materials, q.freight, q.cost, q.price], [517300, 30000, 547300, 842000])
  assert.equal(q.actual, 35)
  assert.equal(q.needsReview, false)
  checkMoney(q)
})

test('span boundaries and non-standard cuts use the full net fence length', () => {
  for (const [span, count] of [
    [2, 1],
    [2.1, 2],
    [3.9, 2],
    [4, 2],
    [4.1, 3],
    [99.9, 50],
    [100, 50],
  ]) {
    const q = quote({ span, swing: false, slide: false })
    assert.equal(q.panels, count)
    assert.equal(q.posts, count + 1)
    assert.equal(q.bolts, 4 * q.posts)
    close(q.netSpan, span)
    close(q.leafWidth * count, span, 0.025)
    checkMoney(q)
  }
})

test('the 1 m and 4 m gates occupy span and each adds an opening', () => {
  for (const swing of [true, false])
    for (const slide of [true, false]) {
      const q = quote({ swing, slide, span: 15.5 })
      const net = 15.5 - Number(swing) - 4 * Number(slide)
      close(q.netSpan, net)
      assert.equal(q.panels, Math.ceil(net / 2))
      assert.equal(q.posts, q.panels + 1 + Number(swing) + Number(slide))
      checkMoney(q)
    }
})

test('corners add reinforcement, base plates and anchors without changing panel coverage', () => {
  const normal = quote({ corners: 0 })
  const reinforced = quote({ corners: 2 })
  assert.equal(reinforced.panels, normal.panels)
  assert.equal(reinforced.posts, normal.posts + 2)
  assert.equal(reinforced.parts.find((p) => p.key === 'base').qty, reinforced.posts)
  assert.equal(reinforced.bolts, normal.bolts + 8)
  assert.ok(reinforced.cost > normal.cost)
  checkMoney(reinforced)
})

test('normalization keeps invalid combinations and controls inside demo limits', () => {
  for (const patch of [
    { span: 0, swing: true, slide: true, corners: 100, margin: -5 },
    { span: 102, corners: -4, margin: 99 },
    { span: 2, slide: true, swing: false },
  ]) {
    const c = normalize(input(patch))
    assert.ok(c.span >= 2 && c.span <= 100)
    assert.ok(c.margin >= 10 && c.margin <= 55)
    assert.ok(c.corners >= 0 && Number.isInteger(c.corners))
    assert.ok(c.span - Number(c.swing) - 4 * Number(c.slide) >= 1)
    assert.deepEqual(normalize(c), c)
    checkMoney(calculate(c))
  }
})

test('manual spare parts change the material and weight totals, never reduce the design quantity', () => {
  const q = quote()
  const base = q.parts.find((p) => p.key === 'bolt')
  assert.ok(base)
  for (const delta of [8, -1, 0]) {
    const x = quote({ extras: { [base.key]: delta } })
    const changed = x.parts.find((p) => p.key === base.key)
    const extra = Math.max(delta, 0)
    assert.equal(changed.qty, 24 + extra)
    assert.equal(changed.auto, 24)
    assert.equal(x.materials, q.materials + extra * base.unit)
    close(x.weight, q.weight + extra * base.kg, 0.051)
    checkMoney(x)
  }
})

test('a large spare order is capped and unrelated keys cannot alter the BOM', () => {
  const x = quote({ extras: { bolt: 1200, ghost: 100 } })
  const ref = quote({ extras: { bolt: 999 } })
  assert.equal(x.parts.find((p) => p.key === 'bolt').qty, x.bolts + 999)
  assert.deepEqual(x.parts, ref.parts)
  assert.equal(x.price, ref.price)
  assert.equal(x.bolts, 24)
  checkMoney(x)
})

test('finish changes the painted posts, leaves the anchors unchanged and recalculates price', () => {
  const plain = quote({ ral: '1023' })
  for (const ral of ['9005', '7016']) {
    const q = quote({ ral })
    assert.ok(q.finish.includes('RAL ' + ral))
    assert.equal(q.parts.find((p) => p.key === 'post').ral, 'RAL ' + ral)
    assert.deepEqual(
      q.parts.find((p) => p.key === 'bolt'),
      plain.parts.find((p) => p.key === 'bolt'),
    )
    assert.ok(q.price > plain.price)
    checkMoney(q)
  }
})

test('the actual floor is inclusive and all sales lines omit internal business fields', () => {
  const boundary = quote({ margin: 22, extras: { bolt: 11 } })
  assert.equal(boundary.actual, 22)
  assert.equal(boundary.needsReview, false)
  for (const l of boundary.lines) {
    assert.deepEqual(Object.keys(l).sort(), ['amount', 'detail', 'name'])
    assert.doesNotMatch(l.name + ' ' + l.detail, /profit|margin|cost|approval|review/i)
  }
})

test('freight and installation are independently costed, with all customer charges reconciled', () => {
  const plain = quote({ freight: false, install: false })
  assert.deepEqual([plain.freight, plain.installation], [0, 0])
  for (const freight of [true, false])
    for (const install of [true, false]) {
      const q = quote({ freight, install })
      assert.equal(q.materials, plain.materials)
      assert.equal(q.freight > 0, freight)
      assert.equal(q.installation > 0, install)
      checkMoney(q)
    }
})

test('approval checks the realized margin after distributor pricing, even at the floor', () => {
  for (const distributor of [true, false]) {
    const minimum = policyTarget(distributor)
    assert.equal(minimum, distributor ? 28 : 22)
    assert.equal(quote({ distributor, margin: minimum }).needsReview, false)
    assert.equal(quote({ distributor, margin: minimum - 1 }).needsReview, true)
  }
  const low = quote({ margin: 21 })
  const boundary = quote({ margin: 22 })
  const discounted = quote({ margin: 22, distributor: true })
  assert.equal(low.needsReview, true)
  assert.equal(boundary.needsReview, false)
  assert.equal(discounted.needsReview, true)
  assert.ok(discounted.price < boundary.price)
  assert.equal(discounted.cost, boundary.cost)
  for (const q of [low, boundary, discounted]) checkMoney(q)
})

test('all three product lines reconcile across 1,152 height, gate, span, discount and target combinations', () => {
  for (const kind of ['fence', 'barrier', 'enclosure'])
    for (const height of [1.2, 1.8, 2.2, 2.4])
      for (const span of [6, 18.1, 100])
        for (const swing of [false, true])
          for (const slide of [false, true])
            for (const distributor of [false, true]) {
              let last = 0
              for (const margin of [10, 22, 35, 55]) {
                const q = quote({ kind, height, span, slide, swing, distributor, margin, install: true })
                assert.ok(q.price > last)
                last = q.price
                checkMoney(q)
              }
            }
})
