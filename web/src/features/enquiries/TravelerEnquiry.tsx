"use client";
import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { api, toApiError } from "@/services/api";
import { PRICE_BASES } from "@/schemas/provider";
import { STATUS_LABEL } from "./status";

interface View {
  reference: string;
  status: string;
  message: string;
  listing: { slug: string; name: string; business: { name: string } };
  messages: { id: string; authorType: string; body: string; createdAt: string }[];
  quotes: { id: string; amount: string; currency: string; basis: string | null; note: string | null; validUntil: string | null; createdAt: string }[];
  history: { id: string; toStatus: string; createdAt: string }[];
}

const CLOSED = ["DECLINED", "CANCELLED", "COMPLETED"];

/** Opened from the private link (?token=) or by the signed-in owner. The token goes in a header, not the API URL. */
export function TravelerEnquiry() {
  const { reference } = useParams<{ reference: string }>();
  const token = useSearchParams().get("token") ?? undefined;
  const qc = useQueryClient();
  const headers = token ? { "X-Enquiry-Token": token } : undefined;
  const key = ["enquiry", reference];
  const q = useQuery({ queryKey: key, retry: false, queryFn: async () => (await api.get<View>(`/enquiries/${reference}`, { headers })).data });
  const [text, setText] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const post = useMutation({ mutationFn: async () => api.post(`/enquiries/${reference}/messages`, { body: text }, { headers }), onSuccess: () => { setText(""); return refresh(); } });
  const setStatus = useMutation({ mutationFn: async (status: "ACCEPTED" | "DECLINED" | "CANCELLED") => api.patch(`/enquiries/${reference}/status`, { status }, { headers }), onSuccess: refresh });

  if (q.isPending) return <Container sx={{ py: 5 }}><Skeleton variant="rounded" height={220} /></Container>;
  if (q.error) {
    return <Container maxWidth="sm" sx={{ py: 5 }}><Alert severity="warning">We couldn&apos;t open this enquiry. Check that you used the full private link, or sign in to the account that sent it.</Alert></Container>;
  }
  const e = q.data;
  const closed = CLOSED.includes(e.status);
  const latest = e.quotes[0];
  const err = post.error ?? setStatus.error;
  return (
    <Container maxWidth="sm" sx={{ py: 5 }}>
      <Typography variant="overline">Enquiry {e.reference}</Typography>
      <Typography variant="h4" component="h1" gutterBottom>{e.listing.name}</Typography>
      <Chip label={STATUS_LABEL[e.status] ?? e.status} color={e.status === "QUOTE_SENT" ? "primary" : "default"} sx={{ mb: 2 }} />
      <Alert severity="info" sx={{ mb: 3 }}>This is an enquiry, not a booking. Agree the final details and price directly with the provider.</Alert>
      {err && <Alert severity="error" sx={{ mb: 2 }}>{toApiError(err).message}</Alert>}

      {latest && (
        <Box sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: 2, mb: 3 }}>
          <Typography variant="subtitle2">Latest quote from {e.listing.business.name}</Typography>
          <Typography variant="h6">{new Intl.NumberFormat("en-IN", { style: "currency", currency: latest.currency, maximumFractionDigits: 0 }).format(Number(latest.amount))}{latest.basis ? ` ${PRICE_BASES.find(([v]) => v === latest.basis)?.[1] ?? ""}` : ""}</Typography>
          {latest.note && <Typography variant="body2">{latest.note}</Typography>}
          {latest.validUntil && <Typography variant="caption">Valid until {new Date(latest.validUntil).toLocaleDateString("en-IN")}</Typography>}
          {e.status === "QUOTE_SENT" && (
            <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
              <Button variant="contained" size="small" disabled={setStatus.isPending} onClick={() => setStatus.mutate("ACCEPTED")}>Accept quote</Button>
              <Button size="small" disabled={setStatus.isPending} onClick={() => setStatus.mutate("DECLINED")}>Decline</Button>
            </Stack>
          )}
        </Box>
      )}

      <Typography variant="subtitle2">Your request</Typography>
      <Typography sx={{ whiteSpace: "pre-line", mb: 2 }}>{e.message}</Typography>
      <Divider sx={{ my: 2 }} />
      <Typography variant="subtitle2" gutterBottom>Messages</Typography>
      <Stack spacing={1} sx={{ mb: 2 }}>
        {e.messages.length === 0 && <Typography variant="body2" color="text.secondary">No messages yet.</Typography>}
        {e.messages.map((m) => (
          <Box key={m.id} sx={{ alignSelf: m.authorType === "TRAVELER" ? "flex-end" : "flex-start", bgcolor: m.authorType === "TRAVELER" ? "primary.light" : "action.hover", color: m.authorType === "TRAVELER" ? "primary.contrastText" : "text.primary", px: 1.5, py: 1, borderRadius: 2, maxWidth: "85%" }}>
            <Typography variant="body2" sx={{ whiteSpace: "pre-line" }}>{m.body}</Typography>
            <Typography variant="caption">{m.authorType === "TRAVELER" ? "You" : e.listing.business.name} · {new Date(m.createdAt).toLocaleString("en-IN")}</Typography>
          </Box>
        ))}
      </Stack>
      {!closed && (
        <Stack spacing={1}>
          <TextField label="Write a message" multiline minRows={2} value={text} onChange={(ev) => setText(ev.target.value)} />
          <Stack direction="row" spacing={1}>
            <Button variant="contained" disabled={post.isPending || text.trim() === ""} onClick={() => post.mutate()}>Send</Button>
            <Button color="error" disabled={setStatus.isPending} onClick={() => setStatus.mutate("CANCELLED")}>Cancel enquiry</Button>
          </Stack>
        </Stack>
      )}
    </Container>
  );
}
