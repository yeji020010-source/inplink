import { endpoint } from "@/modules/api";
import { report, reportCsv } from "@/modules/reporting-analytics/report";
export async function GET(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "brand", async (actor) => {
    if ((new URL(req.url).searchParams.get("format") ?? "csv") !== "csv")
      return Response.json({ code: "INVALID_FORMAT" }, { status: 400 });
    return new Response(reportCsv(await report(actor, campaignId)), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition":
          'attachment; filename="pickly-campaign-report-' +
          campaignId +
          '.csv"',
      },
    });
  });
}
