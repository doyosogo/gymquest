import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import Button from './Button.jsx'

export default function Dialog({ title, onClose, children }) {
  const dialog = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element.showModal()
    element.querySelector('button').focus()
    return () => {
      element.close()
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog ref={dialog} className="gq-dialog" aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose() }}>
      <header className="gq-dialog-header">
        <h2 id={titleId} className="gq-heading">{title}</h2>
        <Button variant="ghost" iconOnly label="Close" icon={X} onClick={onClose} />
      </header>
      {children}
    </dialog>
  )
}
