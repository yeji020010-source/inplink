import Link from "next/link";
import { assignments } from "@/modules/campaign-workflow/submissions";
import { guardPage } from "@/modules/auth-access/guards";
import { Card } from "@/components/ui";
export default async function Page() {
  const rows = await assignments(await guardPage("influencer", "ja"));
  return (
    <>
      <h1>担当案件</h1>
      <div className="records">
        {rows.map((a) => (
          <Card key={a.id}>
            <h2>
              <Link href={`/ja/influencer/assignments/${a.id}`}>{a.title}</Link>
            </h2>
            <p>{a.received ? "受取確認済み" : "受取未確認"}</p>
          </Card>
        ))}
      </div>
      {!rows.length && <p>担当案件はありません。</p>}
    </>
  );
}
