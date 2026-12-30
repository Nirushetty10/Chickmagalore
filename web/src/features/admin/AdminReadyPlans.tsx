"use client";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { api, toApiError } from "@/services/api";

interface Row { id: string; title: string; days: number; featuredAt: string | null }

export function AdminReadyPlans() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "ready-plans"], queryFn: async () => (await api.get<{ items: Row[] }>("/admin/ready-plans")).data.items });
  const set = useMutation({
    mutationFn: async (r: Row) => api.put(`/admin/ready-plans/${r.id}`, { featured: !r.featuredAt }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "ready-plans"] }),
  });
  const error = q.error ?? set.error;
  return (
    <Box>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>Ready-made plans</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>Choose from trips you saved yourself. The newest 6 chosen appear on the home page. To make one, <Link href="/plan-your-trip">generate a plan</Link> and save it.</Typography>
      {error && <Alert severity="error">{toApiError(error).message}</Alert>}
      {q.data?.length === 0 && <Typography>You have no saved trips yet.</Typography>}
      {q.data?.map((r) => (
        <Box key={r.id} sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", py: 1.25, borderBottom: 1, borderColor: "divider" }}>
          <Typography sx={{ flex: 1, minWidth: 180 }}>{r.title} ({r.days} {r.days === 1 ? "day" : "days"})</Typography>
          <Button variant={r.featuredAt ? "contained" : "outlined"} aria-pressed={!!r.featuredAt} disabled={set.isPending} onClick={() => set.mutate(r)}>{r.featuredAt ? "On home page" : "Show on home page"}</Button>
        </Box>
      ))}
    </Box>
  );
}
