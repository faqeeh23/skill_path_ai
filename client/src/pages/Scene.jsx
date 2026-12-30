import { useLanguage } from "../hooks/useLanguage";
import { useRef, useState, useEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Pause, Play } from 'lucide-react'
import { Button, Dialog } from '../components/ui/WorkspacePrimitives'
import Tech from '../components/ui/SceneTechnology'
import { milestones } from './journey.mjs'

gsap.registerPlugin(ScrollTrigger)
const points = [
  ['Git', 92, 365, 0],
  ['HTML', 243, 474, 0],
  ['CSS', 458, 510, 0],
  ['JavaScript', 337, 296, 1],
  ['React', 158, 136, 2],
  ['Laravel', 405, 78, 2],
  ['MySQL', 594, 216, 2],
]
const tracks = [
  ['M92 378 L92 404 Q92 413 105 420 L243 496', 0],
  ['M243 496 L306 530 Q321 538 336 531 L377 510 Q391 503 405 510 L458 536', 0],
  ['M458 530 L539 485 Q558 474 539 463 L365 365 Q337 350 337 319', 1],
  [
    'M92 384 L126 365 Q145 354 145 344 L145 308 Q145 297 163 287 L209 262 Q223 254 239 263 L337 317',
    0,
  ],
  ['M337 317 L208 244 Q195 236 195 221 L195 182 Q195 172 180 164 L158 152', 2],
  ['M158 152 L268 90 Q281 83 294 90 L317 102 Q329 110 343 103 L405 69', 2],
  [
    'M337 317 L420 271 Q436 262 436 249 L436 210 Q436 199 450 191 L511 158 Q525 150 539 158 L615 199',
    1,
  ],
  ['M405 90 L529 160', 2],
  [
    'M594 238 L594 282 Q594 293 578 303 L493 350 Q478 359 464 352 L427 332 Q414 325 402 332 L369 350',
    2,
  ],
  ['M243 492 L265 478 Q279 471 279 461 L279 427 Q279 415 293 407 L369 365', 0],
]
const slab =
  'M-66 -9 L-13 -38 Q0 -45 13 -38 L66 -9 Q82 0 66 9 L13 38 Q0 45 -13 38 L-66 9 Q-82 0 -66 -9 Z'
const side =
  'M-74 0 L-74 16 Q-74 21 -66 26 L-13 55 Q0 62 13 55 L66 26 Q74 21 74 16 V0 L0 38Z'
