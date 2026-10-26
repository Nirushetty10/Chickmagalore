export const STATUS_LABEL: Record<string, string> = {
  NEW: "Sent to provider",
  ASSIGNED: "Assigned",
  CONTACTED: "Provider replied",
  QUOTE_SENT: "Quote received",
  ACCEPTED: "You accepted the quote",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
};
export const providerStatusLabel = (s: string) => ({ NEW: "New", ASSIGNED: "Assigned", CONTACTED: "Contacted", QUOTE_SENT: "Quote sent", ACCEPTED: "Accepted by traveler", DECLINED: "Declined", CANCELLED: "Cancelled by traveler", COMPLETED: "Completed" } as Record<string, string>)[s] ?? s;
