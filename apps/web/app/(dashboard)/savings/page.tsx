"use client";
import { trpc } from "@/lib/trpc";
import { formatCurrency, formatDate, cn } from "@/lib/utils";

export default function SavingsPage() {
  const { data: goals } = trpc.savings.list.useQuery();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Savings Goals</h2>
        <p className="text-sm text-gray-500">Track progress toward your financial goals</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {goals?.map((goal) => {
          const pct = parseFloat(goal.targetAmount) > 0
            ? Math.min(
                (parseFloat(goal.currentAmount) / parseFloat(goal.targetAmount)) * 100,
                100,
              )
            : 0;
          const daysLeft = goal.targetDate
            ? Math.ceil(
                (new Date(goal.targetDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
              )
            : null;

          return (
            <div key={goal.id} className="bg-white rounded-xl border p-5">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900">{goal.name}</h3>
                  <p className="text-xs text-gray-400 capitalize">
                    {goal.category.replace("_", " ")} · {goal.priority} priority
                  </p>
                </div>
                <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full text-gray-600">
                  {pct.toFixed(0)}%
                </span>
              </div>

              <div className="mb-3">
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium">{formatCurrency(goal.currentAmount)}</span>
                  <span className="text-gray-400">{formatCurrency(goal.targetAmount)}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className={cn(
                      "h-2 rounded-full",
                      pct >= 100 ? "bg-success" : "bg-brand-500",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {daysLeft !== null && (
                <p className="text-xs text-gray-400">
                  {daysLeft > 0
                    ? `${daysLeft} days until ${formatDate(goal.targetDate!)}`
                    : `Target date was ${formatDate(goal.targetDate!)}`}
                </p>
              )}
            </div>
          );
        })}

        {!goals?.length && (
          <div className="col-span-2 text-center py-12 text-gray-400 bg-white rounded-xl border">
            No savings goals yet
          </div>
        )}
      </div>
    </div>
  );
}
