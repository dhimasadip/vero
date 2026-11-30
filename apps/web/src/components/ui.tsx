import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Dumbbell, X } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Heading({ title, detail, action, back }: { title: string; detail?: string; action?: ReactNode; back?: string }) {
  return <div className="page-heading">
    <div>{back && <Link className="back-link" to={back}><ArrowLeft size={16} /> Back</Link>}
      <h1>{title}</h1>{detail && <p>{detail}</p>}</div>{action}
  </div>
}
export function Section({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={className}><div className="section-head"><h2>{title}</h2>{action}</div>{children}</section>
}
export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="text-link" to={to}>{children} <ArrowRight size={15} /></Link>
}
export function Empty({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <div className="empty panel"><Dumbbell size={24} /><h3>{title}</h3><p>{detail}</p>{action}</div>
}
export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const label = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={dialog} className="modal" aria-labelledby={label} onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal-inner">
      <div className="section-head"><h2 id={label}>{title}</h2><button type="button" className="icon-button" aria-label="Close" onClick={close}><X size={20} /></button></div>
      {children}
    </div>
  </dialog>
}

export function NumberField({ value, onChange, label, min = 0, max, step = 'any', placeholder, required }: {
  value: number | undefined; onChange: (n: number | undefined) => void; label: string; min?: number; max?: number; step?: string | number; placeholder?: string; required?: boolean;
}) {
  return <label>{label}<input aria-label={label} type="number" inputMode={step === 1 ? 'numeric' : 'decimal'} min={min} max={max} step={step} value={value ?? ''} onChange={e => onChange(e.target.value === '' ? undefined : e.target.valueAsNumber)} placeholder={placeholder} required={required} /></label>
}
