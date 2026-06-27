"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { trpc } from "@/lib/trpc";

export default function Setup2FAPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const setup = trpc.auth.setupTotp.useQuery(undefined, { enabled: true });

  const enroll = trpc.auth.verifyAndEnrollTotp.useMutation({
    onSuccess: (data) => {
      setBackupCodes(data.backupCodes);
    },
  });

  async function handleCopyBackupCodes() {
    await navigator.clipboard.writeText(backupCodes.join("\n"));
    setCopied(true);
  }

  if (backupCodes.length > 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border p-8">
          <h1 className="text-xl font-bold text-gray-900 mb-2">Save Your Backup Codes</h1>
          <p className="text-sm text-gray-500 mb-4">
            These codes are shown once. Store them securely — they can recover your account if you
            lose your authenticator.
          </p>
          <div className="bg-gray-900 text-green-400 font-mono text-sm rounded-lg p-4 space-y-1">
            {backupCodes.map((c) => (
              <div key={c}>{c}</div>
            ))}
          </div>
          <div className="mt-4 flex gap-3">
            <button
              onClick={handleCopyBackupCodes}
              className="flex-1 py-2 border rounded-lg text-sm font-medium hover:bg-gray-50"
            >
              {copied ? "Copied!" : "Copy All"}
            </button>
            <button
              onClick={() => router.push("/")}
              className="flex-1 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-500"
            >
              I've saved these
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border p-8">
        <h1 className="text-xl font-bold text-gray-900 mb-2">Set Up Two-Factor Authentication</h1>
        <p className="text-sm text-gray-500 mb-6">
          Required to access your financial dashboard. Scan the QR code with your authenticator app.
        </p>

        {setup.data && (
          <div className="mb-6 text-center">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(setup.data.uri)}`}
              alt="TOTP QR Code"
              className="mx-auto rounded-lg"
            />
            <p className="text-xs text-gray-400 mt-2">
              Or enter manually: <code className="bg-gray-100 px-1 rounded">{setup.data.secretBase32}</code>
            </p>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (setup.data) {
              enroll.mutate({ secretBase32: setup.data.secretBase32, code });
            }
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="code" className="block text-sm font-medium text-gray-700 mb-1">
              Verification Code
            </label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="000000"
              className="w-full px-3 py-2 border rounded-lg text-sm text-center tracking-widest text-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          {enroll.error && (
            <p className="text-sm text-red-600">{enroll.error.message}</p>
          )}
          <button
            type="submit"
            disabled={enroll.isPending || !setup.data}
            className="w-full py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-500 disabled:opacity-50"
          >
            {enroll.isPending ? "Verifying..." : "Enable 2FA"}
          </button>
        </form>
      </div>
    </div>
  );
}
