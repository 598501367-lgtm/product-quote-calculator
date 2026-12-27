import { useState, useEffect, useRef, useMemo, ReactNode, FormEvent } from 'react'
import {
  ArrowRight,
  ArrowUp,
  ArrowDownToLine,
  Check,
  ChevronDown,
  ClipboardList,
  Download,
  FileText,
  HardHat,
  Info,
  LockKeyhole,
  Maximize2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
  Undo2,
  X,
  CalendarPlus,
} from 'lucide-react'
import { initial, estimate, qty, short, money, rateList, csv, Settings, Result, cents } from './model'
import { makeProposal } from './proposal'
import { workbook } from './sheets'
import { FenceScene } from './FenceScene'

type Modal = 'preview' | 'rates' | 'bid' | 'client' | 'reset' | 'scene' | 'review' | 'help' | null
type Patch = (a: Partial<Settings>) => void
function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 40 32" width="38" height="32" aria-hidden="true">
        <path d="M0 2H9L16 21L26 2H35L20 30H11Z" fill="currentColor" />
        <path d="M30 14H39L30 30H21Z" fill="#F5B900" />
      </svg>
      <b>
        VANGUARD<small>PERIMETER</small>
      </b>
    </div>
  )
}
function save(data: string | Uint8Array<ArrayBuffer>, type: string, file: string) {
  const href = URL.createObjectURL(new Blob([data], { type })),
    a = document.createElement('a')
  a.href = href
  a.download = file
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
}
function ModalBox({
  wide = false,
  title,
  close,
  children,
}: {
  wide?: boolean
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!,
      prev = document.body.style.overflow
    el.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = prev
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inside">
        <div className="dialog-head">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function NumberBox({
  value,
  onChange,
  name,
  min = 1,
  max = 50000,
  unit = '',
  step = 1,
}: {
  value: number
  onChange: (a: number) => void
  name: string
  min?: number
  max?: number
  unit?: string
  step?: number
}) {
  const [draft, edit] = useState<string | null>(null),
    cancel = useRef(false)
  const valid = (n: string) =>
    n !== '' &&
    Number.isFinite(+n) &&
    +n >= min &&
    +n <= max &&
    Math.abs(+n / step - Math.round(+n / step)) < 0.000001
  return (
    <div className="numbox">
      <input
        type="number"
        aria-label={name}
        min={min}
        step={step}
        max={max}
        inputMode={step === 1 ? 'numeric' : 'decimal'}
        value={draft ?? value}
        onFocus={(e) => {
          cancel.current = false
          e.target.select()
        }}
        onChange={(e) => edit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            cancel.current = true
            e.currentTarget.blur()
          } else if (e.key === 'Enter') e.currentTarget.blur()
        }}
        onBlur={() => {
          if (!cancel.current && draft !== null && valid(draft)) onChange(+draft)
          edit(null)
        }}
        aria-invalid={draft !== null && !valid(draft)}
      />
      {unit && <span>{unit}</span>}
      {draft !== null && !valid(draft) && (
        <small role="alert">
          {min}–{max} · step {step}
        </small>
      )}
    </div>
  )
}
function Seg<T extends string | number>({
  title,
  options,
  value,
  pick,
}: {
  title: string
  options: readonly (readonly [T, string])[]
  value: T
  pick: (a: T) => void
}) {
  return (
    <div role="group" aria-label={title} className="seg">
      {options.map(([k, v]) => (
        <button key={k} aria-pressed={value === k} onClick={() => pick(k)}>
          {v}
        </button>
      ))}
    </div>
  )
}
function Switch({ value, pick, children }: { value: boolean; pick: () => void; children: ReactNode }) {
  return (
    <button role="switch" className="switch" aria-checked={value} onClick={pick}>
      <i />
      {children}
    </button>
  )
}
function Diagram({ s, open }: { s: Settings; open: (m: Modal) => void }) {
  return (
    <section className="diagram" data-demo="scene">
      <div className="scene-head">
        <h1>Commercial chain-link</h1>
        <div className="figure-actions">
          <span className="caption">Detail view · NTS</span>
          <button className="icon" onClick={() => open('scene')} aria-label="Expand drawing">
            <Maximize2 />
          </button>
        </div>
      </div>
      <div className="scene-art">
        <FenceScene {...s} />
      </div>
      <div className="specstrip">
        {[
          ['Total run', qty(s.length) + ' LF'],
          ['Height', s.height + ' ft'],
          ['Mesh', s.gauge + ' ga'],
          ['Gate', s.gate ? s.gate + ' ft' : 'None'],
        ].map(([l, v]) => (
          <div key={l}>
            <span>{l}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
    </section>
  )
}
function Scope({ s, patch, edit }: { s: Settings; patch: Patch; edit: () => void }) {
  return (
    <section className="scope" data-demo="scope">
      <div className="section-title">
        <h2>
          <SlidersHorizontal />
          Fence specifications
        </h2>
        <button className="link phone-client" onClick={edit} aria-label="Edit customer">
          <Pencil />
          Customer
        </button>
      </div>
      <div className="fieldgrid">
        <div className="field">
          <span>Total run incl. gate</span>
          <NumberBox
            name="Total run"
            min={50}
            value={s.length}
            unit="LF"
            onChange={(length) => patch({ length })}
          />
        </div>
        <div className="field">
          <span>Height</span>
          <Seg
            title="Fence height"
            value={s.height}
            options={[
              [6, '6 ft'],
              [8, '8 ft'],
              [10, '10 ft'],
            ]}
            pick={(height) => patch({ height })}
          />
        </div>
        <div className="field">
          <span>Wire gauge</span>
          <Seg
            title="Wire gauge"
            value={s.gauge}
            options={[
              [9, '9 ga'],
              [11, '11 ga'],
            ]}
            pick={(gauge) => patch({ gauge })}
          />
        </div>
        <label className="field">
          <span>Double swing gate</span>
          <div className="select-wrap">
            <select
              aria-label="Gate opening"
              value={s.gate}
              onChange={(e) => patch({ gate: +e.target.value })}
            >
              {[0, 12, 16, 20].map((g) => (
                <option key={g} value={g}>
                  {g ? g + ' ft opening' : 'No gate'}
                </option>
              ))}
            </select>
            <ChevronDown />
          </div>
        </label>
        <div className="field post">
          <span>Post setting</span>
          <Seg
            title="Post setting"
            value={s.method}
            options={
              [
                ['concrete', 'Concrete'],
                ['driven', 'Driven'],
              ] as const
            }
            pick={(method) => patch({ method })}
          />
        </div>
      </div>
      <div className="options">
        <Switch value={s.barb} pick={() => patch({ barb: !s.barb })}>
          3-strand barbed wire
        </Switch>
        <Switch value={s.tearout} pick={() => patch({ tearout: !s.tearout })}>
          Remove old fence
        </Switch>
      </div>
    </section>
  )
}
function Impact({
  q,
  patch,
  open,
  approved,
  restore,
}: {
  q: Result
  patch: Patch
  open: (m: Modal) => void
  approved: boolean
  restore: (v: number) => void
}) {
  const s = q.sale
  return (
    <section id="overview" data-demo="impact" className={'impact ' + (q.low ? 'low' : '')}>
      <div className="summary">
        <div className="between">
          <span className="bidlabel">
            Bid price <em>{s.currency}</em>
          </span>
          <button className="editbid" onClick={() => open('bid')}>
            <Pencil />
            {s.fixed ? 'Fixed bid' : 'Auto price'}
          </button>
        </div>
        <div className="moneyrow">
          <button
            className={'bignum ' + (q.bid >= 1e10 ? 'long' : '')}
            aria-label="Edit bid amount"
            onClick={() => open('bid')}
          >
            {short(q.bid)}
          </button>
          <span>{money(q.bid / s.length)} / LF</span>
        </div>
        <div className="marginrow" aria-live="polite">
          <div>
            <span>Job cost</span>
            <b>{short(q.cost)}</b>
          </div>
          <div>
            <span>Gross profit</span>
            <b>{short(q.profit)}</b>
          </div>
          <div>
            <span>Gross margin</span>
            <b className="percent">{q.margin.toFixed(2)}%</b>
          </div>
        </div>
      </div>
      <div className="risk">
        <div className="between">
          <h2>
            <CalendarPlus />
            Delay test
          </h2>
          <span className="small">
            {q.planned} planned · <strong>{q.days} total days</strong>
          </span>
        </div>
        <div className="delays" role="group" aria-label="Extra days on site">
          {[0, 1, 2, 3].map((n) => (
            <button
              data-demo={'delay' + n}
              key={n}
              aria-pressed={s.extra === n}
              onClick={() => patch({ extra: n })}
            >
              {n === 0 ? 'On time' : '+' + n + (n === 1 ? ' day' : ' days')}
            </button>
          ))}
        </div>
        <div className="risk-copy">
          {s.extra === 0 ? (
            <>
              <span>Extra cost per day</span>
              <b>{short(q.daily)}</b>
            </>
          ) : (
            <>
              <span>Added cost at the same bid</span>
              <b>+{short(q.delta)}</b>
            </>
          )}
        </div>
        <div className="policy">
          <div>
            {q.low ? <TriangleAlert /> : <ShieldCheck />}
            <div>
              <strong>
                {q.low
                  ? approved
                    ? 'Exception approved'
                    : 'Below ' + s.floor + '% target'
                  : 'Meets ' + s.floor + '% target'}
              </strong>
              <span>
                {q.low
                  ? 'Minimum bid ' + money(q.min)
                  : q.paceLimit === null
                    ? 'No daily cost'
                    : q.paceLimit -
                      q.days +
                      ' extra ' +
                      (q.paceLimit - q.days === 1 ? 'day' : 'days') +
                      ' within target'}
              </span>
            </div>
          </div>
          {q.low ? (
            <button className="apply" data-demo="reprice" onClick={() => restore(q.min)}>
              Raise by {short(q.min - q.bid)} <ArrowRight />
            </button>
          ) : s.fixed ? (
            <button className="link" onClick={() => patch({ fixed: false })}>
              <Undo2 />
              Auto price
            </button>
          ) : (
            <button className="icon" aria-label="How pricing works" onClick={() => open('help')}>
              <Info />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
function Crew({ q, patch }: { q: Result; patch: Patch }) {
  const s = q.sale
  return (
    <section className="crew card">
      <div className="section-title">
        <h2>
          <HardHat />
          Crew &amp; travel
        </h2>
        <b className="small">{qty(q.days * s.crew * s.shift)} site hours</b>
      </div>
      <div className="crewfields">
        <div className="field">
          <span>Crew size</span>
          <div className="stepper">
            <button
              disabled={s.crew <= 1}
              aria-label="Remove one worker"
              onClick={() => patch({ crew: s.crew - 1 })}
            >
              <Minus />
            </button>
            <b>{s.crew}</b>
            <button
              disabled={s.crew >= 24}
              aria-label="Add one worker"
              onClick={() => patch({ crew: s.crew + 1 })}
            >
              <Plus />
            </button>
          </div>
        </div>
        <div className="field">
          <span>Daily output</span>
          <NumberBox
            value={s.pace}
            name="Daily output"
            unit="LF/day"
            min={10}
            max={5000}
            onChange={(pace) => patch({ pace })}
          />
        </div>
      </div>
      <div className="field trip">
        <span>Travel plan</span>
        <Seg
          title="Travel plan"
          value={s.travel}
          options={
            [
              ['local', 'Local'],
              ['commute', 'Commute'],
              ['stay', 'Stay over'],
            ] as const
          }
          pick={(travel) => patch({ travel })}
        />
      </div>
      {s.travel !== 'local' && (
        <div className="drive">
          <div className="field">
            <span>One-way drive</span>
            <NumberBox
              min={0.25}
              max={16}
              step={0.25}
              name="One-way drive"
              unit="hr"
              value={s.drive}
              onChange={(drive) => patch({ drive })}
            />
          </div>
          <span>
            {s.travel === 'stay' ? q.rooms + ' rooms × ' + (q.days - 1) + ' nights' : 'Daily round trip'}
            <br />
            <b>{short(q.travel)} travel cost</b>
          </span>
        </div>
      )}
      <p className="fine">
        {s.travel === 'local'
          ? 'Local work has no travel surcharge.'
          : s.travel === 'stay'
            ? 'Includes one return trip, room nights and per diem.'
            : 'Includes paid driving time and one vehicle per day.'}{' '}
        Output is per crew, including gate work.
      </p>
    </section>
  )
}
function Details({ q }: { q: Result }) {
  const [field, view] = useState(false)
  const s = q.sale
  return (
    <section className="details card">
      <div className="section-title">
        <h2>
          <ClipboardList />
          Job sheets
        </h2>
        <div className="exports">
          <button
            className="link"
            onClick={() =>
              save(
                csv(q, field),
                'text/csv;charset=utf-8',
                field ? 'VP-1048-Crew.csv' : 'VP-1048-Internal.csv',
              )
            }
          >
            <ArrowDownToLine />
            CSV
          </button>
          <button
            className="link"
            onClick={() =>
              save(
                workbook(q, field),
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                field ? 'VP-1048-Crew.xlsx' : 'VP-1048-Internal.xlsx',
              )
            }
          >
            <ArrowDownToLine />
            Excel
          </button>
        </div>
      </div>
      <div className="sheet-types">
        <Seg
          title="Job sheet"
          options={[
            [0, 'Cost breakdown'],
            [1, 'Crew sheet'],
          ]}
          value={field ? 1 : 0}
          pick={(n) => view(n === 1)}
        />
      </div>
      {field && (
        <p className="crew-note">
          {s.client} · {qty(s.length)} LF · {s.crew} people · {q.days} days ·{' '}
          {s.method === 'concrete' ? 'Concrete set' : 'Driven posts'}. Verify site limits and utility
          locates before work.
        </p>
      )}
      <div className="sheet-rows">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              {!field && (
                <>
                  <th>Rate</th>
                  <th>Cost</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {q.rows
              .filter((l) => !field || l.section === 'Supply' || l.section === 'Removal')
              .map((l) => (
                <tr key={l.label}>
                  <td>{l.label}</td>
                  <td>
                    {qty(l.quantity)} <small>{l.unit}</small>
                  </td>
                  {!field && (
                    <>
                      <td>{money(l.rate)}</td>
                      <td>{money(l.total)}</td>
                    </>
                  )}
                </tr>
              ))}
          </tbody>
          {!field && (
            <tfoot>
              <tr>
                <th colSpan={3}>Total job cost ({s.currency})</th>
                <th>{money(q.cost)}</th>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  )
}

function SettingsForm({ s, saveRates, close }: { s: Settings; saveRates: Patch; close: () => void }) {
  const [error, show] = useState('')
  const apply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget),
      n = (k: string) => Number(fd.get(k))
    const rates = { ...s.rates }
    for (const [k] of rateList) rates[k] = n(k)
    if (n('target') < n('floor')) {
      show('Base margin must meet or exceed the approval threshold.')
      return
    }
    if (rates.wire < 0.01 || rates.wage < 0.01) {
      show('Enter a positive material and hourly rate.')
      return
    }
    saveRates({
      currency: fd.get('currency') as Settings['currency'],
      target: n('target'),
      floor: n('floor'),
      bags: n('bags'),
      spacing: n('spacing'),
      shift: n('shift'),
      rates,
    })
    close()
  }
  return (
    <form onSubmit={apply}>
      <div className="formbody">
        <p className="subtle">
          Use your own costs. The starting values are fictional. Switching between USD and CAD changes the
          label only.
        </p>
        <h3>Materials &amp; installation</h3>
        <div className="rategrid">
          {rateList.slice(0, 7).map(([k, label, , note]) => (
            <label key={k} title={note}>
              <span>{label}</span>
              <input
                name={k}
                type="number"
                required
                step=".01"
                min={k === 'wire' ? '.01' : 0}
                max={99999}
                defaultValue={s.rates[k]}
              />
            </label>
          ))}
          <label>
            <span>80 lb bags / post</span>
            <input name="bags" type="number" required min="1" max="100" defaultValue={s.bags} />
          </label>
          <label>
            <span>Max spacing (ft)</span>
            <input name="spacing" type="number" required min="2" max="20" defaultValue={s.spacing} />
          </label>
        </div>
        <p className="fine">
          Fabric scales with height from 6 ft. The 11 ga rate is 15% lower than 9 ga. Gate kits scale with
          opening width. Quantities are allowances for bidding.
        </p>
        <h3>One crew &amp; travel</h3>
        <div className="rategrid">
          {rateList.slice(7).map(([k, label, , note]) => (
            <label key={k} title={note}>
              <span>{label}</span>
              <input
                name={k}
                type="number"
                required
                step=".01"
                min={k === 'wage' ? '.01' : 0}
                max={99999}
                defaultValue={s.rates[k]}
              />
            </label>
          ))}
          <label>
            <span>Site hours / day</span>
            <input name="shift" type="number" required min="1" max="16" defaultValue={s.shift} />
          </label>
        </div>
        <h3>Pricing rules</h3>
        <div className="rategrid">
          <label>
            <span>Currency</span>
            <select name="currency" defaultValue={s.currency}>
              <option>USD</option>
              <option>CAD</option>
            </select>
          </label>
          <label>
            <span>Base margin (%)</span>
            <input name="target" type="number" required min="1" max="85" defaultValue={s.target} />
          </label>
          <label>
            <span>Approval threshold (%)</span>
            <input name="floor" type="number" required min="1" max="85" defaultValue={s.floor} />
          </label>
        </div>
      </div>
      <div className="dialogfoot">
        {error && <span role="alert">{error}</span>}
        <button type="button" className="btn" onClick={close}>
          Cancel
        </button>
        <button className="btn primary">Apply rates</button>
      </div>
    </form>
  )
}
function Proposal({ s }: { s: Settings }) {
  return (
    <article className="paper">
      <div className="between">
        <Brand />
        <span>VP-1048</span>
      </div>
      <div className="proposalTitle">
        <small>Prepared for</small>
        <h2>{s.client}</h2>
      </div>
      <div className="paperArt">
        <FenceScene {...s} />
      </div>
      <h3>Commercial chain-link fence</h3>
      <p>
        {qty(s.length)} LF in total, {s.height} ft high, {s.gauge} ga galvanized mesh.{' '}
        {s.method === 'concrete' ? 'Concrete-set' : 'Driven'} posts.{' '}
        {s.gate ? 'Includes one ' + s.gate + ' ft double swing gate.' : 'No gate included.'}{' '}
        {s.barb ? 'Includes three strands of barbed wire along the fence.' : ''}{' '}
        {s.tearout ? 'Includes removal and disposal of the existing fence.' : ''}
      </p>
      <div className="between proposed">
        <div>
          <b>Total ({s.currency})</b>
          <span>Installation and delivery included · Tax excluded</span>
        </div>
        <strong>{money(cents(s.bid))}</strong>
      </div>
      <p className="fine">
        Illustrative proposal. Confirm measurements, property boundaries and utility locates before work.
        Detail view is schematic. Bollards and site markings excluded.
      </p>
    </article>
  )
}
function BidForm({ q, patch, close }: { q: Result; patch: Patch; close: () => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        patch({ fixed: true, bid: Number(new FormData(e.currentTarget).get('bid')) })
        close()
      }}
    >
      <div className="formbody">
        <p className="subtle">
          Fix a selling price to test different costs. Auto pricing recalculates at {q.sale.target}% planned
          margin when you change the job. Extra days never increase your bid automatically.
        </p>
        <label className="single">
          Bid amount ({q.sale.currency})
          <input
            required
            type="number"
            name="bid"
            min="1"
            max="99999999999"
            step=".01"
            defaultValue={q.bid / 100}
          />
        </label>
        <button
          type="button"
          className="link"
          onClick={() => {
            patch({ fixed: false })
            close()
          }}
        >
          <RotateCcw />
          Use auto price · {money(q.baseline)}
        </button>
      </div>
      <div className="dialogfoot">
        <button className="btn primary">Set fixed bid</button>
      </div>
    </form>
  )
}
export default function App() {
  const [s, set] = useState<Settings>(initial),
    [modal, open] = useState<Modal>(null),
    [approved, accept] = useState(false),
    [note, toast] = useState('')
  const timer = useRef(0)
  const q = useMemo(() => estimate(s), [s])
  function say(msg: string) {
    window.clearTimeout(timer.current)
    toast(msg)
    timer.current = window.setTimeout(() => toast(''), 2600)
  }
  function change(changes: Partial<Settings>) {
    const next = { ...s, ...changes }
    if (JSON.stringify(next) === JSON.stringify(s)) return
    if (approved) say('Quote changed. Previous approval cleared.')
    else toast('')
    set(next)
    accept(false)
  }
  const patch: Patch = (changes) => change(changes)
  const close = () => open(null)
  const blocked = q.low && !approved
  const [compact, showCompact] = useState(false)
  useEffect(() => {
    const summary = document.querySelector('.impact .summary')!
    const watch = new IntersectionObserver(
      ([entry]) => showCompact(!entry.isIntersecting && entry.boundingClientRect.bottom < 100),
      { rootMargin: '-55px 0px 0px 0px' },
    )
    watch.observe(summary)
    return () => watch.disconnect()
  }, [])
  return (
    <div className="app">
      <header>
        <div className="wrap head">
          <div className="lefthead">
            <Brand />
            <button className="client" onClick={() => open('client')} aria-label="Edit customer">
              <span>VP-1048</span>
              <b>{s.client}</b>
              <Pencil />
            </button>
          </div>
          <div className="actions">
            <button
              className="reset"
              onClick={() => open('reset')}
              aria-label="Reset example"
              title="Reset example"
            >
              <RotateCcw />
              <span>Reset</span>
            </button>
            <button className="btn" data-demo="rates" onClick={() => open('rates')}>
              <Settings2 />
              <span>Edit rates</span>
            </button>
            <button className="btn primary" data-demo="preview" onClick={() => open('preview')}>
              <FileText />
              <span>Client quote</span>
            </button>
          </div>
        </div>
        {compact && (
          <button
            className="compact"
            onClick={() => document.getElementById('overview')?.scrollIntoView({ block: 'start' })}
          >
            <span>
              Bid <b>{short(q.bid)}</b>
            </span>
            <span className={q.low ? 'alert' : ''}>
              {q.margin.toFixed(2)}% margin <ArrowUp />
            </span>
          </button>
        )}
      </header>
      <main className="wrap grid">
        <div className="leftcol">
          <div className="card project">
            <Diagram s={s} open={open} />
            <Scope s={s} patch={patch} edit={() => open('client')} />
          </div>
          <Details q={q} />
        </div>
        <div className="rightcol">
          <Impact
            q={q}
            patch={patch}
            open={open}
            approved={approved}
            restore={(v) => {
              change({ bid: v / 100, fixed: true })
              say('Bid updated. Fixed price applied.')
            }}
          />
          <Crew q={q} patch={patch} />
          <div className="fineprint">
            <span>Custom estimating demo · Sample rates</span>
            <button className="link" onClick={() => open('help')}>
              How it works <Info />
            </button>
          </div>
        </div>
      </main>
      {modal === 'rates' && (
        <ModalBox title="Edit company rates" wide close={close}>
          <SettingsForm
            s={s}
            close={close}
            saveRates={(v) => {
              change(v)
              say('Rates applied to this estimate.')
            }}
          />
        </ModalBox>
      )}
      {modal === 'client' && (
        <ModalBox title="Quote recipient" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const name = String(new FormData(e.currentTarget).get('client')).trim()
              if (name) {
                change({ client: name })
                close()
              }
            }}
          >
            <div className="formbody">
              <label className="single">
                Customer or company
                <input name="client" maxLength={50} pattern=".*\S.*" defaultValue={s.client} required />
              </label>
              <p className="fine">
                Shown on the customer quote and crew sheet. This demo resets on refresh.
              </p>
            </div>
            <div className="dialogfoot">
              <button className="btn primary">Save name</button>
            </div>
          </form>
        </ModalBox>
      )}
      {modal === 'scene' && (
        <ModalBox title="Fence detail" close={close} wide>
          <div className="largeart">
            <FenceScene {...s} />
          </div>
          <div className="formbody">
            <b>
              {qty(s.length)} LF including {s.gate} ft of openings · {qty(q.lf)} LF of mesh
            </b>
            <p className="subtle">
              The illustration shows a typical section. Posts and bays are schematic. Site markings and
              bollards are excluded.
            </p>
          </div>
        </ModalBox>
      )}
      {modal === 'bid' && (
        <ModalBox title="Bid price" close={close}>
          <BidForm q={q} patch={patch} close={close} />
        </ModalBox>
      )}
      {modal === 'help' && (
        <ModalBox title="How the estimate works" close={close}>
          <div className="formbody help">
            <h3>Sample job</h3>
            <p>
              Change the specifications or enter your rates. Use the delay test to hold the bid steady and
              add working days. Refresh to clear all changes. No data leaves this page.
            </p>
            <h3>Takeoff</h3>
            <p>
              One straight run, with an optional centered opening. The gate replaces mesh. Bays round up
              separately on each side using {s.spacing} ft maximum spacing. Concrete uses {s.bags} bags per
              post. Removal is a separate allowance.
            </p>
            <h3>Work &amp; travel</h3>
            <p>
              One crew works {s.shift} site hours per day. Output covers the full run including gates. Enter
              the actual pace for your crew. Travel is paid separately. Commute adds a round trip per day.
              Stay over adds one round trip, two people per room, one fewer night than workdays and per diem
              for each day.
            </p>
            <h3>Bid rules</h3>
            <p>
              Auto price divides planned cost by {100 - s.target}% and rounds up to a cent. The delay test
              adds cost only. Gross margin is gross profit divided by selling price. This excludes tax and
              any costs you have not entered. Below {s.floor}% you can raise the bid or simulate manager
              approval.
            </p>
            <p>
              Example only. Confirm scope, production rates, materials, property boundaries and utility
              locates independently.
            </p>
          </div>
        </ModalBox>
      )}
      {modal === 'reset' && (
        <ModalBox title="Reset this example?" close={close}>
          <div className="formbody">
            <p className="subtle">
              Return to the 800 LF job and restore the sample rates, customer and bid.
            </p>
          </div>
          <div className="dialogfoot">
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={() => {
                set(initial)
                accept(false)
                close()
                say('Example restored.')
              }}
            >
              Reset example
            </button>
          </div>
        </ModalBox>
      )}
      {modal === 'preview' && (
        <ModalBox title={blocked ? 'Draft quote' : 'Client quote'} wide close={close}>
          <Proposal s={q.sale} />
          <div className="dialogfoot">
            {blocked ? (
              <>
                <span>
                  <LockKeyhole />
                  Draft only
                </span>
                <button className="btn primary" onClick={() => open('review')}>
                  Review bid
                </button>
              </>
            ) : (
              <button
                className="btn primary"
                onClick={() => {
                  try {
                    save(makeProposal(q.sale), 'application/pdf', 'VP-1048-Client-Quote.pdf')
                  } catch (err) {
                    console.error(err)
                    alert('Unable to create the quote. Please reopen the estimate.')
                  }
                }}
              >
                <Download />
                Download PDF
              </button>
            )}
          </div>
        </ModalBox>
      )}
      {modal === 'review' && (
        <ModalBox title="Simulated approval" close={close}>
          <div className="formbody">
            <p className="subtle">
              The current margin of {q.margin.toFixed(2)}% is below your {s.floor}% threshold. Approving an
              exception unlocks this version only. Changing any input clears approval.
            </p>
            <h3>
              {short(q.bid)} bid · {short(q.profit)} gross profit
            </h3>
          </div>
          <div className="dialogfoot">
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={() => {
                accept(true)
                open('preview')
              }}
            >
              Approve exception
            </button>
          </div>
        </ModalBox>
      )}
      {note && !modal && (
        <div className="toast" role="status">
          <Check />
          {note}
        </div>
      )}
    </div>
  )
}
