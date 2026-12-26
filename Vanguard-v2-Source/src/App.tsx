'use client'
import { useRef, useState, useEffect, useMemo, type ReactNode, type CSSProperties } from 'react'
import {
  SlidersHorizontal,
  Eye,
  Sheet,
  Download,
  Minus,
  Plus,
  RotateCcw,
  Check,
  Ruler,
  Maximize2,
  Minimize2,
  Layers3,
  Info,
  AlertTriangle,
  LockKeyhole,
  X,
  ShieldCheck,
  Box,
  Wrench,
  Weight,
  CheckCircle2,
  CircleDollarSign,
  ChevronDown,
  Columns3,
  PanelTop,
  Hand,
  LoaderCircle,
  CirclePlay,
} from 'lucide-react'
import {
  calculate,
  DEFAULT,
  finishes,
  heights,
  normalize,
  products,
  floor,
  policyTarget,
  minimumPrice,
  distributorDiscount,
  money,
  minSpan,
  clamp,
} from './fencing-catalog'
import { Elevation, Thumbnail } from './Elevation'
import type { Config, Part, Kind, Quote } from './types'
import { makeBom } from './bom'
import { makeProposal } from './proposal'
type Update = (data: Partial<Config>) => void
type ModalType = 'approval' | 'pricing' | 'spares' | 'reset' | 'expanded' | null
function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 40 32" width="40" height="32" fill="currentColor" aria-hidden="true">
        <path d="M0 2H9L16 21L26 2H35L20 30H11Z" />
        <path d="M30 14H39L30 30H21Z" fill="#F5B900" />
      </svg>
      <div>
        VANGUARD<span>PERIMETER</span>
      </div>
    </div>
  )
}
function Seg({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  )
}
function Slider({
  num,
  min,
  max,
  step = 1,
  label,
  change,
}: {
  num: number
  min: number
  max: number
  step?: number
  label: string
  change: (n: number) => void
}) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      aria-label={label}
      value={num}
      style={{ '--fill': ((num - min) / (max - min)) * 100 + '%' } as CSSProperties}
      onChange={(e) => change(+e.target.value)}
    />
  )
}
function EditNumber({
  value,
  decimals = 0,
  label,
  min,
  max,
  change,
}: {
  value: number
  decimals?: number
  label: string
  min: number
  max: number
  change: (v: number) => void
}) {
  const [draft, edit] = useState<string | null>(null)
  const cancel = useRef(false)
  const commit = () => {
    if (!cancel.current && draft != null && draft.trim() !== '' && Number.isFinite(+draft))
      change(+clamp(+draft, min, max).toFixed(decimals))
    edit(null)
    cancel.current = false
  }
  return (
    <input
      aria-label={label}
      type="number"
      min={min}
      max={max}
      step={decimals ? 0.1 : 1}
      inputMode={decimals ? 'decimal' : 'numeric'}
      value={draft ?? value.toFixed(decimals)}
      onFocus={(e) => {
        cancel.current = false
        e.target.select()
      }}
      onChange={(e) => {
        const s = e.currentTarget.value
        edit(s)
        if (s && Number.isFinite(+s) && +s >= min && +s <= max) change(+(+s).toFixed(decimals))
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          cancel.current = true
          e.currentTarget.blur()
        }
      }}
      onBlur={commit}
    />
  )
}
function Stepper({
  name,
  n,
  min,
  max,
  change,
}: {
  name: string
  n: number
  min: number
  max: number
  change: (v: number) => void
}) {
  return (
    <div className="stepper">
      <button
        className="minus"
        aria-label={'Decrease ' + name}
        disabled={n <= min}
        onClick={() => change(n - 1)}
      >
        <Minus />
      </button>
      <EditNumber label={name + ' quantity'} value={n} min={min} max={max} change={change} />
      <button aria-label={'Increase ' + name} disabled={n >= max} onClick={() => change(n + 1)}>
        <Plus />
      </button>
    </div>
  )
}
function Toggle({
  on,
  change,
  name,
  detail,
}: {
  on: boolean
  change: () => void
  name: string
  detail: string
}) {
  return (
    <button className="toggle" role="switch" aria-checked={on} onClick={change}>
      <span className="switch" />
      <span>
        {name} <small>{detail}</small>
      </span>
    </button>
  )
}
function Drawing({ q, expanded, expand }: { q: Quote; expanded?: boolean; expand: () => void }) {
  const [dim, show] = useState(true),
    [zoom, setZoom] = useState(1)
  const [offset, move] = useState(0)
  const drag = useRef<[number, number, number, number] | null>(null)
  const [vertical, setVertical] = useState(0)
  const set = (n: number) => {
    setZoom(n)
    move(0)
    setVertical(0)
  }
  const counts = [
    [<PanelTop />, q.panels, q.config.kind === 'barrier' ? 'Rail sets' : 'Panels'],
    [<Columns3 />, q.posts, 'Posts'],
    [<Wrench />, q.bolts, 'Anchor bolts'],
    [<Weight />, q.weight.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' kg', 'Total weight'],
  ] as const
  return (
    <section className={'drawing panel' + (expanded ? ' expanded' : '')}>
      <div className="drawing-head blockhead">
        <h2>
          <Box />
          Front elevation
        </h2>
        <div className="tools">
          <button
            aria-label="Show dimensions"
            aria-pressed={dim}
            title="Toggle dimensions"
            className="dim"
            onClick={() => show(!dim)}
          >
            <Ruler />
            <span>Dimensions</span>
          </button>
          <i />
          <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => set(zoom - 0.25)}>
            <Minus />
          </button>
          <button
            className="zoom-label mono"
            title="Fit drawing"
            aria-label="Fit drawing"
            onClick={() => set(1)}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button aria-label="Zoom in" disabled={zoom >= 2.5} onClick={() => set(zoom + 0.25)}>
            <Plus />
          </button>
          <i />
          <button
            title={expanded ? 'Close' : 'Expand drawing'}
            aria-label={expanded ? 'Close drawing' : 'Expand drawing'}
            onClick={expand}
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
      </div>
      <div
        className={'stage' + (zoom > 1 ? ' pan' : '')}
        onPointerDown={(e) => {
          if (zoom <= 1) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = [e.clientX, offset, e.clientY, vertical]
        }}
        onPointerMove={(e) => {
          if (drag.current) {
            const w = e.currentTarget.clientWidth
            move(
              clamp(
                drag.current[1] + ((e.clientX - drag.current[0]) / w) * 100,
                -(zoom - 1) * 50,
                (zoom - 1) * 50,
              ),
            )
            setVertical(
              clamp(
                drag.current[3] + ((e.clientY - drag.current[2]) / e.currentTarget.clientHeight) * 100,
                -(zoom - 1) * 50,
                (zoom - 1) * 50,
              ),
            )
          }
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerUp={() => (drag.current = null)}
      >
        <div
          className="stage-content"
          style={{ transform: 'translate(' + offset + '%, ' + vertical + '%) scale(' + zoom + ')' }}
        >
          <Elevation q={q} dimensions={dim} />
        </div>
        {zoom > 1 && (
          <span className="pan-help">
            <Hand />
            Drag to pan
          </span>
        )}
        <div className="elev-tag">ELEV. A {q.config.corners > 0 ? ' / UNFOLDED' : ''}</div>
        <div className="scale-tag">NTS</div>
      </div>
      <div className="facts">
        {counts.map(([icon, count, label], i) => (
          <div key={i}>
            {icon}
            <span>{label}</span>
            <b key={count} className="mono">
              {count}
            </b>
          </div>
        ))}
      </div>
    </section>
  )
}
function Materials({ q, update, help }: { q: Quote; update: Update; help: () => void }) {
  const c = q.config
  const change = (p: Part, n: number) => update({ extras: { ...c.extras, [p.key]: n - p.auto } })
  const adjusted = q.parts.some((p) => p.qty !== p.auto)
  return (
    <section className="materials panel">
      <div className="blockhead">
        <h2>
          <Layers3 />
          Bill of materials
          <button aria-label="How quantities work" className="info" onClick={help}>
            <Info />
          </button>
        </h2>
        {adjusted ? (
          <button className="textbtn" onClick={() => update({ extras: {} })}>
            <RotateCcw />
            Reset quantities
          </button>
        ) : (
          <span className="tag">{q.parts.length} items</span>
        )}
      </div>
      <div className="bom-scroll">
        <table aria-label="Bill of materials">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Component</th>
              <th>Specification</th>
              <th className="qtd">Quantity</th>
              <th>Unit cost</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {q.parts.map((p) => (
              <tr key={p.key} className={p.qty !== p.auto ? 'adjusted' : ''}>
                <td className="code">{p.sku}</td>
                <td className="part">
                  <span>{p.name}</span>
                  <small className="compact-spec">{p.spec}</small>
                  {p.qty !== p.auto && (
                    <button
                      className="override"
                      aria-label={'Reset ' + p.name}
                      title={'Reset to ' + p.auto}
                      onClick={() => change(p, p.auto)}
                    >
                      <RotateCcw />
                      Manual +{p.qty - p.auto}
                    </button>
                  )}
                </td>
                <td className="spec">{p.spec}</td>
                <td className="qtd">
                  <Stepper
                    name={p.name}
                    min={p.auto}
                    max={p.auto + 999}
                    n={p.qty}
                    change={(v) => change(p, v)}
                  />
                </td>
                <td className="unit">{money(p.unit)}</td>
                <td className="amount">
                  <span>{money(p.cost)}</span>
                  <small className="compact-price">{money(p.unit)} ea.</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="totalbar">
        <span>Material subtotal</span>
        <span className="mono">{money(q.materials)}</span>
      </div>
    </section>
  )
}
function Configure({ q, update, reset }: { q: Quote; update: Update; reset: () => void }) {
  const c = q.config
  const max = normalize({ ...c, corners: 9 }).corners
  const gate = (k: 'slide' | 'swing') => {
    const extras = { ...c.extras }
    delete extras[k]
    update({ [k]: !c[k], extras })
  }
  return (
    <section className="config panel">
      <div className="blockhead">
        <h2>
          <SlidersHorizontal />
          Configuration
        </h2>
        <button className="textbtn" onClick={reset}>
          <RotateCcw />
          Reset
        </button>
      </div>
      <div className="fields">
        <div className="products" role="group" aria-label="Product line">
          {(Object.keys(products) as Kind[]).map((k) => (
            <button
              key={k}
              aria-pressed={c.kind === k}
              title={products[k].name}
              onClick={() => {
                if (k !== c.kind) update({ kind: k, extras: {} })
              }}
            >
              <Thumbnail kind={k} />
              {products[k].label}
              {c.kind === k && <Check className="picked" />}
            </button>
          ))}
        </div>
        <div className="sizing">
          <div className="size-main">
            <label>Total span</label>
            <div className="span-controls">
              <Slider
                label="Total span in metres"
                num={c.span}
                min={minSpan(c)}
                max={100}
                step={0.1}
                change={(span) => update({ span })}
              />
              <div className="measure">
                <EditNumber
                  value={c.span}
                  decimals={1}
                  label="Exact span"
                  min={minSpan(c)}
                  max={100}
                  change={(span) => update({ span })}
                />
                <span>m</span>
              </div>
            </div>
          </div>
          <div className="corner">
            <label>Corners</label>
            <Stepper
              name="Corners"
              n={c.corners}
              min={0}
              max={max}
              change={(corners) => update({ corners })}
            />
          </div>
        </div>
        <div className="optionline">
          <label>Height</label>
          <div className="segments heights" role="group" aria-label="Panel height">
            {heights.map((h) => (
              <Seg key={h} active={h === c.height} onClick={() => update({ height: h })}>
                {h.toFixed(1)} m
              </Seg>
            ))}
          </div>
        </div>
        <div className="optionline">
          <label>Finish</label>
          <div className="finishes" role="group" aria-label="Post finish">
            {Object.entries(finishes)
              .sort(([a], [b]) => ['1023', '9005', '7016'].indexOf(a) - ['1023', '9005', '7016'].indexOf(b))
              .map(([ral, f]) => (
                <button
                  key={ral}
                  aria-pressed={ral === c.ral}
                  title={f.label}
                  onClick={() => update({ ral })}
                >
                  <i style={{ background: f.color }} />
                  RAL {ral}
                </button>
              ))}
          </div>
        </div>
        <div className="gates">
          <Toggle name="Swing gate" detail="1.0 m" on={c.swing} change={() => gate('swing')} />
          <Toggle name="Sliding gate" detail="4.0 m" on={c.slide} change={() => gate('slide')} />
        </div>
      </div>
    </section>
  )
}
function Pricing({
  q,
  update,
  approved,
  open,
  previousMargin,
  testApproval,
}: {
  q: Quote
  update: Update
  approved: boolean
  open: (x: ModalType) => void
  previousMargin: number | null
  testApproval: () => void
}) {
  const c = q.config,
    locked = q.needsReview && !approved
  const safeTarget = policyTarget(c.distributor)
  const tickPosition = (safeTarget - 10) / (55 - 10)
  return (
    <section className={'pricing panel' + (locked ? ' warning' : '')} id="pricing">
      <div className="blockhead">
        <h2>
          <CircleDollarSign />
          Pricing
          <button className="info" aria-label="Pricing rules" onClick={() => open('pricing')}>
            <Info />
          </button>
        </h2>
        <span className={'status' + (locked ? ' hold' : '')} role="status">
          {locked ? <AlertTriangle /> : <CheckCircle2 />}
          {locked ? 'Approval required' : approved ? 'Manager approved' : 'Within policy'}
        </span>
      </div>
      <div className="fields">
        <div className="optionline">
          <label>Customer</label>
          <div className="segments type" role="group" aria-label="Customer type">
            <Seg active={!c.distributor} onClick={() => update({ distributor: false })}>
              End user
            </Seg>
            <Seg active={c.distributor} onClick={() => update({ distributor: true })}>
              Distributor <span>−{distributorDiscount}%</span>
            </Seg>
          </div>
        </div>
        <div className="charges">
          {(['freight', 'install'] as const).map((k) => (
            <button key={k} role="checkbox" aria-checked={c[k]} onClick={() => update({ [k]: !c[k] })}>
              <span className="box">{c[k] && <Check />}</span>
              {k === 'freight' ? 'Freight' : 'Installation'}
              <small>{c[k] ? money(k === 'freight' ? q.freight : q.installation) : ''}</small>
            </button>
          ))}
        </div>
        <div className="profitcontrol">
          <div className="marginlabel">
            <label>Target gross margin</label>
            {(previousMargin !== null || !q.needsReview) && (
              <button
                className="approval-test"
                onClick={testApproval}
                title={
                  previousMargin === null
                    ? 'Set the target to 18% to try the approval workflow'
                    : 'Restore the previous target margin'
                }
              >
                {previousMargin === null ? (
                  <>
                    <CirclePlay />
                    Test approval
                  </>
                ) : (
                  <>
                    <RotateCcw />
                    Restore {previousMargin}%
                  </>
                )}
              </button>
            )}
            <div className="measure">
              <EditNumber
                value={c.margin}
                label="Target margin percent"
                min={10}
                max={55}
                change={(margin) => update({ margin })}
              />
              <span>%</span>
            </div>
          </div>
          <div className="rail">
            <Slider
              label="Target gross margin"
              min={10}
              max={55}
              num={c.margin}
              change={(margin) => update({ margin })}
            />
          </div>
          <div className="ticks">
            <span>10%</span>
            <button
              style={{ left: `calc(${tickPosition * 100}% + ${8 - tickPosition * 16}px)` }}
              title={
                c.distributor
                  ? `Set the lowest whole-percent target that meets the ${floor}% floor after discount`
                  : `Set margin to ${floor}%`
              }
              onClick={() => update({ margin: safeTarget })}
            >
              {c.distributor ? safeTarget + '% min target' : floor + '% floor'}
            </button>
            <span>55%</span>
          </div>
        </div>
        {locked ? (
          <button className="notice" onClick={() => open('approval')}>
            <LockKeyhole />
            {q.actual.toFixed(2)}% {c.distributor ? 'after discount' : 'margin'} · Below {floor}% floor
            <span>Review</span>
          </button>
        ) : (
          <div className="profit-readout">
            <span>
              Gross profit <b className="mono">{money(q.profit)}</b>
            </span>
            <span title="Minimum selling price after any discount without manager approval">
              Price at {floor}% <b className="mono">{money(minimumPrice(q.cost))}</b>
            </span>
          </div>
        )}
      </div>
      <div className="pricebar">
        <div>
          <span>
            Total quote <small>USD</small>
          </span>
          <strong className={q.price > 99999999 ? 'huge' : ''}>{money(q.price)}</strong>
        </div>
        <div className="split">
          <p>
            Total cost <b>{money(q.cost)}</b>
          </p>
          <p>
            Gross margin{' '}
            <b className={q.needsReview ? 'amber' : 'green'}>{q.actual.toFixed(2).replace('.00', '')}%</b>
          </p>
        </div>
      </div>
    </section>
  )
}
function Preview({ q, locked }: { q: Quote; locked: boolean }) {
  const c = q.config,
    spare = q.parts.filter((p) => p.qty > p.auto)
  return (
    <article className="paper">
      <div className="letter">
        <Brand />
        <div>
          <h2>{locked ? 'Draft quotation' : 'Sales quotation'}</h2>
          <span className="mono">{q.id}</span>
        </div>
      </div>
      <div className="prepared">
        <div>
          <small>Prepared for</small>
          <h1>Northstar Logistics</h1>
        </div>
        <div className="split">
          <p>
            Issued <b>{q.issued}</b>
          </p>
          <p>
            Valid until <b>{q.valid}</b>
          </p>
          <p>
            Delivery terms <b>{q.terms}</b>
          </p>
        </div>
      </div>
      <div className="preview-spec">
        <b>{q.product}</b>
        <span>Front elevation</span>
      </div>
      <div className="stage">
        <Elevation q={q} />
      </div>
      <div className="paper-spec">
        {[
          ['Span', c.span.toFixed(1) + ' m'],
          ['Height', c.height.toFixed(1) + ' m'],
          ['Corners', c.corners],
          ['Gates', +c.slide + +c.swing],
          ['Finish', q.finish],
        ].map(([label, v]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      {spare.length > 0 && (
        <p>
          Spare items included · {spare.map((p) => p.qty - p.auto + ' × ' + p.name.toLowerCase()).join(', ')}
        </p>
      )}
      <div className="clientRow scope">
        <span>Proposed scope</span>
        <span>Amount (USD)</span>
      </div>
      {q.lines.map((r) => (
        <div className="clientRow" key={r.name}>
          <div>
            <b>{r.name}</b>
            <p>{r.detail}</p>
          </div>
          <b className="mono">{money(r.amount)}</b>
        </div>
      ))}
      <div className="clientRow grand">
        <div>
          <h2>Total quotation</h2>
          <p>{c.freight ? 'Freight included' : 'Freight excluded'} · Tax excluded</p>
        </div>
        <strong>{money(q.price)}</strong>
      </div>
      <div className="signatures">
        <span>Authorized signature</span>
        <span>Date</span>
      </div>
      <small>
        Illustrative quotation only. Sample prices and dimensions do not constitute a binding offer.
      </small>
    </article>
  )
}
function Dialog({ close, children, wide }: { close: () => void; children: ReactNode; wide: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => {
      d.close()
    }
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      aria-label={wide ? 'Drawing detail' : 'Quote details'}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialogbody">
        {!wide && (
          <button className="x" aria-label="Close" onClick={close}>
            <X />
          </button>
        )}
        {children}
      </div>
    </dialog>
  )
}
function blobDownload(data: Uint8Array, type: string, file: string) {
  const url = URL.createObjectURL(new Blob([new Uint8Array(data)], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = file
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export default function App() {
  const [c, setConfig] = useState(DEFAULT)
  const [previousMargin, rememberMargin] = useState<number | null>(null)
  const [client, view] = useState(false),
    [approved, approve] = useState(false),
    [modal, open] = useState<ModalType>(null)
  const [busy, setBusy] = useState(false),
    [message, msg] = useState('')
  const q = useMemo(() => calculate(c), [c]),
    locked = q.needsReview && !approved
  const draw = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const toast = (s: string) => {
    clearTimeout(timer.current)
    msg(s)
    timer.current = setTimeout(() => msg(''), 3200)
  }
  const update: Update = (values) => {
    const next = normalize({ ...c, ...values })
    if (JSON.stringify(next) === JSON.stringify(c)) return
    let info = ''
    if (values.kind !== undefined && Object.values(c.extras).some((n) => n > 0))
      info = 'Product changed. Spares cleared.'
    if (next.span !== c.span && values.span === undefined) info = 'Span adjusted to fit the selected gates.'
    if (next.corners < c.corners && values.corners === undefined)
      info = 'Corner count adjusted for the shorter run.'
    if (approved) info = 'Quote changed. Previous approval cleared.'
    if (info) toast(info)
    approve(false)
    if (next.margin !== c.margin) rememberMargin(null)
    setConfig(next)
  }
  function testApproval() {
    update({ margin: previousMargin ?? 18 })
    rememberMargin(previousMargin === null ? c.margin : null)
  }
  function changeView(v: boolean) {
    view(v)
    msg('')
    window.scrollTo({ top: 0 })
  }
  async function getPdf() {
    if (locked) {
      if (!client) open('approval')
      return
    }
    if (busy) return
    setBusy(true)
    try {
      const bytes = await makeProposal(q, draw.current!.querySelector('svg')!)
      blobDownload(bytes, 'application/pdf', 'Vanguard-' + q.id + '.pdf')
      toast('Proposal PDF generated.')
    } catch (err) {
      console.error(err)
      toast('PDF export failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  function exportBom() {
    try {
      blobDownload(
        makeBom(q),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Vanguard-' + q.id + '-BOM.xlsx',
      )
      toast('Internal BOM generated. Includes costs.')
    } catch (err) {
      console.error(err)
      toast('BOM export failed. Please try again.')
    }
  }
  const close = () => open(null)
  const request = locked && !client
  return (
    <div className={client ? 'app client' : 'app sales'}>
      <header>
        <div className="mast">
          <div className="identity">
            <Brand />
            <span className="number">{q.id}</span>
          </div>
          <nav aria-label="View" className="segments">
            <Seg active={!client} onClick={() => changeView(false)}>
              <SlidersHorizontal />
              Sales view
            </Seg>
            <Seg active={client} onClick={() => changeView(true)}>
              <Eye />
              Client preview
            </Seg>
          </nav>
          <div className="actions">
            {!client && (
              <button className="btn secondary" title="Export internal BOM as Excel" onClick={exportBom}>
                <Sheet />
                <span>Export </span>BOM
              </button>
            )}
            <button
              disabled={busy || (locked && client)}
              className={'btn primary ts-button' + (request ? ' pending' : '')}
              onClick={getPdf}
            >
              {busy ? <LoaderCircle className="rotating" /> : locked ? <LockKeyhole /> : <Download />}
              {busy ? (
                'Preparing…'
              ) : request ? (
                'Request approval'
              ) : locked ? (
                'Draft only'
              ) : (
                <>
                  <span>Download </span>PDF
                </>
              )}
            </button>
          </div>
        </div>
      </header>
      <div className="for-export" ref={draw} aria-hidden="true">
        <Elevation q={q} />
      </div>
      {client ? (
        <main className="preview">
          <Preview q={q} locked={locked} />
        </main>
      ) : (
        <>
          <div className="mobile-total">
            <span>{q.product}</span>
            <a href="#pricing">
              {money(q.price)} <ChevronDown />
            </a>
          </div>
          <main className="workspace">
            <div className="work-left">
              <Drawing q={q} expand={() => open('expanded')} />
              <Materials q={q} update={update} help={() => open('spares')} />
            </div>
            <div className="work-right">
              <Configure q={q} update={update} reset={() => open('reset')} />
              <Pricing
                q={q}
                approved={approved}
                update={update}
                open={open}
                previousMargin={previousMargin}
                testApproval={testApproval}
              />
            </div>
          </main>
        </>
      )}
      <footer>
        <span>
          Vanguard Perimeter <i /> Interactive demo
        </span>
        <span>
          Illustrative pricing in USD <i /> Tax excluded
        </span>
      </footer>
      {modal && (
        <Dialog close={close} wide={modal === 'expanded'}>
          {modal === 'expanded' ? (
            <Drawing q={q} expanded expand={close} />
          ) : modal === 'approval' ? (
            <>
              <div className="modalicon">
                <ShieldCheck />
              </div>
              <small className="overline">Simulated manager review</small>
              <h2>Approve this quote?</h2>
              <p>
                This quote falls below the 22% minimum gross margin. Approval applies to the current
                configuration only.
              </p>
              <div className="split review">
                <p>
                  Quote <b>{q.id}</b>
                </p>
                <p>
                  Total price <b>{money(q.price)}</b>
                </p>
                <p>
                  Gross profit <b>{money(q.profit)}</b>
                </p>
                <p>
                  Price at {floor}% margin <b>{money(minimumPrice(q.cost))}</b>
                </p>
                <p>
                  Actual margin <b className="amber">{q.actual.toFixed(2)}%</b>
                </p>
              </div>
              <div className="dialog-actions">
                <button className="btn" onClick={close}>
                  Cancel
                </button>
                <button
                  className="btn primary"
                  onClick={() => {
                    approve(true)
                    close()
                    toast('Approved in demo. PDF export unlocked.')
                  }}
                >
                  <Check />
                  Approve quote
                </button>
              </div>
            </>
          ) : modal === 'reset' ? (
            <>
              <h2>Reset this quote?</h2>
              <p>Restore the 12 m sample configuration and clear all extra quantities and approvals.</p>
              <div className="dialog-actions">
                <button className="btn" onClick={close}>
                  Cancel
                </button>
                <button
                  className="btn primary"
                  onClick={() => {
                    approve(false)
                    rememberMargin(null)
                    setConfig({ ...DEFAULT })
                    close()
                    toast('Sample restored.')
                  }}
                >
                  Reset quote
                </button>
              </div>
            </>
          ) : modal === 'spares' ? (
            <>
              <h2>How quantities work</h2>
              <p>
                Gates take up part of the total span. The remaining length is split into equal bays up to 2 m
                wide. Each corner adds one reinforcing post. Every installed post needs four anchors.
              </p>
              <p>
                Use + to add spares or enter a quantity above the required minimum. Spares affect procurement,
                shipping weight and price. The drawing shows the installed assembly.
              </p>
              <p>
                Changing product lines clears spares. Adjusting the span keeps your extras. All specifications
                are illustrative.
              </p>
              <button className="btn primary" onClick={close}>
                Got it
              </button>
            </>
          ) : (
            <>
              <h2>Pricing rules</h2>
              <p>
                The quote covers materials and selected services. Freight is $75 plus $0.50 per kg, allocated
                across materials. Installation is $64 per metre, $46 per corner and $145 per gate.
              </p>
              <p>
                We divide total cost by one minus the target margin, then round up to a cent. Distributors
                receive 7% off that price. The 22% floor applies to the actual margin after discount, before
                rounding it for display.
              </p>
              <div className="split review">
                <p>
                  Material cost <b>{money(q.materials)}</b>
                </p>
                <p>
                  Freight <b>{money(q.freight)}</b>
                </p>
                <p>
                  Installation <b>{money(q.installation)}</b>
                </p>
                <p>
                  Gross profit <b>{money(q.profit)}</b>
                </p>
              </div>
              <p>Prices exclude tax. Review actions are simulated for this demo.</p>
              <button className="btn primary" onClick={close}>
                Got it
              </button>
            </>
          )}
        </Dialog>
      )}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </div>
  )
}