const tones = ['var(--circuit-ready)', 'var(--yellow)', 'var(--circuit-pending)']
function Material({ state }) {
  let glow = tones[state],
    active = state === 1
  return (
    <>
      <linearGradient id={'top' + state} x2=".3" y2="1">
        <stop
          stopColor={active ? '#AAB5FF' : state === 0 ? '#495678' : '#454F6D'}
        />
        <stop
          offset=".48"
          stopColor={active ? '#647BFF' : state === 0 ? '#34405C' : '#383F59'}
        />
        <stop
          offset="1"
          stopColor={active ? '#3948B8' : state === 0 ? '#222735' : '#252B40'}
        />
      </linearGradient>
      <linearGradient id={'wall' + state}>
        {[
          '#35405C',
          glow,
          '#313A54',
          '#222735',
          glow,
          '#252B40',
          '#151821',
          glow,
          '#282D43',
        ].map((c, i) => (
          <stop
            key={i}
            offset={[0, 0.018, 0.12, 0.4, 0.5, 0.58, 0.85, 0.982, 1][i]}
            stopColor={c}
          />
        ))}
      </linearGradient>
      <radialGradient id={'pool' + state}>
        <stop stopColor={glow} stopOpacity=".68" />
        <stop offset="1" stopColor={glow} stopOpacity="0" />
      </radialGradient>
    </>
  )
}
function Tile({ point, index, onSelect }) {
  const [name, x, y, state] = point
  const active = state === 1,
    mastered = state === 0,
    color = tones[state]
  const scale = active ? 1.48 : mastered ? 0.91 : 0.91
  const size = active ? 58 : name === 'React' ? 52 : 43
  return (
    <g
      transform={'translate(' + x + ' ' + y + ')'}
      className={'unit unit' + state}
      role="button"
      aria-haspopup="dialog"
      tabIndex={0}
      aria-label={'Explore ' + (name === 'MySQL' ? 'Databases (MySQL)' : name)}
      onKeyDown={(e) => {
        if (['Enter', ' '].includes(e.key)) {
          e.preventDefault()
          onSelect()
        }
      }}
      onClick={onSelect}
    >
      <ellipse
        cy="28"
        rx={active ? 202 : 110}
        ry={active ? 110 : 55}
        fill={'url(#pool' + state + ')'}
        opacity={active ? 0.78 : 0.42}
      />
      <g className="float" style={{ animationDelay: -index * 0.73 + 's' }}>
        <g className="hoverTile">
          <g transform={'scale(' + scale + ')'}>
            <path
              d={slab}
              transform="translate(0 30)"
              fill="#151821"
              stroke={color}
              strokeOpacity=".4"
            />
            <path
              d={side}
              transform="translate(0 13)"
              fill={'url(#wall' + state + ')'}
              stroke={color}
              strokeOpacity=".42"
            />
            <path
              d={slab}
              transform="translate(0 20)"
              fill={'url(#top' + state + ')'}
              stroke={color}
              strokeWidth="3"
              filter="url(#blur)"
            />
            <path
              d={slab}
              transform="translate(0 20)"
              fill={'url(#top' + state + ')'}
              stroke={color}
              strokeWidth="2"
            />
            <path
              d={side}
              fill={'url(#wall' + state + ')'}
              stroke={color}
              strokeWidth=".7"
            />
            <path
              d={side}
              fill={active ? '#3948B8' : mastered ? '#222735' : '#303951'}
              opacity=".58"
            />
            <path
              d={slab}
              transform="translate(0 11)"
              fill="none"
              stroke={color}
              strokeOpacity=".4"
            />
            <path
              d={slab}
              fill={'url(#top' + state + ')'}
              stroke={color}
              strokeWidth="1.7"
            />
            <path
              d={slab}
              transform="scale(.91)"
              fill="url(#shine)"
              stroke="#fff"
              strokeWidth=".65"
              strokeOpacity=".34"
            />
            <path
              d="M-73 -2 Q-76 4 -65 10 L-27 31"
              stroke="white"
              fill="none"
              opacity=".6"
            />
            {active && (
              <path
                d={slab}
                fill="none"
                stroke="white"
                strokeWidth="2.5"
                strokeDasharray="27 254"
                className="edgeLight"
              />
            )}
          </g>
          <g
            transform={
              'translate(' +
              -size / 2 +
              ' ' +
              (-size / 2 - (active ? 8 : 4)) +
              ')'
            }
            style={{ filter: 'drop-shadow(0px 4px 6px #0006)' }}
          >
            <Tech name={name} size={size} illuminated />
          </g>
          {mastered && (
            <g transform="translate(47 -25)">
              <circle r="12" fill="var(--yellow)" stroke="#222735" strokeWidth="2" />
              <path
                d="m-5 0 3 3.5 7-7"
                fill="none"
                stroke="#222735"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}
          <g transform={'translate(0 ' + (active ? 98 : 75) + ')'}>
            {active && (
              <>
                <rect
                  x="-71"
                  y="-20"
                  width="142"
                  height="38"
                  fill="#222735"
                  stroke="var(--yellow)"
                />
                <circle cx="-49" r="4.4" fill="var(--yellow)" />
              </>
            )}
            <text
              x={active ? 9 : 0}
              y="5"
              textAnchor="middle"
              fill={active ? 'white' : 'var(--node-label)'}
              fontSize={active ? 17 : 16}
              fontWeight={active ? 650 : 540}
            >
              {name === 'MySQL' ? 'Databases' : name}
            </text>
          </g>
        </g>
      </g>
    </g>
  )
}
export function Scene({ paused, reduced, onPause, destination, cta }) {
  const { t } = useLanguage()
  const legend = t(['Mastered', 'Learning now', 'Upcoming'], ['أتقنتها', 'تتعلّمها الآن', 'لاحقًا'])
  const [pick, setPick] = useState(null)
  const el = useRef(null),
    stage = useRef(null)
  const milestone = milestones.find(item => item.label === pick?.[0])
  useEffect(() => {
    if (paused) return
    const canvas = stage.current
    const ctx = gsap.context(() => {
      gsap.from('.unit', {
        opacity: 0,
        duration: 0.5,
        stagger: 0.075,
        ease: 'power2.out',
      })
      gsap.from('.circuit', {
        strokeDashoffset: 1,
        duration: 1.2,
        stagger: 0.055,
        ease: 'power2.out',
      })
      gsap.to('.stars', {
        yPercent: 8,
        scrollTrigger: {
          trigger: el.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      })
    }, el)
    return () => {
      ctx.revert()
      gsap.killTweensOf(canvas)
      gsap.set(canvas, { clearProps: "transform" })
    }
  }, [paused])
  function point(e) {
    if (paused || e.pointerType !== 'mouse') return
    const r = el.current.getBoundingClientRect()
    gsap.to(stage.current, {
      rotateY: ((e.clientX - r.left) / r.width - 0.5) * 12,
      rotateX: (0.5 - (e.clientY - r.top) / r.height) * 12,
      duration: 0.65,
      overwrite: true,
    })
  }
  return (
    <div
      className="scene"
      ref={el}
      onPointerMove={point}
      onPointerLeave={(e) =>
        !paused && e.pointerType === 'mouse' && gsap.to(stage.current, { rotateY: 0, rotateX: 0, duration: 0.65, overwrite: true })
      }
    >
      <svg
        ref={stage}
        className="sceneCanvas"
        viewBox="0 0 684 628"
        aria-label="Interactive sample full-stack learning roadmap"
      >
        <defs>
          {tones.map((color, i) => (
            <Material state={i} key={i} />
          ))}
          <linearGradient id="shine" x2="1" y2=".75">
            <stop stopColor="#fff" stopOpacity=".35" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".02" />
            <stop offset="1" stopColor="#ffffff" stopOpacity=".08" />
          </linearGradient>
          <filter id="blur" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <pattern
            id="floor"
            width="112"
            height="64"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 0 112 64M112 0 0 64"
              stroke="var(--grid)"
              strokeWidth=".8"
            />
            <circle cx="56" cy="32" r="1.6" fill="var(--gridDot)" />
          </pattern>
        </defs>
        <g className="stars">
          <rect
            x="-250"
            y="-200"
            width="1184"
            height="1020"
            fill="url(#floor)"
            className="gridfade"
          />
          {Array.from({ length: 235 }, (_, i) => (
            <circle
              key={i}
              cx={Math.sin(i * 2.41) * 432 + 344}
              cy={Math.cos(2.141 * i) * 390 + 328}
              r={i % 11 === 0 ? 1.8 : i % 4 === 0 ? 1.05 : 0.65}
              fill={i % 3 ? 'var(--glow)' : 'var(--circuit-ready)'}
              opacity={0.15 + (i % 7) * 0.085}
            />
          ))}
        </g>
        {[0, 1, 2].map((i) => (
          <ellipse
            key={i}
            cx="337"
            cy="331"
            rx={155 + i * 19}
            ry={84 + i * 10}
            fill="none"
            stroke="var(--yellow)"
            strokeDasharray={i === 1 ? '3 7' : undefined}
            opacity={0.55 - i * 0.16}
          />
        ))}
        {tracks.map(([d, s], i) => (
          <g key={i}>
            <path
              d={d}
              stroke={tones[s]}
              strokeWidth="7"
              fill="none"
              filter="url(#blur)"
              opacity={s === 2 ? 0.24 : 0.58}
            />
            <path
              d={d}
              className="circuit"
              pathLength="1"
              strokeDasharray="1"
              stroke={tones[s]}
              strokeWidth={s === 2 ? 1.6 : 2.5}
              fill="none"
              opacity={s === 2 ? 0.68 : 0.88}
            />
            <path
              d={d}
              fill="none"
              pathLength="100"
              className="beam"
              style={{ animationDelay: -i * 0.47 + 's' }}
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="1 99"
            />
          </g>
        ))}
        {points.map((pt, i) => (
          <Tile key={pt[0]} point={pt} index={i} onSelect={() => setPick(pt)} />
        ))}
      </svg>
      <div className="sceneFooter">
        <div className="legend">
          {legend.map((label, i) => (
            <span key={label}>
              <i style={{ background: tones[i], color: tones[i] }} />
              {label}
            </span>
          ))}
        </div>
        <button type="button" className="icon subtle" disabled={reduced}
          aria-label={paused ? t("Play animations", "تشغيل الحركة") : t("Pause animations", "إيقاف الحركة")} onClick={onPause}>
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      </div>
      {pick && (
        <Dialog title={pick[0]} close={() => setPick(null)}>
          <div className="row"><Tech name={pick[0]} size={36} />
            <b>{legend[pick[3]]} {t("on the sample path", "في المسار التجريبي")}</b>
          </div>
          <div className="surface"><h3>{milestone.title}</h3><p>{milestone.detail}</p>
            {milestone.code && <pre>{milestone.code}</pre>}
          </div>
          <Button to={destination}>{cta}</Button>
        </Dialog>
      )}
    </div>
  )
}
