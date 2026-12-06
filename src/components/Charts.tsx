"use client";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export const SERIES = Array.from({ length: 8 }, (_, i) => `var(--series-${i + 1})`);
const axis = { stroke: "var(--viz-axis)", fontSize: 11, tickLine: false, axisLine: false } as const;
const tooltipStyle = {
  contentStyle: { background: "var(--viz-surface)", border: "1px solid var(--viz-grid)", borderRadius: 10, fontSize: 12, color: "var(--viz-text)" },
  labelStyle: { color: "var(--viz-text)", fontWeight: 600 },
  itemStyle: { color: "var(--viz-text)" },
};
const shortDate = (d: string) => {
  const x = new Date(d.length === 10 ? d + "T00:00:00" : d);
  return x.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

/** Single-series line (e.g. WPM over time). One measure per chart: never a dual axis. */
export function TrendLine({ data, x, y, name, unit = "", height = 220, target, domain }: { data: Record<string, unknown>[]; x: string; y: string; name: string; unit?: string; height?: number; target?: number; domain?: [number | "auto", number | "auto"] }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
        <XAxis dataKey={x} tickFormatter={shortDate} {...axis} minTickGap={24} />
        <YAxis {...axis} domain={domain ?? [0, "auto"]} unit={unit} width={44} />
        <Tooltip {...tooltipStyle} labelFormatter={(l) => shortDate(String(l))} formatter={(v) => [`${v}${unit}`, name]} cursor={{ stroke: "var(--viz-axis)", strokeDasharray: "3 3" }} />
        {target !== undefined && <ReferenceLine y={target} stroke="var(--viz-axis)" strokeDasharray="4 4" label={{ value: `Target ${target}${unit}`, fill: "var(--viz-axis)", fontSize: 11, position: "insideTopRight" }} />}
        <Line type="monotone" dataKey={y} name={name} stroke="var(--series-1)" strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: "var(--series-1)" }} activeDot={{ r: 5, stroke: "var(--viz-surface)", strokeWidth: 2 }} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Single-series bars (e.g. practice minutes per day) with an optional goal line. */
export function DailyBars({ data, x, y, name, unit = "", height = 200, goal, color = "var(--series-1)", dateAxis = true }: { data: Record<string, unknown>[]; x: string; y: string; name: string; unit?: string; height?: number; goal?: number; color?: string; dateAxis?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }} barCategoryGap={3}>
        <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
        <XAxis dataKey={x} tickFormatter={dateAxis ? shortDate : undefined} {...axis} minTickGap={16} />
        <YAxis {...axis} width={44} allowDecimals={false} />
        <Tooltip {...tooltipStyle} labelFormatter={(l) => (dateAxis ? shortDate(String(l)) : String(l))} formatter={(v) => [`${v}${unit}`, name]} cursor={{ fill: "var(--viz-grid)", opacity: 0.5 }} />
        {goal !== undefined && goal > 0 && <ReferenceLine y={goal} stroke="var(--viz-axis)" strokeDasharray="4 4" label={{ value: `Goal ${goal}${unit}`, fill: "var(--viz-axis)", fontSize: 11, position: "insideTopRight" }} />}
        <Bar dataKey={y} name={name} fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Several entities on one shared measure (compare students). Colour follows the entity's fixed slot. */
export function MultiLine({ data, x, series, unit = "", height = 280 }: { data: Record<string, unknown>[]; x: string; series: { key: string; name: string; slot: number }[]; unit?: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="var(--viz-grid)" vertical={false} />
        <XAxis dataKey={x} tickFormatter={shortDate} {...axis} minTickGap={24} />
        <YAxis {...axis} unit={unit} width={44} />
        <Tooltip {...tooltipStyle} labelFormatter={(l) => shortDate(String(l))} formatter={(v, n) => [`${v}${unit}`, n]} cursor={{ stroke: "var(--viz-axis)", strokeDasharray: "3 3" }} />
        <Legend wrapperStyle={{ fontSize: 12, color: "var(--viz-text)" }} />
        {series.map((s) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={SERIES[s.slot % 8]} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: SERIES[s.slot % 8] }} activeDot={{ r: 5, stroke: "var(--viz-surface)", strokeWidth: 2 }} connectNulls />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
