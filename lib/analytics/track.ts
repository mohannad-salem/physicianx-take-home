import { ALLOWED_KEYS, type AnalyticsEvent, type EventMap, type EventName } from "./events";

// The single track() function (D-014): the only place events are sent from. It prints to the
// console; swapping in PostHog later means changing only `defaultSink`.

export type Sink = (event: AnalyticsEvent) => void;

const defaultSink: Sink = (event) => {
  console.log("[analytics]", JSON.stringify(event));
};

let sink: Sink = defaultSink;

/** For tests, and for the one-file swap to a real service. Pass nothing to restore the console. */
export function setSink(next?: Sink): void {
  sink = next ?? defaultSink;
}

/** Keeps only the keys the event is allowed to carry, so nothing personal can slip in. */
export function sanitise<N extends EventName>(name: N, data: EventMap[N]): EventMap[N] {
  const allowed = new Set<string>(ALLOWED_KEYS[name] as readonly string[]);
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data as unknown as Record<string, unknown>)) {
    if (allowed.has(k) && v !== undefined) clean[k] = v;
  }
  return clean as unknown as EventMap[N];
}

export function track<N extends EventName>(name: N, data: EventMap[N]): void {
  const event: AnalyticsEvent<N> = { name, data: sanitise(name, data), at: new Date().toISOString() };
  try {
    sink(event as AnalyticsEvent);
  } catch {
    // Analytics must never break the app.
  }
}
