import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DayPoint } from "../../shared/aggregate";
import { PLATFORM_COLORS } from "../../shared/colors";
import {
  PLATFORMS,
  PLATFORM_LABELS,
  type Platform,
} from "../../shared/platform";

/** Minutes per day, stacked by platform. */
export function DailyUsageChart({ data }: { data: DayPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" fontSize={12} />
        <YAxis fontSize={12} unit="m" />
        <Tooltip />
        <Legend />
        {PLATFORMS.map((platform) => (
          <Bar
            key={platform}
            dataKey={platform}
            name={PLATFORM_LABELS[platform]}
            stackId="usage"
            fill={PLATFORM_COLORS[platform]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Total minutes per day as a line. */
export function TrendChart({ data }: { data: DayPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" fontSize={12} />
        <YAxis fontSize={12} unit="m" />
        <Tooltip />
        <Line
          type="monotone"
          dataKey="totalMinutes"
          name="Total (min)"
          stroke="#4f46e5"
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** One bar per platform for a single metric. */
export function PlatformComparisonChart({
  values,
  unit,
}: {
  values: Record<Platform, number>;
  unit: string;
}) {
  const data = [{ name: "All", ...values }];
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="name" hide />
        <YAxis fontSize={12} unit={unit} />
        <Tooltip />
        <Legend />
        {PLATFORMS.map((platform) => (
          <Bar
            key={platform}
            dataKey={platform}
            name={PLATFORM_LABELS[platform]}
            fill={PLATFORM_COLORS[platform]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
