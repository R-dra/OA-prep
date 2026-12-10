import type { BookLevel, DataTable } from "@/lib/drills/types";

export function DataTableView({ table, compact = false }: { table: DataTable; compact?: boolean }) {
  return (
    <figure className="overflow-x-auto">
      <figcaption className={`mb-1 font-medium ${compact ? "text-xs" : "text-sm"}`}>
        {table.title} <span className="font-normal text-muted">({table.unit})</span>
      </figcaption>
      <table className={`num w-full border-collapse ${compact ? "text-xs" : "text-sm sm:text-base"}`}>
        <thead>
          <tr className="border-b border-line text-muted">
            <th scope="col" className="py-1.5 pr-3 text-left font-normal">
              {table.rowHeader}
            </th>
            {table.cols.map((c) => (
              <th key={c} scope="col" className="px-2 py-1.5 text-right font-normal">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={r} className="border-b border-line last:border-0">
              <th scope="row" className="py-1.5 pr-3 text-left font-sans font-medium">
                {r}
              </th>
              {table.values[i].map((v, j) => (
                <td key={j} className="px-2 py-1.5 text-right">
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Grouped bar chart with value labels (a test needs exact values, so every bar is labelled). */
export function BarChartView({ table }: { table: DataTable }) {
  const W = 640;
  const H = 260;
  const pad = { l: 36, r: 8, t: 18, b: 26 };
  const max = Math.max(...table.values.flat());
  const niceMax = Math.ceil(max / 20) * 20;
  const groupW = (W - pad.l - pad.r) / table.cols.length;
  const barW = Math.min(28, (groupW - 16) / table.rows.length - 2);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / niceMax);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(niceMax * f));
  return (
    <figure>
      <figcaption className="mb-1 text-sm font-medium">
        {table.title} <span className="font-normal text-muted">({table.unit})</span>
      </figcaption>
      <ul className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
        {table.rows.map((r, i) => (
          <li key={r} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: `var(--series-${i + 1})` }} aria-hidden="true" />
            {r}
          </li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Bar chart: ${table.title}. Exact values are in each bar label.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--muted)" className="num">
              {t}
            </text>
          </g>
        ))}
        {table.cols.map((c, j) => {
          const gx = pad.l + j * groupW + (groupW - table.rows.length * (barW + 2)) / 2;
          return (
            <g key={c}>
              {table.rows.map((r, i) => {
                const v = table.values[i][j];
                const x = gx + i * (barW + 2);
                return (
                  <g key={r}>
                    <rect x={x} y={y(v)} width={barW} height={y(0) - y(v)} rx={2} fill={`var(--series-${i + 1})`}>
                      <title>{`${r}, ${c}: ${v}`}</title>
                    </rect>
                    <text x={x + barW / 2} y={y(v) - 4} textAnchor="middle" fontSize={10} fill="var(--fg)" className="num">
                      {v}
                    </text>
                  </g>
                );
              })}
              <text x={pad.l + j * groupW + groupW / 2} y={H - 8} textAnchor="middle" fontSize={12} fill="var(--muted)">
                {c}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

export function OrderBookView({ bids, asks, compact = false }: { bids: BookLevel[]; asks: BookLevel[]; compact?: boolean }) {
  const rows = Math.max(bids.length, asks.length);
  return (
    <table className={`num w-full max-w-md border-collapse ${compact ? "text-xs" : "text-sm sm:text-base"}`} aria-label="Order book">
      <thead>
        <tr className="border-b border-line text-xs text-muted">
          <th scope="col" className="py-1 text-right font-normal">Bid size</th>
          <th scope="col" className="py-1 pr-3 text-right font-normal">Bid</th>
          <th scope="col" className="py-1 pl-3 text-left font-normal">Ask</th>
          <th scope="col" className="py-1 text-left font-normal">Ask size</th>
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: rows }, (_, i) => (
          <tr key={i} className="border-b border-line last:border-0">
            <td className="py-1 text-right text-muted">{bids[i]?.size.toLocaleString("en-GB")}</td>
            <td className="py-1 pr-3 text-right font-medium text-good">{bids[i]?.price.toFixed(2)}</td>
            <td className="py-1 pl-3 text-left font-medium text-bad">{asks[i]?.price.toFixed(2)}</td>
            <td className="py-1 text-left text-muted">{asks[i]?.size.toLocaleString("en-GB")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
