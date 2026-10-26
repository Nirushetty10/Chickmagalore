import Chip from "@mui/material/Chip";
import { STATUS_LABEL } from "./status";

const TONE: Record<string, { bg: string; fg: string }> = {
  NEW: { bg: "#FFF1CC", fg: "#8A5B00" },
  ASSIGNED: { bg: "#FFF1CC", fg: "#8A5B00" },
  CONTACTED: { bg: "#DCEBFA", fg: "#1D5C99" },
  QUOTE_SENT: { bg: "#D8F2DF", fg: "#1D6B3A" },
  ACCEPTED: { bg: "#BDE7C9", fg: "#0E5A3A" },
  DECLINED: { bg: "#FBDADA", fg: "#A12727" },
  CANCELLED: { bg: "#E8E6E0", fg: "#55625B" },
  COMPLETED: { bg: "#E1E6F0", fg: "#3B4A6B" },
};

export function StatusPill({ status }: { status: string }) {
  const t = TONE[status] ?? { bg: "#E8E6E0", fg: "#55625B" };
  return <Chip size="small" label={STATUS_LABEL[status] ?? status} sx={{ bgcolor: t.bg, color: t.fg, fontWeight: 600 }} />;
}
