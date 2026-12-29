import type { ListingStatus } from "@prisma/client";
import { AppError } from "../../utils/AppError.js";

export type ProviderAction = "SUBMIT" | "ARCHIVE" | "RESTORE";
export type AdminDecision = "APPROVE" | "REJECT" | "REQUEST_CHANGES" | "SUSPEND" | "REINSTATE";

interface Rule {
  from: ListingStatus[];
  to: ListingStatus;
  noteRequired?: boolean;
}

export const providerRules: Record<ProviderAction, Rule> = {
  SUBMIT: { from: ["DRAFT", "NEEDS_CHANGES", "REJECTED"], to: "PENDING_REVIEW" },
  ARCHIVE: { from: ["DRAFT", "NEEDS_CHANGES", "REJECTED", "PENDING_REVIEW", "APPROVED"], to: "ARCHIVED" },
  RESTORE: { from: ["ARCHIVED"], to: "DRAFT" }, // back to draft, so it is reviewed again before going live
};

export const adminRules: Record<AdminDecision, Rule> = {
  APPROVE: { from: ["PENDING_REVIEW"], to: "APPROVED" },
  REJECT: { from: ["PENDING_REVIEW"], to: "REJECTED", noteRequired: true },
  REQUEST_CHANGES: { from: ["PENDING_REVIEW"], to: "NEEDS_CHANGES", noteRequired: true },
  SUSPEND: { from: ["APPROVED"], to: "SUSPENDED", noteRequired: true },
  REINSTATE: { from: ["SUSPENDED"], to: "APPROVED" },
};

/** Returns the target status or throws 409 (invalid transition) / 400 (missing note). */
export function nextStatus(rule: Rule, current: ListingStatus, note?: string | null): ListingStatus {
  if (!rule.from.includes(current)) {
    throw new AppError(409, "INVALID_TRANSITION", `Cannot move a listing from ${current} to ${rule.to}`);
  }
  if (rule.noteRequired && !note?.trim()) throw AppError.badRequest("A note is required for this decision");
  return rule.to;
}

/** Statuses a provider may still edit. */
export const EDITABLE: ListingStatus[] = ["DRAFT", "NEEDS_CHANGES", "REJECTED", "PENDING_REVIEW", "APPROVED"];
