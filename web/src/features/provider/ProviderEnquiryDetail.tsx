"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { api, toApiError } from "@/services/api";
import { providerStatusLabel } from "@/features/enquiries/status";

interface Detail {
  id: string; reference: string; status: string; travelerName: string; travelerEmail: string | null; travelerPhone: string | null; startDate: string | null; endDate: string | null;
  travelerCount: number; budget: string | null; message: string; listing: { name: string };
  messages: { id: string; authorType: string; body: string; createdAt: string }[];
  quotes: { id: string; amount: string; currency: string; note: string | null; createdAt: string }[];
}

/** Buttons shown per status; the API enforces the real rules. */
export const providerActions = (status: string) => ({
  canMessage: !["DECLINED", "CANCELLED", "COMPLETED"].includes(status),
  canQuote: ["NEW", "ASSIGNED", "CONTACTED", "QUOTE_SENT"].includes(status),
  canDecline: ["NEW", "ASSIGNED", "CONTACTED", "QUOTE_SENT"].includes(status),
  canComplete: status === "ACCEPTED",
});

export function ProviderEnquiryDetail({ id }: { id: string }) {
  const qc = useQueryClient();
  const key = ["provider", "enquiry", id];
  const q = useQuery({ queryKey: key, retry: false, queryFn: async () => (await api.get<Detail>(`/provider/enquiries/${id}`)).data });
  const [reply, setReply] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const done = () => qc.invalidateQueries({ queryKey: ["provider"] });
  const msg = useMutation({ mutationFn: async () => api.post(`/provider/enquiries/${id}/messages`, { body: reply }), onSuccess: () => { setReply(""); return done(); } });
  const quote = useMutation({ mutationFn: async () => api.post(`/provider/enquiries/${id}/quotes`, { amount: Number(amount), ...(note.trim() ? { note: note.trim() } : {}) }), onSuccess: () => { setAmount(""); setNote(""); return done(); } });
  const status = useMutation({ mutationFn: async (s: "DECLINED" | "COMPLETED" | "CONTACTED") => api.patch(`/provider/enquiries/${id}/status`, { status: s }), onSuccess: done });

  if (q.isPending) return <Skeleton variant="rounded" height={260} />;
  if (q.error) return <Alert severity="error">{toApiError(q.error).message}</Alert>;
  const e = q.data;
  const a = providerActions(e.status);
  const err = msg.error ?? quote.error ?? status.error;
  const amountValid = Number.isFinite(Number(amount)) && Number(amount) > 0;
  return (
    <Stack spacing={2} maxWidth={720}>
      <Typography variant="overline">{e.reference}</Typography>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
        <Typography variant="h5" component="h1">{e.travelerName} · {e.listing.name}</Typography>
        <Chip size="small" label={providerStatusLabel(e.status)} />
      </Stack>
      {err && <Alert severity="error">{toApiError(err).message}</Alert>}
      <Box sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: 2 }}>
        <Typography variant="body2">{[e.travelerEmail, e.travelerPhone].filter(Boolean).join(" · ")}</Typography>
        <Typography variant="body2" color="text.secondary">
          {e.travelerCount} traveler(s){e.startDate ? ` · ${e.startDate.slice(0, 10)}${e.endDate ? ` to ${e.endDate.slice(0, 10)}` : ""}` : ""}{e.budget ? ` · budget ₹${Number(e.budget).toLocaleString("en-IN")}` : ""}
        </Typography>
        <Typography sx={{ mt: 1, whiteSpace: "pre-line" }}>{e.message}</Typography>
      </Box>
      <Divider />
      {e.messages.map((m) => (
        <Typography key={m.id} variant="body2"><strong>{m.authorType === "PROVIDER" ? "You" : e.travelerName}:</strong> {m.body}</Typography>
      ))}
      {e.quotes.length > 0 && <Typography variant="body2">Quotes sent: {e.quotes.map((x) => `₹${Number(x.amount).toLocaleString("en-IN")}`).join(", ")} (latest first)</Typography>}
      {a.canMessage && (
        <Stack spacing={1}>
          <TextField label="Reply" multiline minRows={2} value={reply} onChange={(ev) => setReply(ev.target.value)} />
          <Button variant="outlined" sx={{ alignSelf: "flex-start" }} disabled={msg.isPending || reply.trim() === ""} onClick={() => msg.mutate()}>Send reply</Button>
        </Stack>
      )}
      {a.canQuote && (
        <Stack spacing={1}>
          <Typography variant="subtitle2">Send a quote</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <TextField label="Amount (INR)" value={amount} onChange={(ev) => setAmount(ev.target.value)} error={amount !== "" && !amountValid} helperText={amount !== "" && !amountValid ? "Enter an amount above 0" : " "} />
            <TextField label="What it includes" fullWidth value={note} onChange={(ev) => setNote(ev.target.value)} />
          </Stack>
          <Button variant="contained" sx={{ alignSelf: "flex-start" }} disabled={quote.isPending || !amountValid} onClick={() => quote.mutate()}>Send quote</Button>
          <Typography variant="caption" color="text.secondary">A quote is an offer; the traveler decides whether to accept it.</Typography>
        </Stack>
      )}
      <Stack direction="row" spacing={1}>
        {a.canComplete && <Button variant="contained" disabled={status.isPending} onClick={() => status.mutate("COMPLETED")}>Mark completed</Button>}
        {a.canDecline && <Button color="error" disabled={status.isPending} onClick={() => status.mutate("DECLINED")}>Decline enquiry</Button>}
      </Stack>
    </Stack>
  );
}
