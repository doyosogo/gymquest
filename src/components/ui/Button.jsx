import { LoaderCircle } from 'lucide-react'

import Icon from './Icon.jsx'

export default function Button({
  children, type = 'button', variant = 'primary', className = '', disabled, busy = false,
  busyLabel = 'Working…', icon, iconOnly = false, label, ...props
}) {
  return (
    <button {...props} type={type} data-variant={variant}
      className={`gq-button ${iconOnly ? 'gq-icon-button' : ''} ${className}`}
      disabled={disabled || busy} aria-busy={busy || undefined} aria-label={label}>
      {(icon || busy) && <Icon as={busy ? LoaderCircle : icon} />}
      {busy ? <span className={iconOnly ? 'sr-only' : undefined}>{busyLabel}</span> : children}
    </button>
  )
}
