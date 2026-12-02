import { ActionForm } from "@/components/action-form";
import { guardPage } from "@/modules/auth-access/guards";
import { ownProfile } from "@/modules/influencer-pool/applications";
export default async function Page() {
  const p = await ownProfile(await guardPage("influencer", "ja")),
    v = p.shippingPii;
  return (
    <>
      <h1>プロフィール・配送先</h1>
      <h2>{p.handle}</h2>
      <p>
        配送情報は暗号化して保存し、発送を担当するスタッフのみが確認します。
      </p>
      <ActionForm
        ja
        url="/api/influencer/profile/pii"
        method="PUT"
        label="配送先を保存"
        fields={[
          {
            name: "fullName",
            label: "氏名",
            value: v?.fullName,
            required: true,
          },
          {
            name: "phoneNumber",
            label: "電話番号",
            value: v?.phoneNumber,
            required: true,
          },
          {
            name: "postalCode",
            label: "郵便番号",
            value: v?.postalCode,
            required: true,
          },
          {
            name: "prefecture",
            label: "都道府県",
            value: v?.prefecture,
            required: true,
          },
          {
            name: "addressLine1",
            label: "市区町村・番地",
            value: v?.addressLine1,
            required: true,
          },
          {
            name: "addressLine2",
            label: "建物・部屋番号",
            value: v?.addressLine2,
          },
          {
            name: "piiConsentAgreed",
            label:
              "配送のため韓国の運営者に住所・連絡先を提供することに同意します。",
            kind: "checkbox",
            required: true,
          },
        ]}
      />
    </>
  );
}
