import { memo } from 'react'
import { motion } from 'motion/react'
import useReducedMotion from '../../hooks/useReducedMotion'

// The mountains are deterministic so artwork stays still across dashboard updates.
function random(i) {
  const x = Math.sin(i * 33.879 + 1.17) * 1151
  return x - Math.floor(x)
}
function ridge(points, seed, rough = 9) {
  const lines = []
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1],
      [c, d] = points[i],
      n = Math.ceil((c - a) / 3)
    for (let j = 0; j < n; j++) {
      const t = j / n
      const y = b + (d - b) * t + (random(seed + i * 42 + j) - 0.5) * rough
      lines.push((a + (c - a) * t).toFixed(1) + ',' + y.toFixed(1))
    }
  }
  return 'M' + lines.join('L') + 'L' + points.at(-1).join(',') + 'V320H0Z'
}
const distant = ridge(
  [
    [0, 180],
    [240, 160],
    [310, 128],
    [340, 136],
    [391, 101],
    [420, 123],
    [448, 116],
    [492, 143],
    [592, 110],
    [640, 125],
    [699, 76],
    [760, 96],
  ],
  3,
  7,
)
const middle = ridge(
  [
    [0, 172],
    [213, 190],
    [289, 151],
    [327, 171],
    [403, 141],
    [435, 155],
    [483, 127],
    [544, 157],
    [650, 125],
    [712, 142],
    [760, 121],
  ],
  7,
)
const peak = ridge(
  [
    [0, 230],
    [290, 223],
    [410, 198],
    [492, 147],
    [523, 136],
    [577, 85],
    [596, 103],
    [608, 102],
    [633, 127],
    [647, 132],
    [672, 157],
    [760, 187],
  ],
  9,
  5,
)
const trail =
  'M462 311C507 268 631 252 573 236S464 229 512 205S653 185 594 163S536 157 559 132Q574 116 577 86'
