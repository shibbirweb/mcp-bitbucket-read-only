/** Size and time bounds, so one call cannot flood the conversation or hang. */
export interface Limits {
  /** Largest diff returned, in bytes, before it is cut and marked. */
  readonly maxDiffBytes: number;
  /** Largest file content returned, in bytes. */
  readonly maxFileBytes: number;
  /** Largest pipeline log returned, in bytes (the tail is kept). */
  readonly maxLogBytes: number;
  /** Most pages fetched for one list, whatever the requested limit. */
  readonly maxPages: number;
  /** Per-request timeout in milliseconds. */
  readonly timeoutMs: number;
}

export const DEFAULT_LIMITS: Limits = {
  maxDiffBytes: 100_000,
  maxFileBytes: 200_000,
  maxLogBytes: 100_000,
  maxPages: 10,
  timeoutMs: 30_000,
};
