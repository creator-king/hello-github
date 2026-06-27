"use client";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { formatCurrency, cn } from "@/lib/utils";

function BudgetBar({ budget, actual }: { budget: string; actual: string }) {
  const budgetNum = parseFloat(budget);
  const actualNum = parseFloat(actual);
  const pct = budgetNum > 0 ? Math.min((actualNum / budgetNum) * 100, 100) : 0;
  const over = actualNum > budgetNum;

  return (
    <div className="w-full bg-gray-100 rounded-full h-2">
      <div
        className={cn("h-2 rounded-full transition-all", over ? "bg-danger" : "bg-brand-500")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export default function BudgetPage() {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  const { data: summary } = trpc.budgets.summary.useQuery({ month });

  const totalBudget = summary?.reduce((s, b) => s + parseFloat(b.amount), 0) ?? 0;
  const totalActual = summary?.reduce((s, b) => s + parseFloat(b.actual), 0) ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Budget</h2>
          <p className="text-sm text-gray-500">Monthly spending vs. plan</p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="px-3 py-2 text-sm border rounded-lg focus:outline-none"
        />
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Budgeted", value: totalBudget, color: "text-gray-900" },
          { label: "Spent", value: totalActual, color: "text-gray-900" },
          {
            label: "Remaining",
            value: totalBudget - totalActual,
            color: totalBudget - totalActual >= 0 ? "text-success" : "text-danger",
          },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white rounded-xl border p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
            <p className={cn("text-xl font-bold mt-1", color)}>
              {formatCurrency(String(value))}
            </p>
          </div>
        ))}
      </div>

      {/* Category breakdown */}
      <div className="bg-white rounded-xl border divide-y">
        {summary?.length === 0 && (
          <p className="text-center py-8 text-gray-400 text-sm">
            No budgets set for this month.
          </p>
        )}
        {summary?.map((b) => (
          <div key={b.id} className="px-5 py-4">
            <div className="flex justify-between mb-2">
              <span className="text-sm font-medium text-gray-900">
                {(b as unknown as { category?: { name?: string } }).category?.name ?? "Category"}
              </span>
              <span className="text-sm text-gray-500">
                {formatCurrency(b.actual)} / {formatCurrency(b.amount)}
              </span>
            </div>
            <BudgetBar budget={b.amount} actual={b.actual} />
            <p className={cn(
              "text-xs mt-1",
              parseFloat(b.remaining) >= 0 ? "text-gray-400" : "text-danger",
            )}>
              {parseFloat(b.remaining) >= 0
                ? `${formatCurrency(b.remaining)} remaining`
                : `${formatCurrency(b.remaining.replace("-", ""))} over budget`}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
