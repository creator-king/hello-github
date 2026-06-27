"use client";
import { trpc } from "@/lib/trpc";
import { formatCurrency, formatPercent, cn } from "@/lib/utils";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";

const TYPE_COLORS: Record<string, string> = {
  stock: "#0284c7",
  etf: "#7c3aed",
  mutual_fund: "#059669",
  bond: "#d97706",
  rsu: "#db2777",
  rsa: "#dc2626",
  cash: "#6b7280",
};

export default function InvestmentsPage() {
  const { data: summary } = trpc.holdings.portfolioSummary.useQuery();
  const { data: holdings } = trpc.holdings.list.useQuery({});

  const pieData = summary
    ? Object.entries(summary.byType).map(([type, info]) => ({
        name: type.replace("_", " "),
        value: (info as { value: number }).value,
      }))
    : [];

  const gainLossNum = parseFloat(summary?.totalGainLoss ?? "0");

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Investments</h2>
        <p className="text-sm text-gray-500">Portfolio performance and allocation</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Value", value: formatCurrency(summary?.totalCurrentValue ?? "0") },
          { label: "Cost Basis", value: formatCurrency(summary?.totalCostBasis ?? "0") },
          {
            label: "Total Return",
            value: formatCurrency(summary?.totalGainLoss ?? "0"),
            color: gainLossNum >= 0 ? "text-success" : "text-danger",
          },
          {
            label: "Return %",
            value: formatPercent(summary?.totalGainLossPercent ?? "0"),
            color: gainLossNum >= 0 ? "text-success" : "text-danger",
          },
        ].map(({ label, value, color = "text-gray-900" }) => (
          <div key={label} className="bg-white rounded-xl border p-5">
            <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
            <p className={cn("text-2xl font-bold mt-1", color)}>{value}</p>
          </div>
        ))}
      </div>

      {/* Allocation chart + holdings table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Allocation pie */}
        <div className="bg-white rounded-xl border p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Allocation by Type</h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  dataKey="value"
                  nameKey="name"
                >
                  {pieData.map((entry, i) => (
                    <Cell
                      key={`cell-${i}`}
                      fill={TYPE_COLORS[entry.name.replace(" ", "_")] ?? "#6b7280"}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatCurrency(String(v))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-gray-400 text-center py-8">No holdings yet</p>
          )}
        </div>

        {/* Holdings table */}
        <div className="bg-white rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left px-4 py-3 font-medium text-gray-500">Symbol</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">Qty</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">Value</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">Return</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {holdings?.map((h) => {
                const currentValue = h.currentValue ? parseFloat(h.currentValue) : 0;
                const gainLoss = currentValue - parseFloat(h.costBasis);
                const gainPct = parseFloat(h.costBasis) > 0
                  ? ((gainLoss / parseFloat(h.costBasis)) * 100).toFixed(2)
                  : "0.00";
                return (
                  <tr key={h.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{h.symbol}</div>
                      <div className="text-xs text-gray-400">{h.name}</div>
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500">{h.quantity}</td>
                    <td className="px-4 py-3 text-right font-medium">
                      {h.currentValue ? formatCurrency(h.currentValue) : "—"}
                    </td>
                    <td className={cn(
                      "px-4 py-3 text-right text-xs font-medium",
                      gainLoss >= 0 ? "text-success" : "text-danger",
                    )}>
                      {formatPercent(gainPct)}
                    </td>
                  </tr>
                );
              })}
              {!holdings?.length && (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-400 text-sm">
                    No holdings yet — add accounts to get started
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
