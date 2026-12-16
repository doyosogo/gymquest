export default function Surface({ as: Tag = 'section', header, footer, tone, className = '', children, ...props }) {
  return (
    <Tag {...props} data-tone={tone} className={`gq-surface ${className}`}>
      {header && <header className="gq-surface-header">{header}</header>}
      {children}
      {footer && <footer className="gq-surface-footer">{footer}</footer>}
    </Tag>
  )
}
