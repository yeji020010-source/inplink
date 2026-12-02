import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async () => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { captureFailure } = await import("./modules/operations/telemetry");
    await captureFailure("next-render");
  }
};
