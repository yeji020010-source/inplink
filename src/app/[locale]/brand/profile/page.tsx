import { BrandForm } from "@/components/brand-forms";
import { guardPage } from "@/modules/auth-access/guards";
import { getBrandProfile } from "@/modules/campaign-workflow/brand";
export default async function Page() {
  const profile = await getBrandProfile(await guardPage("brand", "ko"));
  return (
    <>
      <h1>브랜드 프로필</h1>
      <BrandForm mode="profile" profile={profile} />
    </>
  );
}
