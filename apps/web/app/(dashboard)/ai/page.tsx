"use client";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { formatDate, cn } from "@/lib/utils";
import { Sparkles, RefreshCw, X } from "lucide-react";
import type { AiRecommendationAction } from "@cfo/db";

export default function AIAdvisorPage() {
  const [generating, setGenerating] = useState<string | null>(null);
  const utils = trpc.useUtils();

  const { data: recs, isLoading } = trpc.ai.listRecommendations.useQuery();

  const generate = trpc.ai.generate.useMutation({
    onSuccess: () => {
      void utils.ai.listRecommendations.invalidate();
      setGenerating(null);
    },
    onSettled: () => setGenerating(null),
  });

  const dismiss = trpc.ai.dismiss.useMutation({
    onSuccess: () => void utils.ai.listRecommendations.invalidate(),
  });

  const TYPES = [
    { key: "rebalance", label: "Portfolio Rebalance" },
    { key: "tax_loss_harvest", label: "Tax-Loss Harvest" },
    { key: "savings_optimization", label: "Savings Optimization" },
    { key: "general", label: "General Review" },
  ] as const;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">AI Financial Advisor</h2>
        <p className="text-sm text-gray-500">
          Powered by Claude — recommendations based on your actual portfolio data
        </p>
      </div>

      {/* Generate buttons */}
      <div className="bg-white rounded-xl border p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Generate New Analysis</h3>
        <div className="flex flex-wrap gap-2">
          {TYPES.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => {
                setGenerating(key);
                generate.mutate({ type: key });
              }}
              disabled={!!generating}
              className={cn(
                "flex items-center gap-2 px-3 py-2 text-sm rounded-lg border transition-colors",
                generating === key
                  ? "bg-brand-50 border-brand-300 text-brand-700"
                  : "hover:bg-gray-50 text-gray-700",
              )}
            >
              {generating === key ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-3">
          Only anonymized portfolio data is sent to Claude — no account numbers or SSNs.
        </p>
      </div>

      {/* Recommendations list */}
      <div className="space-y-3">
        {isLoading && (
          <div className="text-center py-8 text-gray-400">Loading...</div>
        )}
        {!isLoading && recs?.length === 0 && (
          <div className="text-center py-8 text-gray-400 bg-white rounded-xl border">
            No active recommendations — generate one above
          </div>
        )}
        {recs?.map((rec) => {
          const actions = (rec.actions as AiRecommendationAction[] | null) ?? [];
          return (
            <div key={rec.id} className="bg-white rounded-xl border p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-medium text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full capitalize">
                      {rec.type.replace("_", " ")}
                    </span>
                    <span className="text-xs text-gray-400">
                      {formatDate(rec.generatedAt)}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed">{rec.recommendation}</p>

                  {actions.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                        Suggested Actions
                      </p>
                      {actions.map((action, i) => (
                        <div key={i} className="flex gap-2 text-sm">
                          <span className={cn(
                            "text-xs px-2 py-0.5 rounded font-medium flex-shrink-0",
                            action.type === "buy" ? "bg-green-100 text-green-700" :
                            action.type === "sell" ? "bg-red-100 text-red-700" :
                            "bg-gray-100 text-gray-600",
                          )}>
                            {action.type}
                          </span>
                          <span className="text-gray-600">{action.reasoning}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => dismiss.mutate({ id: rec.id })}
                  className="text-gray-300 hover:text-gray-500 flex-shrink-0"
                  title="Dismiss"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
