export const screens = {
  home: "/",
  login: "/login",
  invite: "/invite/[token]",
  dashboard: "/brand/dashboard",
  brandProfile: "/brand/profile",
  brandCampaigns: "/brand/campaigns",
  newCampaign: "/brand/campaigns/new",
  brandDetail: "/brand/campaigns/[campaignId]",
  offers: "/influencer/campaigns",
  offerDetail: "/influencer/campaigns/[campaignId]",
  assignments: "/influencer/assignments",
  assignment: "/influencer/assignments/[assignmentId]",
  profile: "/influencer/profile",
  adminCampaigns: "/admin/campaigns",
  adminDetail: "/admin/campaigns/[campaignId]",
  people: "/admin/influencers",
  person: "/admin/influencers/[influencerId]",
  shipping: "/admin/shipping",
} as const;

export type Screen = keyof typeof screens;
export type Role = "public" | "brand" | "influencer" | "admin";
