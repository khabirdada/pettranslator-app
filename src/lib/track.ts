type MetricsWindow = Window & { dataLayer?: unknown[] };
// Queue even before the Google tag has loaded. Never include user content.
export function track(event: string, fields: Record<string, string | number> = {}) {
  const w = window as MetricsWindow;
  function enqueue(...args: unknown[]) {
    void args;
    // eslint-disable-next-line prefer-rest-params
    (w.dataLayer ??= []).push(arguments);
  }
  enqueue("event", event, fields);
}
