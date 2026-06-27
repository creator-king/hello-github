"use client";
import { useState } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import { Upload } from "lucide-react";

export default function TransactionsPage() {
  const [search, setSearch] = useState("");
  const [accountId, setAccountId] = useState<string | undefined>();

  const { data: transactions, isLoading } = trpc.transactions.list.useQuery({
    search: search || undefined,
    accountId,
    limit: 200,
  });

  const { data: accounts } = trpc.accounts.list.useQuery();

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Transactions</h2>
          <p className="text-sm text-gray-500">{transactions?.length ?? 0} transactions</p>
        </div>
        <Link
          href="/transactions/upload"
          className="flex items-center gap-2 px-3 py-2 text-sm bg-brand-600 text-white rounded-lg hover:bg-brand-500"
        >
          <Upload className="h-4 w-4" />
          Upload
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <input
          type="text"
          placeholder="Search transactions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <select
          value={accountId ?? ""}
          onChange={(e) => setAccountId(e.target.value || undefined)}
          className="px-3 py-2 text-sm border rounded-lg focus:outline-none"
        >
          <option value="">All accounts</option>
          {accounts?.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </div>

      {/* Transaction table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="text-left px-4 py-3 font-medium text-gray-500">Date</th>
              <th className="text-left px-4 py-3 font-medium text-gray-500">Description</th>
              <th className="text-left px-4 py-3 font-medium text-gray-500">Category</th>
              <th className="text-right px-4 py-3 font-medium text-gray-500">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && (
              <tr>
                <td colSpan={4} className="text-center py-8 text-gray-400">Loading...</td>
              </tr>
            )}
            {!isLoading && transactions?.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center py-8 text-gray-400">No transactions found</td>
              </tr>
            )}
            {transactions?.map((tx) => (
              <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                  {formatDate(tx.date)}
                </td>
                <td className="px-4 py-3 text-gray-900">
                  <div>{tx.merchantName ?? tx.description}</div>
                  {tx.merchantName && (
                    <div className="text-xs text-gray-400">{tx.description}</div>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-500">
                  {tx.categoryId ? (
                    <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full">
                      {tx.categoryId}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-300">Uncategorized</span>
                  )}
                </td>
                <td className={cn(
                  "px-4 py-3 text-right font-medium whitespace-nowrap",
                  parseFloat(tx.amount) >= 0 ? "text-success" : "text-gray-900",
                )}>
                  {formatCurrency(tx.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
