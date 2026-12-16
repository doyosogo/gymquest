export default function Brand({ compact = false }) {
  return (
    <span className="gq-brand">
      <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" focusable="false">
        <path d="M2 26 15 7h6L8 26H2Zm11 0L27 5h5L18 26h-5Z" />
      </svg>
      <span className={compact ? 'sr-only' : undefined}>GymQuest</span>
    </span>
  )
}
