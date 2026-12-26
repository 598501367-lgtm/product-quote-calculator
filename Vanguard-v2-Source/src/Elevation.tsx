import { useId } from 'react'
import type { Quote, Kind } from './types'
import { finishes } from './fencing-catalog'
const blue = '#007dbb'
const grey = '#29323a'

const join = (n: number) => Array.from({ length: n }, (_, i) => i)
export function Elevation({ q, dimensions = true }: { q: Quote; dimensions?: boolean }) {
  const id = 'f' + useId().replace(/[^a-z0-9]/gi, '')
  const ref = (val: string) => 'url(#' + id + val + ')'
  const c = q.config,
    t = finishes[c.ral]
  const scale = Math.min(749 / c.span, 183 / c.height)
  const height = Math.max(56, scale * c.height),
    width = c.span * scale
  const left = 442 - width / 2,
    right = left + width,
    top = 155 - height / 2,
    ground = top + height
  const metal = ref('steel'),
    pale = ref('coat')
  const pt = Math.min(9.2, Math.max(2.6, scale * 0.137)),
    gauge = Math.max(2, Math.min(6.8, scale * 0.09))
  const dense = scale < 25,
    expanded = c.height * scale < 55.999
  const meshStep = Math.min(7, Math.max(3.6, scale * 0.085))
  const bays = join(q.panels).map(() => ({ w: q.leafWidth * scale, type: 'panel' }))
  if (c.slide) bays.splice(Math.floor(q.panels / 2), 0, { w: 4 * scale, type: 'slide' })
  if (c.swing) bays.splice(c.slide ? bays.length : Math.ceil(q.panels / 2), 0, { w: scale, type: 'swing' })
  const edges = [left]
  bays.forEach((b) => edges.push(edges[edges.length - 1] + b.w))
  const corners = new Set(join(c.corners).map((i) => Math.round(((i + 1) * bays.length) / (c.corners + 1))))
  const dimTop = top - 37,
    dimRight = right + 39
  const bottom = ground + 31
  const noGates = !c.swing && !c.slide
  const bayWidth = Math.floor(Math.round(q.netSpan * 1000) / q.panels)
  const isUniform = bayWidth * q.panels === Math.round(q.netSpan * 1000)
  const count = q.panels + (q.panels === 1 ? ' bay' : ' bays')
  const summary = noGates
    ? count +
      ' / ' +
      (isUniform ? bayWidth + ' mm' + (q.panels > 1 ? ' each' : '') : bayWidth + '–' + (bayWidth + 1) + ' mm')
    : [count, c.slide && '4.0 m sliding gate', c.swing && '1.0 m swing gate'].filter(Boolean).join(' / ')
  const gateDim = bays
    .map((b, i) => ({ x: edges[i], w: b.w, type: b.type }))
    .reduce<{ x: number; w: number; type: string }[]>((prev, el) => {
      const last = prev[prev.length - 1]
      if (last?.type === 'panel' && el.type === 'panel') last.w += el.w
      else prev.push(el)
      return prev
    }, [])
  function pillar(x: number, key: string) {
    return (
      <g key={key} transform={'translate(' + x + ' ' + top + ')'}>
        <rect
          x={-pt / 2}
          width={pt}
          height={height - 1}
          rx={0.5}
          fill={pale}
          stroke={t.edge}
          strokeWidth={0.72}
        />
        <rect
          x={-pt * 0.61}
          y={-1}
          width={pt * 1.22}
          height={2.9}
          rx={0.55}
          fill={metal}
          stroke="#202529"
          strokeWidth=".65"
        />
        {!dense &&
          [8, height - 11].map((y) => (
            <circle key={y} cy={y} r={1.1} fill={t.edge} stroke={t.light} strokeWidth=".6" />
          ))}
        <path
          d={`M${-pt * 1.17} ${height - 2.8} h${pt * 2.34} l1.5 3.6 h${-pt * 2.34 - 3}Z`}
          fill="#343b40"
          stroke="#10181d"
          strokeWidth=".8"
        />
        {[-1, 1].map((sign) => (
          <path
            key={sign}
            d={`M${sign * pt * 0.88 - 1} ${height - 3}v-2h2v2`}
            fill="#656f76"
            stroke="#242b30"
            strokeWidth=".7"
          />
        ))}
      </g>
    )
  }
  return (
    <svg
      className="elevation"
      viewBox="0 0 900 310"
      role="img"
      aria-label={
        q.product +
        ', ' +
        c.span.toFixed(1) +
        ' metres by ' +
        c.height.toFixed(1) +
        ' metres, ' +
        q.panels +
        ' bays, ' +
        q.posts +
        ' posts, ' +
        (+c.swing + +c.slide) +
        ' gates.'
      }
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={id + 'coat'}>
          <stop stopColor={t.edge} />
          <stop offset=".18" stopColor={t.color} />
          <stop offset=".24" stopColor={t.light} />
          <stop offset=".33" stopColor={t.color} />
          <stop offset=".76" stopColor={t.color} />
          <stop offset="1" stopColor={t.edge} />
        </linearGradient>
        <linearGradient id={id + 'steel'} x2="0" y2="1">
          <stop stopColor="#505860" />
          <stop offset=".22" stopColor="#252c30" />
          <stop offset=".83" stopColor="#292e30" />
          <stop offset="1" stopColor="#101519" />
        </linearGradient>
        <pattern
          id={id + 'mesh'}
          width={meshStep}
          height={c.kind === 'enclosure' ? meshStep : meshStep * 2.45}
          patternUnits="userSpaceOnUse"
        >
          <rect width="100%" height="100%" fill="#eaf0f3" fillOpacity=".7" />
          <path d="M.5 0V22 M0 .55 H15" stroke="#384147" strokeWidth={dense ? 0.7 : 1.02} />
        </pattern>
        <pattern id={id + 'ground'} width="7" height="7" patternUnits="userSpaceOnUse">
          <path d="M-1 1L1 -1 M0 7L7 0 M6 8L8 6" stroke="#a6b1ba" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x={left - 18} y={ground + 1} width={width + 36} height="7" fill={ref('ground')} />
      <path d={`M${left - 25} ${ground + 1}H${right + 25}`} stroke="#677380" strokeWidth="1.25" />
      {bays.map((b, i) => {
        const start = edges[i] + pt * 0.52,
          end = edges[i + 1] - pt * 0.52,
          w = end - start,
          h = height - 15
        const gate = b.type !== 'panel',
          o = gate ? gauge : 0.02
        const clip = pt * 0.55
        return (
          <g key={i} transform={`translate(${start} ${top + 6})`}>
            {c.kind === 'barrier' && !gate ? (
              <g>
                {[0.19, 0.5, 0.81].map((y) => (
                  <g key={y}>
                    <rect
                      x=".1"
                      width={w}
                      y={y * h - h * 0.068}
                      height={h * 0.136}
                      rx={1}
                      fill={t.color}
                      stroke={t.edge}
                    />
                    <rect width={w} y={y * h + h * 0.048} height={h * 0.02} fill={t.edge} />
                    {[0, w - clip * 1.6].map((x, j) => (
                      <rect
                        key={j}
                        x={x}
                        y={y * h - h * 0.079}
                        width={clip * 1.6}
                        height={h * 0.158}
                        fill={metal}
                      />
                    ))}
                  </g>
                ))}
              </g>
            ) : (
              <g>
                <rect
                  x={gate ? 0 : 1.4}
                  y={gate ? 0 : 1}
                  width={Math.max(1, w - (gate ? 0 : 2.8))}
                  height={gate ? h : h - 2}
                  fill={ref('mesh')}
                  stroke={grey}
                  strokeWidth={gate ? 1.8 : 1.6}
                />
                {!gate &&
                  [0, h * 0.5, h].map((y, j) => (
                    <rect
                      key={j}
                      x="1"
                      y={y - 1}
                      width={Math.max(0.5, w - 2)}
                      height={c.kind === 'enclosure' ? 3.4 : 2}
                      fill={metal}
                    />
                  ))}
                {!gate &&
                  [0.06, 0.48, 0.91].map((t, j) => (
                    <g key={j}>
                      {[0, w - clip].map((x, k) => (
                        <g key={k}>
                          <rect x={x} y={t * h} width={clip} height="5" fill="#202529" rx=".6" />
                          <circle cx={x + clip * 0.55} cy={t * h + 2.4} r=".68" fill="#c5cdd3" />
                        </g>
                      ))}
                    </g>
                  ))}
                {gate && (
                  <>
                    <rect
                      x={o * 0.5}
                      y={o * 0.5}
                      width={w - o}
                      height={h - o}
                      fill="none"
                      stroke={t.edge}
                      strokeWidth={o + 1.4}
                    />
                    <rect
                      x={o * 0.5}
                      y={o * 0.5}
                      width={w - o}
                      height={h - o}
                      fill="none"
                      stroke={t.color}
                      strokeWidth={o}
                    />
                    <path
                      d={
                        b.type === 'slide'
                          ? `M${o} ${h - o}L${w / 2} ${o}L${w - o} ${h - o}M${w / 2} ${o}V${h - o}`
                          : `M${o} ${h - o}L${w - o} ${o}`
                      }
                      stroke="#272d31"
                      fill="none"
                      strokeWidth={o + 0.8}
                    />
                    <path d={`M${o} ${h / 2}H${w - o}`} stroke={metal} strokeWidth={o * 0.67} />
                    <rect
                      x={w - o * 1.4}
                      y={h * 0.38}
                      width={o * 1.5}
                      height={h * 0.22}
                      rx=".8"
                      fill="#252c32"
                    />
                    <path
                      d={`M${w - o * 0.45} ${h * 0.41} h${-o * 0.7} v${h * 0.15} h${o * 0.7}`}
                      fill="none"
                      stroke="#d8dde1"
                      strokeWidth="1.35"
                    />
                    {[0.08, 0.88].map((y) => (
                      <rect
                        key={y}
                        x={-1.5}
                        y={h * y}
                        width={o + 2.5}
                        height={o * 1.4}
                        rx=".75"
                        fill={metal}
                      />
                    ))}
                    {b.type === 'slide' && (
                      <>
                        <rect x={-2} y={h + 7} width={w + 4} height="2" fill="#21282c" />
                        {[0.1, 0.9].map((x) => (
                          <g key={x}>
                            <circle cx={x * w} cy={h + 3} r="4.7" fill="#21292e" />
                            <circle cx={x * w} cy={h + 3} r="1.6" fill="#87939e" />
                          </g>
                        ))}
                      </>
                    )}
                  </>
                )}
              </g>
            )}
          </g>
        )
      })}
      {edges.map((x, i) => pillar(x, 'p' + i))}
      {edges.map((x, i) => (corners.has(i) ? pillar(x + pt * 1.1, 'r' + i) : null))}
      {dimensions && (
        <g fill={blue} style={{ fontFamily: "'Geist Mono', Consolas, monospace", fontWeight: 500 }}>
          <path
            d={`M${left} ${top - 5}V${dimTop - 7} M${right} ${top - 5}V${dimTop - 7} M${left} ${dimTop}H${right} M${right + 10} ${top}H${dimRight + 6} M${right + 10} ${ground}H${dimRight + 6} M${dimRight} ${top}V${ground}`}
            stroke={blue}
            strokeWidth="1"
            fill="none"
          />
          <path
            d={`M${left} ${dimTop}l8 -3.1v6.2Z M${right} ${dimTop}l-8 -3.1v6.2Z M${dimRight} ${top}l-3 8h6Z M${dimRight} ${ground}l-3 -8h6Z`}
          />
          <text x="442" y={dimTop - 8} className="dimtext" fontSize="16" textAnchor="middle">
            {c.span.toFixed(1)} m
          </text>
          <text
            transform={`translate(${dimRight + 19},155) rotate(-90)`}
            textAnchor="middle"
            className="dimtext"
            fontSize="15"
          >
            {c.height.toFixed(1)} m
          </text>
          {(noGates || dense ? [{ x: left, w: width, type: 'summary' }] : gateDim).map((b, i) => (
            <g key={i}>
              <path
                d={`M${b.x} ${ground + 11}V${bottom + 4} M${b.x + b.w} ${ground + 11}V${bottom + 4} M${b.x} ${bottom}h${b.w}M${b.x - 3} ${bottom + 3}l6 -6 M${b.x + b.w - 3} ${bottom + 3}l6 -6`}
                stroke="#687e90"
                strokeWidth="1"
                fill="none"
              />
              {b.w > 58 && (
                <text
                  x={b.x + b.w / 2}
                  y={bottom + 19}
                  className="subdim"
                  fontSize="13"
                  textAnchor="middle"
                  fill="#4a5f6e"
                >
                  {b.type === 'summary'
                    ? summary
                    : (b.w / scale).toFixed(1) + ' m' + (b.type !== 'panel' && b.w > 112 ? ' gate' : '')}
                </text>
              )}
            </g>
          ))}
          {expanded && (
            <text x="442" y="287" textAnchor="middle" fontSize="13" fill="#526577">
              Vertical scale enlarged for clarity
            </text>
          )}
        </g>
      )}
    </svg>
  )
}
export function Thumbnail({ kind }: { kind: Kind }) {
  return (
    <svg viewBox="0 0 64 32" fill="none" width="62" height="31" aria-hidden="true">
      {kind === 'barrier' ? (
        <g stroke="#272e33" strokeWidth="3.6">
          <path d="M7 9H57M7 17H57M7 25H57" />
          <path d="M7 8H57M7 16H57M7 24H57" stroke="#7f8891" strokeWidth=".8" />
        </g>
      ) : (
        <g stroke="#465058">
          <path
            d={
              kind === 'enclosure'
                ? 'M8 6 19 2H56V24L47 29H8ZM47 29V6H8M47 6L56 2M8 13H47M8 18H47M8 23H47M51 4V26'
                : 'M6 6H57V27H6ZM6 13H57M6 20H57'
            }
          />
          {join(kind === 'enclosure' ? 9 : 12).map((i) => (
            <path d={`M${11 + 4 * i} 6V27`} key={i} strokeWidth=".85" />
          ))}
        </g>
      )}
      {(kind === 'enclosure' ? [8, 27, 47, 56] : [6, 32, 57]).map((x) => (
        <g key={x} transform={`translate(${x} ${kind === 'enclosure' && x === 56 ? -3 : 0})`}>
          <path d="M0 4V28" stroke="#a77301" strokeWidth="3.6" />
          <path d="M0 4V28" stroke="#ffc315" strokeWidth="2.6" />
          <path d="M-3 29H3M-1.6 4H1.6" stroke="#222a32" strokeWidth="1.6" />
        </g>
      ))}
    </svg>
  )
}
