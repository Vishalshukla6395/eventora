import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useId } from 'react';
export function TrendChart({ data }) {
  const id = useId().replaceAll(':', '');
  const total = data.reduce((s, d) => s + d.registrations, 0);
  return (
    <div
      className="chart-container"
      role="img"
      aria-label={`${total} registrations in the last 30 days. ${data
        .filter((d) => d.registrations)
        .map((d) => `${d.date}: ${d.registrations}`)
        .join('; ')}`}
    >
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data} margin={{ top: 20, right: 18, bottom: 0, left: -24 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6255d9" stopOpacity={0.15} />
              <stop offset="100%" stopColor="#6255d9" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="#eeedf3" />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            minTickGap={40}
            tickFormatter={(v) =>
              new Date(`${v}T00:00:00Z`).toLocaleDateString('en', {
                month: 'short',
                day: 'numeric',
                timeZone: 'UTC',
              })
            }
            tick={{ fontSize: 12, fill: '#7e7d8b' }}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: '#7e7d8b' }}
            domain={[0, (max) => Math.max(4, max)]}
          />
          <Tooltip
            labelFormatter={(v) => String(v)}
            contentStyle={{ border: '1px solid #e6e5ed', borderRadius: 8, fontSize: 14 }}
          />
          <Area
            type="monotone"
            dataKey="registrations"
            name="Registrations"
            stroke="#6255d9"
            strokeWidth={2.5}
            fill={`url(#${id})`}
          />
        </AreaChart>
      </ResponsiveContainer>
      {total === 0 && <p className="chart-empty">Your first registration will start the story.</p>}
    </div>
  );
}
