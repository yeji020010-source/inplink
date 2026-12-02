import "server-only";
import * as Sentry from "@sentry/node";

type Failure = "request" | "authentication" | "daily-rollup" | "recommendation" | "next-render";
let initialized = false;

export async function captureFailure(failure: Failure) {
  if (!process.env.SENTRY_DSN) return;
  try {
    if (!initialized) {
      Sentry.init({
        dsn: process.env.SENTRY_DSN,
        defaultIntegrations: false,
        beforeSend(event) {
          if (!/^PICKLY (request|authentication|daily-rollup|recommendation|next-render)$/.test(event.message ?? "")) return null;
          return { type: event.type, event_id: event.event_id, level: "error", message: event.message };
        },
      });
      initialized = true;
    }
    Sentry.captureMessage("PICKLY " + failure, "error");
    await Sentry.flush(700);
  } catch {
    console.error("PICKLY telemetry unavailable");
  }
}
