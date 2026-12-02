import Link from "next/link";
import { PersonForm } from "@/components/admin-people";
import { guardPage } from "@/modules/auth-access/guards";
import { getPerson } from "@/modules/influencer-pool/admin";
export default async function Page({
  params,
}: {
  params: Promise<{ influencerId: string }>;
}) {
  const person = await getPerson(
    await guardPage("admin", "ko"),
    (await params).influencerId,
  );
  return (
    <>
      <h1>인플루언서 상세</h1>
      <h2>{person.handle}</h2>
      <p>게시 이행률 {person.fulfillmentRate}%</p>
      <PersonForm person={person} />
      <h2>최근 배정</h2>
      {person.recentAssignments.map((a) => (
        <Link key={a.id} href={`/ko/admin/campaigns/${a.id}`}>
          {a.title}
        </Link>
      ))}
    </>
  );
}
