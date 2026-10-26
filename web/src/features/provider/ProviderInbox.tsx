"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Pagination from "@mui/material/Pagination";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { EmptyState } from "@/components/EmptyState";
import { api, toApiError } from "@/services/api";
import { providerStatusLabel } from "@/features/enquiries/status";

interface Row { id: string; reference: string; status: string; travelerName: string; travelerCount: number; createdAt: string; listing: { name: string } }
const STATUSES = ["NEW", "CONTACTED", "QUOTE_SENT", "ACCEPTED", "DECLINED", "CANCELLED", "COMPLETED"];

export function ProviderInbox() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const q = useQuery({ queryKey: ["provider", "enquiries", page, status], queryFn: async () => (await api.get<{ items: Row[]; totalPages: number }>("/provider/enquiries", { params: { page, ...(status ? { status } : {}) } })).data });
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" component="h1">Enquiries</Typography>
        <TextField select size="small" label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} sx={{ minWidth: 170 }}>
          <MenuItem value="">All</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{providerStatusLabel(s)}</MenuItem>)}
        </TextField>
      </Stack>
      {q.isPending && <Skeleton variant="rounded" height={140} />}
      {q.error && <Alert severity="error">{toApiError(q.error).message}</Alert>}
      {q.data?.items.length === 0 && <EmptyState title="No enquiries" hint="Enquiries from travelers appear here." />}
      {q.data?.items.map((r) => (
        <Stack key={r.id} component={Link} href={`/provider/enquiries/${r.id}`} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: 2, textDecoration: "none", color: "inherit" }}>
          <Box>
            <Typography fontWeight={r.status === "NEW" ? 700 : 500}>{r.travelerName} · {r.listing.name}</Typography>
            <Typography variant="body2" color="text.secondary">{r.reference} · {r.travelerCount} traveler(s) · {new Date(r.createdAt).toLocaleDateString("en-IN")}</Typography>
          </Box>
          <Chip size="small" color={r.status === "NEW" ? "primary" : "default"} label={providerStatusLabel(r.status)} />
        </Stack>
      ))}
      {q.data && q.data.totalPages > 1 && <Box sx={{ display: "flex", justifyContent: "center" }}><Pagination count={q.data.totalPages} page={page} onChange={(_, p) => setPage(p)} /></Box>}
    </Stack>
  );
}
