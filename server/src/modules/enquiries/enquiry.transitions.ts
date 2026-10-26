import type { ActorType, EnquiryStatus } from "@prisma/client";
import { AppError } from "../../utils/AppError.js";

const OPEN: EnquiryStatus[] = ["NEW", "ASSIGNED", "CONTACTED", "QUOTE_SENT"];

/** Who may move an enquiry from which state to which. SYSTEM is only used for creation (null -> NEW). */
const RULES: Record<Exclude<ActorType, "SYSTEM">, Partial<Record<EnquiryStatus, EnquiryStatus[]>>> = {
  PROVIDER: {
    CONTACTED: ["NEW", "ASSIGNED"],
    QUOTE_SENT: OPEN, // via posting a quote
    DECLINED: OPEN,
    COMPLETED: ["ACCEPTED"],
  },
  TRAVELER: {
    ACCEPTED: ["QUOTE_SENT"],
    DECLINED: ["QUOTE_SENT"],
    CANCELLED: [...OPEN, "ACCEPTED"],
  },
  ADMIN: {
    ASSIGNED: ["NEW"],
    CANCELLED: [...OPEN, "ACCEPTED"],
  },
};

export const TERMINAL: EnquiryStatus[] = ["DECLINED", "CANCELLED", "COMPLETED"];

export function canTransition(actor: Exclude<ActorType, "SYSTEM">, from: EnquiryStatus, to: EnquiryStatus): boolean {
  return RULES[actor][to]?.includes(from) ?? false;
}

export function assertTransition(actor: Exclude<ActorType, "SYSTEM">, from: EnquiryStatus, to: EnquiryStatus) {
  if (!canTransition(actor, from, to)) {
    throw new AppError(409, "INVALID_TRANSITION", `A ${actor.toLowerCase()} cannot move an enquiry from ${from} to ${to}`);
  }
}
