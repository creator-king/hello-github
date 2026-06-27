"use client";
import { trpc } from "@/lib/trpc";
import { formatDate } from "@/lib/utils";
import { Trash2 } from "lucide-react";

export default function SettingsPage() {
  const utils = trpc.useUtils();
  const { data: sessions } = trpc.auth.getSessions.useQuery();

  const revokeSession = trpc.auth.revokeSession.useMutation({
    onSuccess: () => void utils.auth.getSessions.invalidate(),
  });

  const revokeAll = trpc.auth.revokeAllSessions.useMutation({
    onSuccess: () => void utils.auth.getSessions.invalidate(),
  });

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Settings</h2>
        <p className="text-sm text-gray-500">Security and account configuration</p>
      </div>

      {/* Active sessions */}
      <div className="bg-white rounded-xl border p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-700">Active Sessions</h3>
          <button
            onClick={() => revokeAll.mutate()}
            className="text-xs text-red-500 hover:text-red-700"
          >
            Sign out all devices
          </button>
        </div>

        <div className="space-y-3">
          {sessions?.map((s) => (
            <div key={s.id} className="flex items-center justify-between py-2 border-b last:border-0">
              <div>
                <p className="text-sm text-gray-900">
                  {s.deviceInfo ?? "Unknown device"}
                </p>
                <p className="text-xs text-gray-400">
                  {s.ipAddress} · Last active {formatDate(s.lastActiveAt)}
                </p>
              </div>
              <button
                onClick={() => revokeSession.mutate({ sessionId: s.id })}
                className="text-gray-300 hover:text-red-500 transition-colors"
                title="Revoke session"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Security info */}
      <div className="bg-white rounded-xl border p-5 space-y-3">
        <h3 className="text-sm font-semibold text-gray-700">Security</h3>
        <div className="grid grid-cols-1 gap-2 text-sm">
          {[
            "TOTP 2FA enabled — required for all logins",
            "Sessions expire after 15 minutes idle or 8 hours absolute",
            "Plaid and Schwab tokens encrypted with AES-256-GCM",
            "All financial data stored on your private server",
            "Audit log records all security-sensitive actions",
          ].map((item) => (
            <div key={item} className="flex items-start gap-2 text-gray-600">
              <span className="text-success mt-0.5">✓</span>
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
