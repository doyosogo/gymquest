import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'

const compact = new Intl.NumberFormat(undefined, { notation: 'compact' })

export default function DashboardVolumeChart({ sessions }) {
  return (
    <ResponsiveContainer>
      <BarChart data={sessions} accessibilityLayer={false} margin={{ left: 0, right: 4, top: 8, bottom: 0 }}>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
        <YAxis width={48} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }}
          tickFormatter={value => compact.format(value)} />
        <Bar dataKey="volume" fill="var(--accent)" radius={[4, 4, 0, 0]} minPointSize={0} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}
