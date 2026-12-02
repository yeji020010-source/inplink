import type { campaignStatus, assignmentStatus } from "../../db/schema/enums";

type Campaign = (typeof campaignStatus.enumValues)[number];
type Assignment = (typeof assignmentStatus.enumValues)[number];
const campaigns: Record<Campaign, Campaign[]> = {
  pending_payment: ["recruiting", "cancelled"],
  recruiting: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};
const assignments: Record<Assignment, Assignment[]> = {
  proposed: ["approved", "rejected", "cancelled"],
  approved: ["awaiting_fulfillment", "fulfilled", "overdue", "cancelled"],
  awaiting_fulfillment: ["fulfilled", "overdue", "cancelled"],
  fulfilled: ["uploaded", "overdue", "cancelled"],
  overdue: ["awaiting_fulfillment", "fulfilled", "uploaded", "cancelled"],
  uploaded: [],
  rejected: [],
  cancelled: [],
};
export function assertValidCampaignTransition(from: Campaign, to: Campaign) {
  if (!campaigns[from].includes(to))
    throw new Error("Invalid campaign transition");
}
export function assertValidAssignmentTransition(
  from: Assignment,
  to: Assignment,
) {
  if (!assignments[from].includes(to))
    throw new Error("Invalid assignment transition");
}
