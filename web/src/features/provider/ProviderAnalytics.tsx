"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { api, toApiError } from "@/services/api";
import { providerStatusLabel } from "@/features/enquiries/status";

interface Stats { days: number; pageViews: number; whatsappClicks: number; callClicks: number; enquiriesReceived: number; enquiriesByStatus: Record<string, number>; quotesSent: number }

export function ProviderAnalytics() {
  const [days, setDays] = useState(30);
  const q = useQuery({ queryKey: ["provider", "analytics", days], queryFn: async () => (await api.get<Stats>("/provider/analytics", { params: { days } })).data });
  const tiles = q.data && [
    ["Page views", q.data.pageViews, "Visits to your public listing pages"],
    ["WhatsApp clicks", q.data.whatsappClicks, "Clicks on the WhatsApp button (a click is not a sent message)"],
    ["Call clicks", q.data.callClicks, "Clicks on the call button"],
    ["Enquiries", q.data.enquiriesReceived, "Enquiries received through the form"],
    ["Quotes sent", q.data.quotesSent, "Quotes you sent in this period"],
  ] as const;
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" component="h1">Analytics</Typography>
        <TextField select size="small" label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[7, 30, 90].map((d) => <MenuItem key={d} value={d}>Last {d} days</MenuItem>)}
        </TextField>
      </Stack>
      {q.isPending && <Skeleton variant="rounded" height={140} />}
      {q.error && <Alert severity="error">{toApiError(q.error).message}</Alert>}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)" } }}>
        {tiles?.map(([label, value, hint]) => (
          <Box key={label} sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: 2 }}>
            <Typography variant="h4">{value}</Typography>
            <Typography variant="subtitle2">{label}</Typography>
            <Typography variant="caption" color="text.secondary">{hint}</Typography>
          </Box>
        ))}
      </Box>
      {q.data && Object.keys(q.data.enquiriesByStatus).length > 0 && (
        <Typography variant="body2">By status: {Object.entries(q.data.enquiriesByStatus).map(([s, n]) => `${providerStatusLabel(s)} ${n}`).join(" · ")}</Typography>
      )}
    </Stack>
  );
}
