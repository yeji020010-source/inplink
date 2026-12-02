"use client";
import { useRouter } from "next/navigation";
import { useState, useRef, type FormEvent } from "react";
import { Button } from "./ui";
import type { BrandProfile } from "@/modules/campaign-workflow/brand";

export function BrandForm({
  mode,
  profile,
}: {
  mode: "profile" | "campaign";
  profile?: BrandProfile | null;
}) {
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [failed, setFailed] = useState(false);
  const key = useRef("");
  const router = useRouter();
  const campaign = mode === "campaign";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice("");
    setFailed(false);
    const data = new FormData(e.currentTarget),
      values = Object.fromEntries(data);
    key.current ||= crypto.randomUUID();
    if (campaign && !data.has("prDisclosureAgreed")) {
      setFailed(true);
      setNotice(
        "일본 스텔스 마케팅 규제 준수를 위해 #PR 표기 의무 동의가 필요합니다.",
      );
      return;
    }
    const payload = campaign
      ? {
          ...values,
          channels: [values.channels],
          targetCount: Number(values.targetCount),
          hashtags: String(values.hashtags)
            .split(/[\s,]+/)
            .filter(Boolean),
          prDisclosureAgreed: true,
          prPolicyVersion: "v1",
          idempotencyKey: key.current,
        }
      : values;
    setBusy(true);
    try {
      const res = await fetch(
        "/api/brand/" + (campaign ? "campaigns" : "profile"),
        {
          method: campaign ? "POST" : "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        const error = await res.json();
        throw new Error(
          res.status === 409
            ? "먼저 브랜드 프로필을 등록해 주세요."
            : error.fields?.includes("desiredStartDate")
              ? "희망 일정과 시작일을 확인해 주세요."
              : "입력 내용을 확인하고 다시 시도해 주세요.",
        );
      }
      if (campaign) router.push("/ko/brand/campaigns?submitted=1");
      else setNotice("브랜드 프로필을 저장했습니다.");
    } catch (error) {
      setFailed(true);
      setNotice(
        error instanceof Error ? error.message : "저장에 실패했습니다.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="card record-form" onSubmit={submit}>
      {campaign ? (
        <>
          <label>
            캠페인명
            <input name="title" required maxLength={160} />
          </label>
          <label>
            캠페인 유형
            <select name="campaignType">
              <option value="product_shipping">제품 배송형</option>
              <option value="store_visit">매장 방문형</option>
            </select>
          </label>
          <label>
            모집 인원
            <input
              name="targetCount"
              type="number"
              defaultValue={50}
              min={1}
              max={500}
              required
            />
          </label>
          <label>
            타깃 채널
            <select name="channels">
              <option value="instagram">Instagram</option>
              <option value="tiktok">TikTok</option>
            </select>
          </label>
          <label>
            브랜드 톤앤매너
            <input name="brandToneDescription" required maxLength={1000} />
          </label>
          <label>
            가이드라인
            <textarea name="guidelines" required maxLength={4000} />
          </label>
          <label>
            필수 해시태그
            <input name="hashtags" placeholder="#PR" />
          </label>
          <label>
            희망 시작일
            <input type="date" name="desiredStartDate" required />
          </label>
          <label>
            희망 종료일
            <input type="date" name="desiredEndDate" required />
          </label>
          <label className="check">
            <input type="checkbox" name="prDisclosureAgreed" />
            일본 #PR 표기 의무(협찬·무상 제공 명시)를 확인했으며 가이드라인에
            포함하는 것에 동의합니다.
          </label>
        </>
      ) : (
        <>
          {!profile && (
            <p>
              시딩 캠페인을 의뢰하기 전에 브랜드 또는 매장 기본 정보를 먼저
              등록해 주세요.
            </p>
          )}
          <label>
            브랜드·매장명
            <input
              name="brandName"
              defaultValue={profile?.brandName}
              required
              maxLength={100}
            />
          </label>
          <label>
            업종
            <select
              name="industryCategory"
              defaultValue={profile?.industryCategory}
            >
              {Object.entries({
                cosmetics: "화장품",
                beauty_salon: "뷰티숍",
                dermatology: "피부과",
                restaurant: "음식점",
                other: "기타",
              }).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            담당자명
            <input
              name="contactName"
              defaultValue={profile?.contactName}
              required
              maxLength={80}
            />
          </label>
          <label>
            연락처
            <input
              name="contactPhone"
              type="tel"
              defaultValue={profile?.contactPhone}
              minLength={6}
              maxLength={30}
              required
            />
          </label>
          <label>
            대표 상품·서비스 소개
            <textarea
              name="productSummary"
              defaultValue={profile?.productSummary}
              required
              maxLength={2000}
            />
          </label>
        </>
      )}
      {notice && <p role={failed ? "alert" : "status"}>{notice}</p>}
      <Button className="primary" disabled={busy}>
        {busy ? "저장 중…" : campaign ? "캠페인 의뢰 제출" : "프로필 저장"}
      </Button>
    </form>
  );
}
