"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Pagination from "@mui/material/Pagination";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { EmptyState } from "@/components/EmptyState";
import { api, toApiError } from "@/services/api";
import { useAdminList } from "./adminApi";

type Decision = "APPROVE" | "REJECT" | "REQUEST_CHANGES" | "SUSPEND" | "REINSTATE";
interface Row { id: string; name: string; status: string; verifiedAt: string | null; updatedAt: string; category: { name: string }; business: { name: string } }
interface Detail extends Record<string, unknown> {
  id: string; name: string; status: string; verifiedAt: string | null; description: string | null; shortDescription: string | null; area: string | null; address: string | null;
  contactPhone: string | null; whatsappPhone: string | null; business: { name: string; description: string | null };
  moderationEvents: { id: string; fromStatus: string | null; toStatus: string; note: string | null; createdAt: string }[];
}

const DECISIONS: Record<string, { decision: Decision; label: string; needsNote: boolean }[]> = {
  PENDING_REVIEW: [
    { decision: "APPROVE", label: "Approve", needsNote: false },
    { decision: "REQUEST_CHANGES", label: "Request changes", needsNote: true },
    { decision: "REJECT", label: "Reject", needsNote: true },
  ],
  APPROVED: [{ decision: "SUSPEND", label: "Suspend", needsNote: true }],
  SUSPENDED: [{ decision: "REINSTATE", label: "Reinstate", needsNote: false }],
};
export const decisionsFor = (status: string) => DECISIONS[status] ?? [];

export function ModerationQueue() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("PENDING_REVIEW");
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, isPending, error } = useAdminList<Row>("listings", page, status as never);
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap spacing={2}>
        <Typography variant="h5" component="h1">Listing moderation</Typography>
        <TextField select size="small" label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} sx={{ minWidth: 180 }}>
          {["PENDING_REVIEW", "APPROVED", "NEEDS_CHANGES", "REJECTED", "SUSPENDED", "DRAFT", "ARCHIVED"].map((s) => <MenuItem key={s} value={s}>{s.replace("_", " ").toLowerCase()}</MenuItem>)}
        </TextField>
      </Stack>
      {error && <Alert severity="error">{toApiError(error).message}</Alert>}
      {isPending && <Skeleton variant="rounded" height={140} />}
      {data?.items.length === 0 && <EmptyState title="Nothing to review" hint="No listings with this status." />}
      {data?.items.map((r) => (
        <Stack key={r.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: 2 }}>
          <Box>
            <Typography fontWeight={600}>{r.name}</Typography>
            <Typography variant="body2" color="text.secondary">{r.business.name} · {r.category.name}{r.verifiedAt ? " · verified" : ""}</Typography>
          </Box>
          <Button onClick={() => setOpenId(r.id)}>Review</Button>
        </Stack>
      ))}
      {data && data.totalPages > 1 && <Box sx={{ display: "flex", justifyContent: "center" }}><Pagination count={data.totalPages} page={page} onChange={(_, p) => setPage(p)} /></Box>}
      {openId && <ReviewDialog id={openId} onClose={() => setOpenId(null)} />}
    </Stack>
  );
}

function ReviewDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const detail = useQuery({ queryKey: ["admin", "listings", "item", id], queryFn: async () => (await api.get<Detail>(`/admin/listings/${id}`)).data });
  const done = () => qc.invalidateQueries({ queryKey: ["admin"] });
  const decide = useMutation({ mutationFn: async (b: { decision: Decision; note: string }) => api.post(`/admin/listings/${id}/moderation`, { decision: b.decision, ...(b.note.trim() ? { note: b.note.trim() } : {}) }), onSuccess: async () => { await done(); onClose(); } });
  const verify = useMutation({ mutationFn: async (verified: boolean) => api.patch(`/admin/listings/${id}/verification`, { verified }), onSuccess: done });
  const d = detail.data;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="review-title">
      <DialogTitle id="review-title">{d?.name ?? "Review listing"}</DialogTitle>
      <DialogContent dividers>
        {detail.isPending && <Skeleton variant="rounded" height={160} />}
        {detail.error && <Alert severity="error">{toApiError(detail.error).message}</Alert>}
        {d && (
          <Stack spacing={1.5}>
            <Typography variant="body2" color="text.secondary">Status: {d.status} · by {d.business.name}</Typography>
            <Typography variant="body2">{d.shortDescription}</Typography>
            <Typography variant="body2" sx={{ whiteSpace: "pre-line" }}>{d.description}</Typography>
            <Typography variant="body2" color="text.secondary">{[d.area, d.address, d.contactPhone, d.whatsappPhone].filter(Boolean).join(" · ")}</Typography>
            <Box>
              <Typography variant="subtitle2">History</Typography>
              {d.moderationEvents.map((e) => (
                <Typography key={e.id} variant="caption" display="block">{new Date(e.createdAt).toLocaleString("en-IN")}: {e.fromStatus ?? "—"} → {e.toStatus}{e.note ? ` (${e.note})` : ""}</Typography>
              ))}
            </Box>
            {(decide.isError || verify.isError) && <Alert severity="error">{toApiError(decide.error ?? verify.error).message}</Alert>}
            <TextField label="Note to the provider" multiline minRows={2} value={note} onChange={(e) => setNote(e.target.value)} helperText="Required to reject, request changes or suspend" />
            <Box>
              <Button size="small" onClick={() => verify.mutate(!d.verifiedAt)} disabled={verify.isPending}>{d.verifiedAt ? "Remove verified badge" : "Mark as verified"}</Button>
              <Typography variant="caption" display="block" color="text.secondary">Approval does not verify a business; verification is a separate decision.</Typography>
            </Box>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {d && decisionsFor(d.status).map((x) => (
          <Button key={x.decision} variant={x.decision === "APPROVE" || x.decision === "REINSTATE" ? "contained" : "outlined"} color={x.decision === "REJECT" || x.decision === "SUSPEND" ? "error" : "primary"}
            disabled={decide.isPending || (x.needsNote && note.trim() === "")} onClick={() => decide.mutate({ decision: x.decision, note })}>
            {x.label}
          </Button>
        ))}
      </DialogActions>
    </Dialog>
  );
}
