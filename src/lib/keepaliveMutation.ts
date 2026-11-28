import * as React from "react";
import { useAuth } from "@clerk/react";
import { ConvexHttpClient } from "convex/browser";
import type { FunctionArgs, FunctionReference } from "convex/server";

const keepaliveFetch: typeof fetch = (input, init) => fetch(input, { ...init, keepalive: true });

/**
 * A mutation that still reaches the server while the tab closes or reloads.
 * The app's WebSocket goes down with the page, so `send` posts over HTTP with
 * `fetch(..., { keepalive: true })`. There is no time to
 * wait for a Clerk token once the page is going away: call `prepare()` on the
 * user input that may need sending, and `send` uses the token it fetched.
 * Fire and forget: errors (a row a teammate deleted, an expired token) are dropped.
 */
export function useKeepaliveMutation<M extends FunctionReference<"mutation">>(mutation: M) {
  const { getToken } = useAuth();
  const token = React.useRef<string | null>(null);

  const prepare = React.useCallback(() => {
    getToken({ template: "convex" }).then(
      (t) => (token.current = t),
      () => {},
    );
  }, [getToken]);

  const send = React.useCallback(
    (args: FunctionArgs<M>) => {
      if (!token.current) return;
      const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL as string, {
        auth: token.current,
        fetch: keepaliveFetch,
        logger: false,
      });
      client.mutation(mutation, args, { skipQueue: true }).catch(() => {});
    },
    [mutation],
  );

  return { prepare, send };
}
