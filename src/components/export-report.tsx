"use client";
import { useState } from "react";
import { Button } from "./ui";
export function ExportReport({ id }: { id: string }) {
  const [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false);
  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(
        `/api/brand/campaigns/${id}/report/export?format=csv`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error();
      const url = URL.createObjectURL(await response.blob()),
        a = document.createElement("a");
      a.href = url;
      a.download = `pickly-campaign-report-${id}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="export-actions">
      <Button onClick={download} disabled={busy}>
        {busy ? "내보내는 중…" : "CSV 다운로드"}
      </Button>
      <Button onClick={() => window.print()}>인쇄용 리포트</Button>
      {failed && (
        <p role="alert">
          리포트 파일을 생성하지 못했습니다. 다시 시도해 주세요.
        </p>
      )}
    </div>
  );
}
