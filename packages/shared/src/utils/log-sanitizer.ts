const SENSITIVE_KEY_PATTERNS = [
  /password/i,
  /token/i,
  /secret/i,
  /key/i,
  /auth/i,
  /credential/i,
  /ssn/i,
  /routing/i,
];

const ACCOUNT_NUMBER_PATTERN = /\b\d{8,17}\b/g;

/**
 * Recursively sanitizes an object before logging.
 * Masks values for sensitive keys, and replaces account-number-like strings.
 */
export function sanitizeForLog(obj: unknown, depth = 0): unknown {
  if (depth > 5) return "[deep]";
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "string") {
    return obj.replace(ACCOUNT_NUMBER_PATTERN, (match) =>
      `****${match.slice(-4)}`,
    );
  }
  if (typeof obj !== "object") return obj;
  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeForLog(item, depth + 1));
  }

  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const isSensitive = SENSITIVE_KEY_PATTERNS.some((p) => p.test(k));
    result[k] = isSensitive ? "[REDACTED]" : sanitizeForLog(v, depth + 1);
  }
  return result;
}
