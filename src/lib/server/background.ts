// Work that nobody should have to wait for: a deadline on the waiting, and a way to
// keep the server instance awake until the work is done.
import { after } from "next/server";

/** What `work` gives if it settles within `ms`, otherwise `late`. The work itself is not stopped. */
export function within<T, L>(work: Promise<T>, ms: number, late: L): Promise<T | L> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<L>((done) => (timer = setTimeout(done, ms, late)));
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

/**
 * Vercel may freeze an instance once it has answered. `after` makes it wait for work
 * still running. Outside a request (tests, scripts/check-blob.mts) `after` throws, and
 * there is nothing to do: the process is not frozen. `work` must not reject.
 */
export function keepAlive(work: Promise<unknown>): void {
  try {
    after(() => work);
  } catch {
    // Not in a request.
  }
}
