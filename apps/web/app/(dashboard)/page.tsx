"use client";
import { trpc } from "@/lib/trpc";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function StatCard({
  label,
  value,
  sub,
  color = "text-gray-900",
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="bg-white rounded-xl border p-5">
      <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

export default function OverviewPage() {
  const { data: latestNW } = trpc.netWorth.latest.useQuery();
  const { data: nwHistory } = trpc.netWorth.history.useQuery({ days: 365 });
  const { data: accounts } = trpc.accounts.list.useQuery();
  const { data: recs } = trpc.ai.listRecommendations.useQuery();

  const chartData = (nwHistory ?? [])
    .slice(0, 90)
    .reverse()
    .map((s) => ({
      date: formatDate(s.snapshotDate),
      netWorth: parseFloat(s.netWorth),
    }));

  const activeRecs = (recs ?? []).filter((r) => !r.dismissedAt).slice(0, 3);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Overview</h2>
        <p className="text-sm text-gray-500">Your financial position at a glance</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Net Worth"
          value={latestNW ? formatCurrency(latestNW.netWorth) : "—"}
          color="text-brand-600"
        />
        <StatCard
          label="Total Assets"
          value={latestNW ? formatCurrency(latestNW.totalAssets) : "—"}
          color="text-success"
        />
        <StatCard
          label="Total Liabilities"
          value={latestNW ? formatCurrency(latestNW.totalLiabilities) : "—"}
          color="text-danger"
        />
        <StatCard
          label="Accounts"
          value={String(accounts?.length ?? "—")}
          sub={accounts?.map((a) => a.institution).join(", ")}
        />
      </div>

      {/* Net worth chart */}
      {chartData.length > 0 && (
        <div className="bg-white rounded-xl border p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Net Worth — Last 90 Days</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip formatter={(v: number) => formatCurrency(String(v))} />
              <Line
                type="monotone"
                dataKey="netWorth"
                stroke="#0284c7"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* AI recommendations preview */}
      {activeRecs.length > 0 && (
        <div className="bg-white rounded-xl border p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">AI Advisor Insights</h3>
          <div className="space-y-3">
            {activeRecs.map((rec) => (
              <div key={rec.id} className="flex gap-3 p-3 bg-brand-50 rounded-lg">
                <div className="flex-1">
                  <p className="text-xs font-medium text-brand-600 uppercase">{rec.type}</p>
                  <p className="text-sm text-gray-700 mt-1 line-clamp-2">{rec.recommendation}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Account cards */}
      {accounts && accounts.length > 0 && (
        <div className="bg-white rounded-xl border p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Accounts</h3>
          <div className="space-y-2">
            {accounts.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div>
                  <p className="text-sm font-medium text-gray-900">{a.name}</p>
                  <p className="text-xs text-gray-400 capitalize">
                    {a.institution} · {a.accountType.replace(/_/g, " ")}
                  </p>
                </div>
                <span className="text-xs text-gray-400">
                  {a.lastSyncedAt ? `Synced ${formatDate(a.lastSyncedAt)}` : "Manual"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
