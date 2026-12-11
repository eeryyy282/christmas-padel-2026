export type ActionFailure = {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string>;
  requiresConfirmation?: boolean;
  affectedMatchCodes?: string[];
  lockedMatchCodes?: string[];
};

export type ActionResult<T = void> = { ok: true; data: T } | ActionFailure;
