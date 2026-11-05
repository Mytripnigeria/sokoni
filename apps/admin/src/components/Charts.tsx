// Plain CSS charts, no chart library. Heights are fixed px so the bars line up in every browser.
export function BarChart({
  data,
  format,
  label,
}: {
  data: { label: string; value: number }[]
  format: (value: number) => string
  label: string
}) {
  const max = Math.max(...data.map((item) => item.value), 1)
  return (
    <div className="bars" role="img" aria-label={label}>
      {data.map((item) => (
        <div className="bar-col" key={item.label}>
          <span className="bar-value">{format(item.value)}</span>
          <div className="bar" style={{ height: `${(item.value / max) * 150}px` }} />
          <span className="bar-label">{item.label}</span>
        </div>
      ))}
    </div>
  )
}

export function HorizontalBars({
  data,
  format,
}: {
  data: { label: string; value: number }[]
  format: (value: number) => string
}) {
  const max = Math.max(...data.map((item) => item.value), 1)
  return (
    <div className="hbars">
      {data.map((item) => (
        <div key={item.label}>
          <div className="hbar-head">
            <span>{item.label}</span>
            <span className="num">{format(item.value)}</span>
          </div>
          <div className="hbar-track" role="presentation">
            <div className="hbar-fill" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}
