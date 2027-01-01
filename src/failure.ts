// Only these categories and numeric status codes can enter a published file.
// Never publish upstream bodies, URLs, exceptions or request identifiers.
export const descriptions = {
  limit: "Rate limited",
  denied: "Access denied",
  timeout: "Request timed out",
  http: "Service error",
  network: "Network error",
  invalid: "Invalid response",
  future: "Check your device clock. The file is dated in the future",
  older: "The server returned an older file",
  incomplete: "Incomplete response",
};
export type Failure = {
  kind: keyof typeof descriptions;
  status?: number;
  retryAt?: number;
};
export class RequestError extends Error {
  detail: Failure;
  constructor(detail: Failure) {
    super(descriptions[detail.kind]);
    this.detail = detail;
  }
}
export function responseError(
  status: number,
  retry: string | null = null,
  now = Date.now(),
) {
  const kind =
    status === 429
      ? "limit"
      : [401, 403, 498, 499].includes(status)
        ? "denied"
        : "http";
  const detail: Failure = { kind, status };
  if (kind === "limit" || (status === 503 && retry)) {
    const until =
      retry && /^\d+$/.test(retry)
        ? now + Number(retry) * 1000
        : Date.parse(retry ?? "");
    const minimum = now + (kind === "limit" ? 3600000 : 900000);
    detail.retryAt =
      Number.isSafeInteger(until) && until <= 8640000000000000
        ? Math.max(until, minimum)
        : minimum;
  }
  return new RequestError(detail);
}
export function failure(error: unknown): Failure {
  if (error instanceof RequestError) return error.detail;
  if (
    error instanceof Error &&
    ["TimeoutError", "AbortError"].includes(error.name)
  )
    return { kind: "timeout" };
  return { kind: "network" };
}
export function describe(issue: Failure) {
  return (
    descriptions[issue.kind] + (issue.status ? " (" + issue.status + ")" : "")
  );
}
export async function request(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    ...options,
  });
  if (!response.ok)
    throw responseError(response.status, response.headers.get("Retry-After"));
  return response;
}
export async function decode<T>(read: () => Promise<T>) {
  try {
    return await read();
  } catch (error) {
    if (error instanceof RequestError || failure(error).kind === "timeout")
      throw error;
    throw new RequestError({ kind: "invalid" });
  }
}
