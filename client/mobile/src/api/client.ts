import { ApiError } from "@circadium/shared/api/apiError";
import type { Send, SendOptions } from "@/api/transport";
import { SessionChangedError, type Session } from "@/session/session";

/** A call that needs the signed-in user. */
export type ApiRequest = <T>(
  path: string,
  options?: Omit<SendOptions, "bearer">,
) => Promise<T>;

/**
 * The bearer twin of web's apiRequest: refreshes a token that is about to
 * lapse, and once more if the API still answers 401 (a restarted API with a
 * new signing key rejects a token that has not expired). An answer that
 * arrives after the account changed is dropped as SessionChangedError.
 */
export function createApiRequest(deps: {
  send: Send;
  session: Session;
}): ApiRequest {
  const { send, session } = deps;

  return async function apiRequest<T>(
    path: string,
    options: Omit<SendOptions, "bearer"> = {},
  ): Promise<T> {
    const generation = session.generation();
    const assertCurrent = () => {
      if (session.generation() !== generation) throw new SessionChangedError();
    };
    const attempt = async (bearer: string): Promise<T> => {
      assertCurrent();
      try {
        return await send<T>(path, { ...options, bearer });
      } finally {
        assertCurrent();
      }
    };

    const token = await session.accessToken();
    try {
      return await attempt(token);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      return attempt(await session.replaceRejectedToken(token));
    }
  };
}
