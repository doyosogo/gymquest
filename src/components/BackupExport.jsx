import { useState } from 'react'
import { persistenceMessage, usePersistence } from '../persistence/appContext.js'
import Button from './ui/Button.jsx'
import Feedback from './ui/Feedback.jsx'

export default function BackupExport() {
  const { store } = usePersistence()
  const [message, setMessage] = useState('')

  function download() {
    const result = store.exportBackup()
    if (!result.ok) {
      setMessage(persistenceMessage(result.code))
      return
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'gymquest-recovery.json'
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    const details = [
      result.partial && 'Some storage entries were unavailable.',
      result.redacted && 'Recognised credentials were omitted from the export.',
    ].filter(Boolean)
    setMessage(['Backup download started.', ...details].join(' '))
  }

  return (
    <div className="space-y-2">
      <Button variant="secondary" onClick={download}>Export recovery copy</Button>
      <p className="text-sm gq-secondary">The file may contain private workout data. Keep it somewhere safe. A separate export survives clearing this site’s browser data.</p>
      {message && <Feedback>{message}</Feedback>}
    </div>
  )
}
