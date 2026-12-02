"use client";
import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Card } from "./ui";

export function AuthForm({ invitation }: { invitation?: string }) {
  const t = useTranslations("auth"),
    locale = useLocale();
  const [stage, setStage] = useState<"email" | "verify">("email");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError(false);
    try {
      const action = invitation
        ? "invite/accept"
        : stage === "email"
          ? "request-verification"
          : "verify";
      const input = invitation
        ? { token: invitation }
        : stage === "email"
          ? { email: data.get("email"), locale }
          : { token: String(data.get("code")).trim() };
      const response = await fetch("/api/auth/" + action, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (result.redirectTo) window.location.assign(result.redirectTo);
      else setStage("verify");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="auth-panel">
      <h1>{t(invitation ? "invite" : "login")}</h1>
      <form onSubmit={submit}>
        {invitation ? (
          <p>{t("acceptHelp")}</p>
        ) : stage === "email" ? (
          <label>
            {t("email")}
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
        ) : (
          <label>
            {t("code")}
            <input
              name="code"
              autoComplete="one-time-code"
              required
              maxLength={43}
            />
          </label>
        )}
        <p role="status" aria-live="polite">
          {busy
            ? t("busy")
            : !invitation && stage === "verify"
              ? t("sent")
              : ""}
        </p>
        {error && <p role="alert">{t("failed")}</p>}
        <Button className="primary" disabled={busy}>
          {t(invitation ? "accept" : stage === "email" ? "send" : "verify")}
        </Button>
        {!invitation && stage === "verify" && (
          <Button
            type="button"
            onClick={() => {
              setStage("email");
              setError(false);
            }}
          >
            {t("requestAgain")}
          </Button>
        )}
      </form>
    </Card>
  );
}
