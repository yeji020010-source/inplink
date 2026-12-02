"use client";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./ui";

export type FormField = {
  name: string;
  label: string;
  kind?:
    | "text"
    | "email"
    | "url"
    | "number"
    | "select"
    | "multi"
    | "textarea"
    | "checkbox"
    | "date"
    | "datetime-local";
  options?: { value: string; label: string }[];
  value?: string | number;
  required?: boolean;
  min?: number;
  max?: number;
  list?: boolean;
};
export function ActionForm({
  url,
  method = "POST",
  fields = [],
  label,
  children,
  ja = false,
  redirectTo,
  constants = {},
}: {
  url: string;
  method?: string;
  fields?: FormField[];
  label: string;
  children?: ReactNode;
  ja?: boolean;
  redirectTo?: string;
  constants?: Record<string, string | boolean>;
}) {
  const router = useRouter(),
    key = useRef("");
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [failed, setFailed] = useState(false);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { ...constants };
    key.current ||= crypto.randomUUID();
    for (const f of fields) {
      const v = data.get(f.name);
      body[f.name] =
        f.kind === "multi"
          ? data.getAll(f.name)
          : f.kind === "checkbox"
            ? data.has(f.name)
            : f.kind === "number"
              ? Number(v)
              : f.list
                ? String(v ?? "")
                    .split(/[,\s]+/)
                    .filter(Boolean)
                : v;
    }
    if (method === "POST" || method === "PATCH")
      body.idempotencyKey = key.current;
    setBusy(true);
    setNotice("");
    setFailed(false);
    try {
      const response = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        setFailed(true);
        const message = await response.json().catch(() => ({}));
        const errors: Record<string, string> = {
          ADDRESS_REQUIRED: "配送先情報の登録が必要です。",
          ALREADY_APPLIED: "すでにこのキャンペーンに応募済みです。",
        };
        setNotice(
          errors[message.code] ??
            (ja
              ? "入力内容または案件の状態を確認して、もう一度お試しください。"
              : "입력값과 현재 상태를 확인한 후 다시 시도해 주세요."),
        );
        return;
      }
      key.current = "";
      setNotice(ja ? "保存しました。" : "저장했습니다.");
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    } catch {
      setFailed(true);
      setNotice(
        ja
          ? "通信できません。もう一度お試しください。"
          : "연결을 확인하고 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="card record-form" onSubmit={send}>
      {children}
      {fields.map((f) => (
        <label
          key={f.name}
          className={f.kind === "checkbox" ? "check" : undefined}
        >
          {f.label}
          {f.kind === "select" || f.kind === "multi" ? (
            <select
              name={f.name}
              required={f.required}
              multiple={f.kind === "multi"}
              defaultValue={f.kind === "multi" ? [] : f.value}
            >
              {f.options?.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : f.kind === "textarea" ? (
            <textarea
              name={f.name}
              defaultValue={f.value}
              required={f.required}
            />
          ) : (
            <input
              name={f.name}
              type={f.kind ?? "text"}
              min={f.min}
              max={f.max}
              defaultValue={f.value}
              required={f.required}
            />
          )}
        </label>
      ))}
      {notice && <p role={failed ? "alert" : "status"}>{notice}</p>}
      <Button className="primary" disabled={busy}>
        {busy ? (ja ? "保存中…" : "저장 중…") : label}
      </Button>
    </form>
  );
}
