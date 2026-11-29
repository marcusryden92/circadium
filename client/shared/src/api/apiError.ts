/** `code` of an ApiError raised when no response arrived at all. */
export const NETWORK_ERROR = "network_error";

/** The RFC 7807 body the Java API sends with every error. */
type ProblemDetail = {
  title?: string;
  detail?: string;
  code?: string;
  errors?: Record<string, string>;
};

export class ApiError extends Error {
  /** 0 when the request never got a response (offline, DNS, CORS refusal). */
  readonly status: number;
  /** The API's stable machine-readable reason, e.g. `expired_token`. */
  readonly code: string | undefined;
  /** Bean Validation failures by field name. */
  readonly fieldErrors: Record<string, string>;
  readonly retryAfterSeconds: number | undefined;
  /**
   * The whole parsed body, for endpoints that put more than the standard
   * members on it (a stale sync carries the account's current data). Empty
   * when the body was not a JSON object.
   */
  readonly problem: Readonly<Record<string, unknown>>;

  constructor(init: {
    status: number;
    message: string;
    code?: string;
    fieldErrors?: Record<string, string>;
    retryAfterSeconds?: number;
    problem?: Record<string, unknown>;
    cause?: unknown;
  }) {
    super(init.message, { cause: init.cause });
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.fieldErrors = init.fieldErrors ?? {};
    this.retryAfterSeconds = init.retryAfterSeconds;
    this.problem = init.problem ?? {};
  }
}

/** The ApiError for a non-2xx answer. Reads the body. */
export async function toApiError(response: Response): Promise<ApiError> {
  let problem: ProblemDetail & Record<string, unknown> = {};
  try {
    const body: unknown = await response.json();
    if (body !== null && typeof body === "object" && !Array.isArray(body)) {
      problem = body as ProblemDetail & Record<string, unknown>;
    }
  } catch {
    // Not JSON, e.g. an error page from the host's proxy.
  }
  return new ApiError({
    status: response.status,
    message:
      problem.detail ??
      problem.title ??
      `Request failed with status ${response.status}.`,
    code: typeof problem.code === "string" ? problem.code : undefined,
    fieldErrors: problem.errors ?? {},
    retryAfterSeconds: parseRetryAfter(response.headers.get("Retry-After")),
    problem,
  });
}

/** The API sends delta-seconds; the HTTP-date form is never used. */
function parseRetryAfter(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value.trim())) return undefined;
  return Number(value.trim());
}
