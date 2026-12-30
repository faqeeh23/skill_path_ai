import { useLanguage } from "../../hooks/useLanguage";
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import useReducedMotion from '../../hooks/useReducedMotion'
import { X } from 'lucide-react'

export function Button({ to, secondary, children, className = '', ...props }) {
  const Tag = to ? Link : 'button'
  const reduced = useReducedMotion()
  function lean(e) {
    if (reduced || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.translate =
      (e.clientX - r.left - r.width / 2) * 0.045 +
      'px ' +
      (e.clientY - r.top - r.height / 2) * 0.095 +
      'px'
  }
  return (
    <Tag
      to={to}
      className={'btn ' + (secondary ? 'secondary ' : 'primary ') + className}
      onPointerMove={lean}
      onPointerLeave={(e) => (e.currentTarget.style.translate = '')}
      {...props}
    >
      {children}
    </Tag>
  )
}
export function Dialog({ title, children, close, wide = false }) {
  const { t } = useLanguage()
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    el.showModal()
    el.querySelector('input[type="search"]')?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'workspaceDialog wide' : 'workspaceDialog'}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialogInner stack">
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" aria-label={t("Close", "إغلاق")} onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Ring({ value, size = 94 }) {
  const paused = useReducedMotion()
  return (
    <div className="progressRing" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100">
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          stroke="var(--line)"
          strokeWidth="7"
        />
        <motion.circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          stroke={value === 100 ? "var(--success)" : "var(--accent)"}
          strokeLinecap="round"
          strokeWidth="7"
          initial={paused ? false : { pathLength: 0 }}
          animate={{ pathLength: value / 100 }}
          transition={{ duration: paused ? 0 : 0.25 }}
        />
      </svg>
      <b>{value}%</b>
    </div>
  )
}
export function Reveal({ children, delay = 0, className = '', ...props }) {
  const paused = useReducedMotion()
  return (
    <motion.section
      {...props}
      className={className}
      initial={paused ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.22,
        delay: paused ? 0 : delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.section>
  )
}

export function PageEntrance({ children }) {
  const reduced = useReducedMotion()
  return <motion.div initial={reduced ? false : { opacity: 0.6, y: 5 }}
    animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
    {children}
  </motion.div>
}

export function ProgressTrack({ value, max, label }) {
  const reduced = useReducedMotion()
  const { language } = useLanguage()
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  return <div className="track" data-complete={ratio === 1} role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={max || 1} aria-valuenow={value}>
    <motion.div initial={reduced ? false : { scaleX: 0 }} animate={{ scaleX: ratio }}
      transition={reduced ? { duration: 0 } : undefined}
      style={{ transformOrigin: language === "ar" ? "right" : "left", width: "100%" }} />
  </div>
}
