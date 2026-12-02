"use client";
import { useState, useRef, type FormEvent } from "react";
import { Button } from "./ui";
export function MetricsForm({
  id,
  posts,
}: {
  id: string;
  posts: { id: string; handle: string }[];
}) {
  const [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const key = useRef("");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    key.current ||= crypto.randomUUID();
    const items = posts
      .filter((p) => data.has("include" + p.id))
      .map((p) => ({
        contentSubmissionId: p.id,
        metricDate: data.get("date"),
        ...Object.fromEntries(
          ["viewCount", "reachCount", "saveCount", "commentCount"].map((k) => [
            k,
            Number(data.get(k + p.id)),
          ]),
        ),
      }));
    if (!items.length) {
      setNotice("입력할 게시물을 선택해 주세요.");
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/admin/campaigns/" + id + "/metrics", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idempotencyKey: key.current, items }),
      });
      if (!r.ok) throw new Error();
      setNotice("일일 성과를 저장했습니다.");
      key.current = "";
    } catch {
      setNotice("기준일과 성과 수치를 확인하고 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="card record-form">
      <label>
        성과 기준일
        <input
          type="date"
          name="date"
          required
          defaultValue={new Intl.DateTimeFormat("sv-SE", {
            timeZone: "Asia/Seoul",
          }).format(new Date())}
        />
      </label>
      {posts.map((p) => (
        <fieldset key={p.id}>
          <legend>{p.handle}</legend>
          <label className="check">
            <input type="checkbox" name={"include" + p.id} />
            저장 대상
          </label>
          {Object.entries({
            viewCount: "조회수",
            reachCount: "도달",
            saveCount: "저장",
            commentCount: "댓글",
          }).map(([key, label]) => (
            <label key={key}>
              {label}
              <input name={key + p.id} type="number" min="0" defaultValue="0" />
            </label>
          ))}
        </fieldset>
      ))}
      <p role="status">{notice}</p>
      <Button className="primary" disabled={busy}>
        선택한 게시물 성과 저장
      </Button>
    </form>
  );
}
