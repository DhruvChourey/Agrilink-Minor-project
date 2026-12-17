import { Chart as C, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, BarElement } from 'chart.js'
import { Line, Bar } from 'react-chartjs-2'
import { HISTORY, FORECAST, DAYS, dayLabel, shortDate } from '../lib/data.js'
import { inr } from '../lib/format.js'
import { useStore } from '../lib/store.jsx'

const cv = (n, a = 1) => { const v = getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim().split(/\s+/).join(','); return `rgba(${v},${a})` }

C.register(LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, BarElement)
C.defaults.font.family = '"Geist Variable", system-ui, sans-serif'
C.defaults.color = '#7C847E'

const tooltipBase = {
  backgroundColor: '#0B4F5C', padding: 12, cornerRadius: 10, titleColor: 'rgba(255,255,255,.6)', bodyColor: '#fff',
  titleFont: { size: 12, weight: 400 }, bodyFont: { size: 13, family: '"Geist Mono Variable", monospace' }, displayColors: false,
}

export function PriceChart({ cid, mid, days = 30, compare = [], height = 300, showForecast = true }) {
  const { state } = useStore()
  const ink = cv('chart-ink'), grid = cv('chart-grid'), muted = cv('ink-3'), acc = cv('accent-600')
  const tooltip = { ...tooltipBase, backgroundColor: cv('brand-900') }
  const hist = HISTORY[cid][mid].slice(-days)
  const fc = FORECAST[cid][mid] ?? []
  const ahead = showForecast && fc.length > 0
  const labels = [...hist.map((d, i) => (d.date ? shortDate(d.date) : dayLabel(i - hist.length + 1))), ...(ahead ? fc.map((d, i) => (d.date ? shortDate(d.date) : dayLabel(i + 1))) : [])]
  const pad = (arr, before, after) => [...Array(before).fill(null), ...arr, ...Array(after).fill(null)]
  const n = hist.length
  const f = ahead ? fc.length : 0
  const datasets = [
    { label: 'Modal', data: pad(hist.map((d) => d.modal), 0, f), borderColor: ink, borderWidth: 2, pointRadius: 0, tension: 0.3, fill: { target: 'origin', above: cv('chart-ink', 0.06) } },
    ...compare.map((m, i) => ({ label: m, data: pad(HISTORY[cid][m].slice(-days).map((d) => d.modal), 0, f), borderColor: ['#B5532F', '#5E7F3A', '#A7843B'][i % 3], borderWidth: 1.5, pointRadius: 0, tension: 0.3, borderDash: [] })),
  ]
  if (ahead) {
    datasets.push(
      { label: 'Upper', data: pad([hist.at(-1).modal, ...fc.map((d) => d.hi)], n - 1, 0), borderWidth: 0, pointRadius: 0, tension: 0.3, fill: '+1', backgroundColor: cv('accent', 0.2) },
      { label: 'Lower', data: pad([hist.at(-1).modal, ...fc.map((d) => d.lo)], n - 1, 0), borderWidth: 0, pointRadius: 0, tension: 0.3, fill: false },
      { label: 'Forecast', data: pad([hist.at(-1).modal, ...fc.map((d) => d.modal)], n - 1, 0), borderColor: acc, borderWidth: 2.2, borderDash: [6, 5], pointRadius: (ctx) => (ctx.dataIndex === n + f - 1 ? 4 : 0), pointBackgroundColor: acc, tension: 0.3 },
    )
  }
  return (
    <div style={{ height }}>
      <Line
        key={state.theme + (state.palette || '')}
        data={{ labels, datasets }}
        options={{
          responsive: true, maintainAspectRatio: false, animation: { duration: 700, easing: 'easeOutQuart' },
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: { ...tooltip, filter: (i) => !['Upper', 'Lower'].includes(i.dataset.label) && i.raw != null, callbacks: { label: (i) => `${i.dataset.label}  ${inr(i.raw)}` } },
          },
          scales: {
            x: { grid: { display: false }, border: { display: false }, ticks: { color: muted, maxTicksLimit: 7, font: { size: 11 } } },
            y: { grid: { color: grid }, border: { display: false }, ticks: { color: muted, font: { size: 11 }, callback: (v) => '₹' + v.toLocaleString('en-IN') } },
          },
        }}
      />
    </div>
  )
}

export function Bars({ labels, values, height = 220, color, highlight = -1, money = true }) {
  const { state } = useStore()
  color = color || cv('chart-ink')
  const grid = cv('chart-grid'), muted = cv('ink-3')
  const tooltip = { ...tooltipBase, backgroundColor: cv('brand-900') }
  return (
    <div style={{ height }}>
      <Bar
        key={state.theme + (state.palette || '')}
        data={{ labels, datasets: [{ data: values, backgroundColor: values.map((_, i) => (i === highlight ? cv('accent') : color)), borderRadius: 6, maxBarThickness: 34 }] }}
        options={{
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { ...tooltip, callbacks: { label: (i) => (money ? inr(i.raw) : i.raw) } } },
          scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: muted, font: { size: 11 } } }, y: { grid: { color: grid }, border: { display: false }, ticks: { color: muted, font: { size: 11 } } } },
        }}
      />
    </div>
  )
}

export { DAYS }
