import { useId } from 'react'

interface SceneProps {
  length: number
  height: number
  gate: number
  gauge: number
  barb: boolean
  method: string
}

// This is a detail of a typical run, not a count of the job's posts or bays.
export function FenceScene({ length, height, gate, gauge, barb, method }: SceneProps) {
  const id = 'fence' + useId().replace(/[^a-z0-9]/gi, '')
  const paint = (name: string) => 'url(#' + id + name + ')'
  const offset = 388,
    floor = 195,
    slope = -0.08
  const scale = Math.min(19.8, (barb ? 129 : 145) / height)
  const h = height * scale,
    top = -h
  const open = gate * scale,
    hinge = open / 2 + 6
  const span = 310
  const wire = gauge === 9 ? 1.02 : 0.74
  const step = Math.min(scale * 0.55, 9.6)
  const edge = '#35434d',
    guide = '#355770'
  const steel = paint('steel'),
    rail = paint('rail'),
    dark = paint('dark')
  const posts: number[] = []
  if (gate) {
    const n = Math.max(1, Math.ceil((span - hinge) / (scale * 10)))
    for (let i = 0; i <= n; i++) {
      const x = hinge + ((span - hinge) * i) / n
      posts.push(-x, x)
    }
  } else {
    const n = Math.ceil((2 * span) / (scale * 10))
    for (let i = 0; i <= n; i++) posts.push(-span + (2 * span * i) / n)
  }
  const ranges = gate
    ? [
        [-span, -hinge],
        [hinge, span],
      ]
    : [[-span, span]]
  const label = gate ? gate + ' ft' : length.toLocaleString('en-US') + ' LF total run'
  const labelGap = Math.min(74, open / 2 - 12)

  function pillar(x: number, gatePost: boolean) {
    const w = gatePost ? 11.5 : 7.2
    return (
      <g key={x} transform={`translate(${x},0)`}>
        <ellipse rx={w * 1.5} ry={w * 0.4} fill="#1e2b39" opacity=".18" />
        {method === 'concrete' && (
          <>
            <ellipse rx={w * 1.12} ry={w * 0.34} cy="1" fill="#85959f" />
            <ellipse rx={w * 1.12} ry={w * 0.34} fill="#e2e6e7" stroke="#a1aeb4" strokeWidth=".8" />
          </>
        )}
        <rect
          x={-w / 2}
          y={top - 4}
          width={w}
          height={h + 5}
          rx="1"
          fill={steel}
          stroke={edge}
          strokeWidth=".7"
        />
        <ellipse rx={w / 2} ry={w * 0.12} fill="#27353e" opacity=".36" />
        <path
          d={`M${-w * 0.6} ${top - 3}q0 -5 ${w * 0.6} -5t${w * 0.6} 5z`}
          fill={steel}
          stroke={edge}
          strokeWidth=".75"
        />
        <rect
          x={-w * 0.61}
          y={top - 4}
          width={w * 1.22}
          height="3"
          rx=".6"
          fill={dark}
          stroke={edge}
          strokeWidth=".5"
        />
        {barb && (
          <g strokeLinecap="round">
            <path d={`M0 ${top - 4}l10 -21`} stroke={edge} strokeWidth="3.2" />
            <path d={`M-.4 ${top - 4}l10 -21`} stroke="#a5b4bd" strokeWidth="1.5" />
          </g>
        )}
        {[-h + 0.8, -h * 0.75, -h * 0.49, -h * 0.24, -7].map((y, i) => (
          <g key={y} transform={`translate(0 ${y})`}>
            <rect
              x={-w * 0.59}
              width={w * 1.18}
              height={i === 0 ? 4 : 2.8}
              fill={dark}
              rx=".6"
              stroke={edge}
              strokeWidth=".5"
            />
            <path d={`M${-w * 0.48} .5h${w * 0.88}`} stroke="white" strokeWidth=".58" opacity=".87" />
            <circle cx={w * 0.43} cy="1.4" r=".95" stroke={edge} strokeWidth=".55" fill="#d8e0e6" />
          </g>
        ))}
      </g>
    )
  }

  function gateLeaf(side: number) {
    const w = open / 2 - 11.4,
      ht = h - 14
    return (
      <g key={side} transform={`translate(${-side * (open / 2 - 6.7)} ${top + 4}) scale(${side} 1)`}>
        <rect width={w} height={ht} fill={paint('mesh')} />
        <path d={`M0 ${ht}L${w} 0`} stroke={edge} strokeWidth="5" />
        <path d={`M0 ${ht - 1}L${w} -1`} stroke="#a5b0b8" strokeWidth="2.8" />
        <path d={`M0 ${ht - 1.6}L${w} -1.6`} stroke="#f2f5f7" strokeWidth=".8" />
        {[0, ht].map((y) => (
          <rect
            key={y}
            x="-2"
            y={y - 3}
            width={w + 4}
            height="6.4"
            rx="1.8"
            fill={rail}
            stroke={edge}
            strokeWidth=".8"
          />
        ))}
        {[0, w].map((x) => (
          <rect
            key={x}
            x={x - 3.1}
            y="-2.8"
            width="6.2"
            height={ht + 6.2}
            rx="2"
            fill={steel}
            stroke={edge}
            strokeWidth=".85"
          />
        ))}
        {[ht * 0.12, ht * 0.88].map((y) => (
          <g key={y} transform={`translate(0,${y})`}>
            <rect x="-18.7" y="-2.7" width="23" height="5.4" rx="1" fill={rail} stroke={edge} />
            <rect x="-8" y="-6" width="4.4" height="12" rx="1" fill={dark} stroke={edge} />
            <circle cx="1" r="1.25" stroke={edge} fill="#d6dce2" />
          </g>
        ))}
        <path d={`M${w - 7} ${ht - 18}v${h - ht + 14}`} stroke={edge} strokeWidth="2.6" />
        <rect x={w - 10} y={ht - 12} width="9.3" height="4.1" rx=".8" fill={rail} stroke={edge} />
        {[0, ht - 5].map((y) => (
          <path key={y} stroke={edge} strokeWidth="1.35" d={`M${w - 12} ${y}v5 M12 ${y}v5`} />
        ))}
      </g>
    )
  }

  function bollard(x: number) {
    const high = 55
    return (
      <g key={x} transform={`translate(${x - 22} 16)`}>
        <path d="M-7 1l-30 15q-2 3 13 1L8 2z" fill="#42586e" opacity=".23" />
        <ellipse rx="18" ry="4" fill="#435468" opacity=".2" filter={paint('soft')} />
        <ellipse rx="12" ry="3.3" fill="#70808c" />
        <ellipse rx="12" ry="3.3" cy="-1.5" fill="#b8c1c7" stroke="#687985" strokeWidth=".6" />
        <rect
          x="-8"
          y={-high}
          width="16"
          height={high - 1}
          rx="2"
          fill={paint('yellow')}
          stroke="#b27400"
          strokeWidth=".65"
        />
        <ellipse rx="8" ry="2.8" cy={-high} fill="#ffe48b" stroke="#b18211" strokeWidth=".7" />
        <ellipse rx="6.8" ry="1.9" cy={1 - high} fill="#ffce2f" />
        {[7, 17].map((y) => (
          <path key={y} d={`M-8 ${y - high}q8 3.5 16 0v5q-8 3.5 -16 0z`} fill={dark} />
        ))}
        <path d="M-8 -5q8 3.5 16 0v4q-8 3.5 -16 0z" fill="#313b44" />
      </g>
    )
  }

  return (
    <svg
      className="fence-scene"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 760 285"
      width="100%"
      role="img"
      aria-label={`Detail of ${length} linear feet of ${height} ft, ${gauge} gauge chain-link fence${gate ? ' with a ' + gate + ' ft double swing gate' : ''}${barb ? ', topped with three strands of barbed wire' : ''}.`}
      style={{ display: 'block', fontFamily: "'Geist Mono', Consolas, monospace" }}
    >
      <defs>
        <style>{`@media (max-width:600px) {
        .fence-scene .mark { font-size: 23px; }
        .fence-scene .mark-detail { display:none; }
      }`}</style>
        <linearGradient id={id + 'steel'}>
          <stop stopColor="#465663" />
          <stop offset=".25" stopColor="#afbdc6" />
          <stop offset=".56" stopColor="#edf3f6" />
          <stop offset=".69" stopColor="#93a0aa" />
          <stop offset="1" stopColor="#374752" />
        </linearGradient>
        <linearGradient id={id + 'dark'}>
          <stop stopColor="#0b1620" />
          <stop offset=".35" stopColor="#384751" />
          <stop offset=".6" stopColor="#516472" />
          <stop offset="1" stopColor="#111c26" />
        </linearGradient>
        <linearGradient id={id + 'rail'} x2="0" y2="1">
          <stop stopColor="#3e4b56" />
          <stop offset=".14" stopColor="#dce7ed" />
          <stop offset=".4" stopColor="#8799a5" />
          <stop offset=".85" stopColor="#48545f" />
          <stop offset="1" stopColor="#293743" />
        </linearGradient>
        <linearGradient id={id + 'yellow'}>
          <stop stopColor="#b47807" />
          <stop offset=".22" stopColor="#efaa04" />
          <stop offset=".55" stopColor="#ffc415" />
          <stop offset=".77" stopColor="#ffd549" />
          <stop offset=".87" stopColor="#ffed99" />
          <stop offset="1" stopColor="#ebaf06" />
        </linearGradient>
        <linearGradient id={id + 'deck'} x1="0" x2="0.66" y1="0" y2="1">
          <stop stopColor="#d5dee3" />
          <stop offset=".42" stopColor="#eff2f3" />
          <stop offset="1" stopColor="#d9e0e4" />
        </linearGradient>
        <pattern id={id + 'grid'} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="9" cy="9" r=".8" fill="#cbd7e0" />
        </pattern>
        <pattern id={id + 'mesh'} width={step} height={step * 1.22} patternUnits="userSpaceOnUse">
          <path
            d={`M-1.6 -1.95L${step + 1.6} ${step * 1.22 + 1.95} M${step + 1.6} -1.95L-1.6 ${step * 1.22 + 1.95}`}
            stroke="#485764"
            strokeWidth={wire}
            fill="none"
          />
        </pattern>
        <filter
          id={id + 'soft'}
          x="-100%"
          y="-250%"
          width="300%"
          height="600%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="2.8" />
        </filter>
      </defs>
      <rect width="760" height="285" fill="#f5f8fa" />
      <rect width="760" height="285" fill={paint('grid')} opacity=".74" />
      <g transform={`matrix(1 ${slope} 0 1 ${offset} ${floor})`}>
        <path
          d="M-368 37H284L326 7"
          fill="none"
          stroke="#526779"
          strokeWidth="8"
          filter={paint('soft')}
          opacity=".18"
        />
        <path d="M-371 30H281V36H-371z" fill="#bdc9d0" />
        <path d="M281 30l81 -57v6l-81 57z" fill="#a1afb9" />
        <path d="M-371 30H281L362 -27H-290z" fill={paint('deck')} stroke="#c8d3d9" strokeWidth=".8" />
        {[-270, -164, -54, 56, 166, 276].map((x) => (
          <g key={x}>
            <path d={`M${x + 38} -27l-81 57v6`} stroke="#b0bec7" strokeWidth=".8" fill="none" />
            <path d={`M${x + 39} -27l-81 57`} stroke="#f9fbfc" strokeWidth=".8" fill="none" />
          </g>
        ))}
        {gate > 0 &&
          [-1, 1].map((sign) => (
            <path
              key={sign}
              d={`M${sign * (open / 2 - 22) + 38} -26l-30 21m-12 8l-38 26`}
              stroke="#edb211"
              strokeWidth="3.7"
            />
          ))}
        <g transform={`matrix(1 0 .31 -.158 0 0)`} opacity=".27">
          <rect x={-span} width={2 * span} y={top} height={h} fill={paint('mesh')} />
          <path d={`M${-span} ${top}h${span * 2}`} stroke={edge} strokeWidth="6" />
          {posts.map((x) => (
            <path key={x} d={`M${x} 0V${top}`} stroke={edge} strokeWidth="9" />
          ))}
          {gate > 0 && (
            <path d={`M${-open / 2} 0L0 ${top}L${open / 2} 0`} fill="none" stroke={edge} strokeWidth="5" />
          )}
        </g>
        {ranges.map(([l, r]) => (
          <g key={l}>
            <rect x={l} y={top + 1} width={r - l} height={h - 5} fill={paint('mesh')} />
            <rect x={l} y={top - 1.7} width={r - l} height="4.7" fill={rail} stroke={edge} strokeWidth=".6" />
            <path d={`M${l} -5H${r}`} stroke={edge} strokeWidth="1.3" />
            {[l + 7, r - 7].map((x) => (
              <path key={x} d={`M${x} ${top + 1}V-6`} stroke="#465761" strokeWidth="2" />
            ))}
          </g>
        ))}
        {gate > 0 && (
          <>
            {[-1, 1].map(gateLeaf)}
            <rect x="-12" y={top * 0.5 - 6} width="24" height="10" rx="1.5" fill={dark} stroke="#12202b" />
            <rect x="-9" y={top * 0.5 - 4} width="17" height="3" fill={rail} />
            <rect x="-2.5" y={top * 0.5 - 3} width="6" height="7.5" fill="#ffbc00" stroke={edge} />
          </>
        )}
        {posts.map((x) => pillar(x, Math.abs(x) === hinge && !!gate))}
        {barb &&
          ranges.map(([l, r]) => (
            <g key={l}>
              {[0, 1, 2].map((i) => (
                <g key={i} transform={`translate(${i * 3 + 4},${top - 11 - i * 7})`}>
                  <path d={`M${l} 0H${r}`} stroke={edge} strokeWidth="1.2" />
                  {Array.from({ length: Math.floor((r - l - 5) / 19) }, (_, j) => (
                    <path
                      key={j}
                      d={`M${l + 11 + j * 19} -2.2l3.8 4.4m-.4 -4.4l-3.4 4.4`}
                      stroke={edge}
                      strokeWidth=".9"
                    />
                  ))}
                </g>
              ))}
            </g>
          ))}
        {gate > 0 && [-(hinge + 32), hinge + 40].map(bollard)}
      </g>
      <g fill={guide} stroke={guide} strokeWidth="1">
        <g transform={`translate(${offset - span},${floor - slope * span})`}>
          <path d={`M-9 0H-41M-9 ${top}H-41M-36 0V${top}`} fill="none" />
          <path d={`M-36 0l-2.4 -8h4.8zM-36 ${top}l-2.4 8h4.8z`} />
          <text
            className="mark"
            transform={`translate(-45 ${top * 0.5})rotate(-90)`}
            fontSize="16"
            fontWeight="600"
            textAnchor="middle"
            stroke="none"
          >
            {height} ft
          </text>
        </g>
        <g transform={`matrix(1 ${slope} 0 1 ${offset} ${floor + 52})`}>
          {gate > 0 && (
            <g>
              <path
                d={`M${-open / 2} -45V6M${open / 2} -45V6M${-open / 2} 0H${-labelGap} M${open / 2} 0H${labelGap}`}
                stroke={guide}
                fill="none"
              />
              <path d={`M${-open / 2} 0l9 -2.3v4.6zM${open / 2} 0l-9 -2.3v4.6z`} />
            </g>
          )}
          <text
            className="mark"
            y="5.5"
            textAnchor="middle"
            stroke="none"
            fontSize={gate === 12 ? 14 : 16}
            fontWeight="600"
          >
            {label}
            {gate > 0 && <tspan className="mark-detail"> opening</tspan>}
          </text>
        </g>
      </g>
    </svg>
  )
}