function trees(n, x0, span, baseline, h) {
  return Array.from({ length: n }, (_, i) => {
    const x = x0 + (span * i) / n,
      y = baseline(i / n)
    return (
      <use
        key={i}
        href="#pine"
        transform={
          'translate(' +
          x +
          ' ' +
          y +
          ') scale(' +
          (0.14 + random(i + 21) * h) +
          ')'
        }
      />
    )
  })
}
export default memo(function Summit() {
  const paused = useReducedMotion()
  return (
    <svg
      className="summit"
      viewBox="0 0 760 310"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="terrain" x2="0" y2="1">
          <stop stopColor="#282D43" />
          <stop offset=".26" stopColor="#48547C" />
          <stop offset=".56" stopColor="#647BFF" />
          <stop offset="1" stopColor="#394469" />
        </linearGradient>
        <radialGradient id="dawn">
          <stop stopColor="#E8EBFF" />
          <stop offset=".25" stopColor="#A2AFFF" />
          <stop offset=".65" stopColor="#647BFF" stopOpacity=".55" />
          <stop offset="1" stopColor="#647BFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="summitRock" x2=".3" y2="1">
          <stop stopColor="#48547C" />
          <stop offset="1" stopColor="#151821" />
        </linearGradient>
        <linearGradient id="shade">
          <stop stopColor="#222735" />
          <stop offset=".27" stopColor="#222735" stopOpacity=".94" />
          <stop offset=".56" stopColor="#242A3E" stopOpacity=".35" />
          <stop offset=".77" stopColor="#303852" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lightCloud">
          <stop stopColor="#AAB5FF" stopOpacity="0" />
          <stop offset="1" stopColor="#E7EBFF" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0L-1 -9 -10 -7 -5 -15 -9 -13 -4 -21 -7 -19 -3 -27 -5 -26 0 -43 5 -27 3 -28 7 -19 4 -20 9 -13 5 -15 11 -7 1 -9 1 0Z"
        />
        <filter id="trailGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>
      <path d="M0 0H760V310H0Z" fill="url(#terrain)" />
      <ellipse cx="544" cy="136" rx="218" ry="134" fill="url(#dawn)" />
      <circle cx="531" cy="113" r="36" fill="#E0E5FF" />
      <g fill="#F5F7FE">
        {Array.from({ length: 92 }, (_, i) => (
          <circle
            key={i}
            cx={random(22 + i) * 750}
            cy={random(i + 411) * 115}
            r={random(i + 107) * 1.1 + 0.2}
            opacity={0.35 + random(i) * 0.58}
          />
        ))}
      </g>
      <g fill="url(#lightCloud)" opacity=".72">
        <path d="M298 81Q436 77 459 70L392 79 425 79 396 83Z" />
        <path d="M576 99L678 83 651 91 748 81 620 102Z" />
        <path d="M346 48L455 29 406 42 446 37 382 47Z" opacity=".56" />
      </g>
      <g className="comet">
        <path d="M385 69l89 -40" stroke="url(#lightCloud)" strokeWidth="1.3" />
        <circle cx="474" cy="29" r="1.7" fill="white" />
      </g>
      <path d={distant} fill="#7786B2" opacity=".85" />
      <path d={middle} fill="#58678D" />
      <path
        d="M324 207L422 143 499 187 574 213 691 133 759 111V310H324Z"
        fill="#3E4A72"
      />
      <path d={peak} fill="url(#summitRock)" />
      <path
        d="M577 84L522 136 491 146 453 174 504 153 522 150 557 125 537 149 575 112 563 115Z"
        fill="#D2DAEB"
      />
      <path
        d="M577 84L520 138 552 116 545 125 568 103 563 115 575 98 587 103Z"
        fill="#AAB5FF"
      />
      <path
        d="M589 100L626 164 613 131 637 147 606 106 596 106Z"
        fill="#293450"
      />
      <path d="M608 101L644 139 629 130 624 125Z" fill="#6574A1" />
      <path
        d="M340 220Q497 165 550 161T760 125L760 310H300Z"
        fill="#556389"
        opacity=".37"
      />
      <path
        d="M307 226C436 175 548 213 642 175S734 154 760 142V310H307Z"
        fill="#384362"
      />
      <path
        d="M0 210C366 268 448 172 591 205S690 210 760 183V312H0Z"
        fill="#29334B"
      />
      <path d="M321 300Q582 224 760 220V310H320Z" fill="#222735" />
      <g fill="#202538">
        {trees(94, 603, 157, (t) => 245 - 74 * t, 1.02)}
        <path d="M585 251L760 151V310H403Z" />
        {trees(68, 289, 175, (t) => 191 + 66 * t, 1.28)}
        <path d="M0 192L317 184 494 260 484 310H0Z" />
      </g>
      <path
        d={trail}
        fill="none"
        stroke="#647BFF"
        strokeWidth="8"
        filter="url(#trailGlow)"
        opacity=".8"
      />
      <motion.path
        d={trail}
        fill="none"
        stroke="#DAE0FF"
        strokeWidth="2.2"
        initial={paused ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: paused ? 0 : 1.6 }}
      />
      <path
        d={trail}
        className="lightTrace"
        fill="none"
        stroke="white"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeDasharray="7 440"
      />
      {[
        [573, 236],
        [512, 205],
        [594, 163],
        [559, 132],
        [577, 86],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="7" fill="#AAB5FF" filter="url(#trailGlow)" />
          <circle cx={x} cy={y} r="3" stroke="#AAB5FF" fill="#fff" />
        </g>
      ))}
      <g stroke="#E8EBFF" fill="#E8EBFF">
        <path d="M577 84V51" strokeWidth="2" />
        <path d="M578 52C588 46 594 58 604 50L604 64C593 72 589 60 578 66Z" />
      </g>
      <g fill="#151821">
        {trees(57, 611, 149, (t) => 312 - 65 * t, 2.26)}
        <path d="M581 310L760 235V310Z" />
        {trees(33, 300, 140, (t) => 234 + 88 * t, 2)}
        <path d="M0 218L308 216 460 310H0Z" />
      </g>
      <path d="M0 0H760V310H0Z" fill="url(#shade)" />
    </svg>
  )
})
