import {
  addDays,
  dailySeries,
  monthBounds,
  summarize,
} from "../../shared/aggregate";
import { localDateKey } from "../../tracking/time";
import { useRange } from "../../ui/useRange";
import { DailyUsageChart, TrendChart } from "../components/charts";
import { PlatformBreakdown, StatRow } from "../components/widgets";

export function OverviewPage() {
  const now = new Date();
  const today = localDateKey(now.getTime());
  const monthFrom = monthBounds(now.getFullYear(), now.getMonth()).from;
  const weekFrom = addDays(today, -6);
  const trendFrom = addDays(today, -29);
  const { records, error } = useRange(
    monthFrom < trendFrom ? monthFrom : trendFrom,
    today,
  );

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!records) return <p className="text-sm text-gray-600">Loading…</p>;

  const todaySummary = summarize(records.filter((r) => r.date === today));
  const weekSummary = summarize(records.filter((r) => r.date >= weekFrom));
  const monthSummary = summarize(records.filter((r) => r.date >= monthFrom));

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-semibold">Overview</h2>

      <section>
        <h3 className="mb-3 font-medium">Today</h3>
        <StatRow summary={todaySummary} />
        <PlatformBreakdown summary={todaySummary} />
      </section>

      <section>
        <h3 className="mb-3 font-medium">Last 7 days</h3>
        <StatRow summary={weekSummary} />
        <div className="mt-4">
          <DailyUsageChart data={dailySeries(records, weekFrom, today)} />
        </div>
      </section>

      <section>
        <h3 className="mb-3 font-medium">This month</h3>
        <StatRow summary={monthSummary} />
        <PlatformBreakdown summary={monthSummary} />
      </section>

      <section>
        <h3 className="mb-3 font-medium">30-day trend</h3>
        <TrendChart data={dailySeries(records, trendFrom, today)} />
      </section>
    </div>
  );
}
