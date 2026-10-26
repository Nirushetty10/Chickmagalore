"use client";
import { useEffect } from "react";
import Button from "@mui/material/Button";
import { api } from "@/services/api";

type EventType = "VIEW" | "WHATSAPP_CLICK" | "CALL_CLICK";
const track = (slug: string, type: EventType) => {
  // Fire and forget: analytics must never get in the way. Only the event type is sent.
  api.post(`/listings/${encodeURIComponent(slug)}/events`, { type }).catch(() => undefined);
};

export function ViewPing({ slug }: { slug: string }) {
  useEffect(() => track(slug, "VIEW"), [slug]);
  return null;
}

interface TrackedButtonProps {
  slug: string;
  type: Exclude<EventType, "VIEW">;
  href: string;
  children: React.ReactNode;
  variant?: "text" | "outlined" | "contained";
  size?: "small" | "medium" | "large";
  target?: string;
  rel?: string;
  startIcon?: React.ReactNode;
}

export function TrackedButton({ slug, type, ...props }: TrackedButtonProps) {
  return <Button {...props} onClick={() => track(slug, type)} />;
}
