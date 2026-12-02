import Link from "next/link";
import { forbidden } from "next/navigation";
import { getSessionUser } from "@/modules/auth-access/guards";
import { shipping, stageLabels } from "@/modules/campaign-workflow/progress";
import { Card } from "@/components/ui";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const actor = await getSessionUser();
  if (!actor || actor.role !== "admin" || !actor.hasShippingAccess) forbidden();
  const params = new URLSearchParams(await searchParams),
    data = await shipping(actor, params);
  const page = Number(params.get("page") ?? 1),
    size = Number(params.get("pageSize") ?? 20);
  return (
    <>
      <h1>배송지 전용 조회</h1>
      <p>배송 처리를 위한 조회이며 열람 이력이 기록됩니다.</p>
      <div className="records">
        {data.items.map((i) => (
          <Card key={i.id}>
            <h2>
              {i.handle} · {i.title}
            </h2>
            <p>{stageLabels[i.status]}</p>
            {i.pii ? (
              <address>
                {i.pii.name}
                <br />
                {i.pii.phone}
                <br />
                {i.pii.postal} {i.pii.address}
              </address>
            ) : (
              <p>미등록</p>
            )}
          </Card>
        ))}
      </div>
      {!data.totalCount && <p>배송 처리 대상이 없습니다.</p>}
      {page > 1 && (
        <Link
          prefetch={false}
          href={
            "?" +
            new URLSearchParams({
              ...Object.fromEntries(params),
              page: String(page - 1),
            })
          }
        >
          이전
        </Link>
      )}
      {page * size < data.totalCount && (
        <Link
          prefetch={false}
          href={
            "?" +
            new URLSearchParams({
              ...Object.fromEntries(params),
              page: String(page + 1),
            })
          }
        >
          다음
        </Link>
      )}
    </>
  );
}
