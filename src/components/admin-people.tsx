import { ActionForm, type FormField } from "./action-form";
import type { getPerson } from "@/modules/influencer-pool/admin";

export function PersonForm({
  person,
}: {
  person?: Awaited<ReturnType<typeof getPerson>>;
}) {
  const number = (name: string, label: string, value = 0): FormField => ({
    name,
    label,
    kind: "number",
    min: 0,
    value,
    required: true,
  });
  const fields: FormField[] = [
    ...(!person
      ? [
          {
            name: "email",
            label: "계정 이메일",
            kind: "email" as const,
            required: true,
          },
        ]
      : []),
    {
      name: "handle",
      label: "채널 이름",
      value: person?.handle,
      required: true,
    },
    {
      name: "primaryChannel",
      label: "플랫폼",
      kind: "select",
      value: person?.primaryChannel,
      options: [
        { value: "instagram", label: "Instagram" },
        { value: "tiktok", label: "TikTok" },
      ],
    },
    {
      name: "channelUrl",
      label: "채널 URL",
      kind: "url",
      value: person?.channelUrl,
      required: true,
    },
    number("followerCount", "팔로워 수", person?.followerCount),
    number(
      "assignedCampaignsCount",
      "총 배정 건수",
      person?.assignedCampaignsCount,
    ),
    number(
      "completedCampaignsCount",
      "완료 건수",
      person?.completedCampaignsCount,
    ),
    number("noShowCount", "노쇼 건수", person?.noShowCount),
    {
      name: "categories",
      label: "카테고리",
      list: true,
      value: person?.categories.join(", "),
    },
    {
      name: "toneTags",
      label: "콘텐츠 톤",
      list: true,
      value: person?.toneTags.join(", "),
    },
  ];
  return (
    <ActionForm
      url={"/api/admin/influencers" + (person ? "/" + person.id : "")}
      method={person ? "PATCH" : "POST"}
      fields={fields}
      label={person ? "프로필 수정" : "인플루언서 등록"}
    />
  );
}
