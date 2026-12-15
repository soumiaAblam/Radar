const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2, useGrouping: 'always' })
export const format = (n: number | null) => n === null ? '—' : number.format(n)
export const date = (d: string | null) => d && Number.isFinite(Date.parse(d))
  ? new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha'
