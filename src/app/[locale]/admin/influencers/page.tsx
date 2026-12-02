import Link from "next/link";
import { PersonForm } from "@/components/admin-people";
import { guardPage } from "@/modules/auth-access/guards";
import { listPeople } from "@/modules/influencer-pool/admin";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    platform?: string;
    category?: string;
  }>;
}) {
  const q = await searchParams,
    rows = await listPeople(
      await guardPage("admin", "ko"),
      new URLSearchParams(q),
    );
  return (
    <>
      <h1>인플루언서 DB</h1>
      <form className="record-form">
        <label>
          채널 검색
          <input name="search" defaultValue={q.search} />
        </label>
        <label>
          카테고리
          <input name="category" defaultValue={q.category} />
        </label>
        <label>
          플랫폼
          <select name="platform" defaultValue={q.platform}>
            <option value="">전체</option>
            <option>instagram</option>
            <option>tiktok</option>
          </select>
        </label>
        <button className="button">검색</button>
      </form>
      <ul>
        {rows.map((p) => (
          <li key={p.id}>
            <Link href={`/ko/admin/influencers/${p.id}`}>{p.handle}</Link> ·{" "}
            {p.primaryChannel} · 팔로워 {p.followerCount}
          </li>
        ))}
      </ul>
      {!rows.length && <p>등록된 인플루언서가 없습니다.</p>}
      <h2>신규 프로필</h2>
      <PersonForm />
    </>
  );
}
