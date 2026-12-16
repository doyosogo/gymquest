export default function PageContainer({ width = 'standard', children }) {
  return <div className="gq-page" data-width={width}>{children}</div>
}
