export const inr = (n, d = 0) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d })
export const pct = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(d) + '%'
export const lakh = (n) => (n >= 1e5 ? '₹' + (n / 1e5).toFixed(2) + ' L' : inr(n))
export const cx = (...a) => a.filter(Boolean).join(' ')
