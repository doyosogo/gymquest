import { Check, CircleAlert, Info, LoaderCircle, Search, TriangleAlert } from 'lucide-react'
import Icon from './Icon.jsx'

const icons = { success: Check, error: CircleAlert, warning: TriangleAlert, info: Info, loading: LoaderCircle, empty: Search }

export default function Feedback({ tone = 'info', className = '', children }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} data-tone={tone} className={`gq-feedback ${className}`}>
      <Icon as={icons[tone] ?? Info} />
      <span>{children}</span>
    </div>
  )
}
