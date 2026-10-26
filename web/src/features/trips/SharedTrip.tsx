"use client";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Container from "@mui/material/Container";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { api } from "@/services/api";
import { TripDays } from "./TripDays";
import type { TripView } from "./tripTypes";

export function SharedTrip() {
  const { token } = useParams<{ token: string }>();
  const q = useQuery({ queryKey: ["shared-trip", token], retry: false, queryFn: async () => (await api.get<TripView>(`/shared-trips/${encodeURIComponent(token)}`)).data });
  return (
    <Container maxWidth="sm" sx={{ py: 5 }}>
      {q.isPending && <Skeleton variant="rounded" height={220} />}
      {q.error && <Alert severity="warning">This shared trip is not available. The link may have expired or been turned off.</Alert>}
      {q.data && (
        <>
          <Typography variant="h4" component="h1" gutterBottom>{q.data.title}</Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>{q.data.days} day{q.data.days === 1 ? "" : "s"} · shared as a suggestion, not a booking</Typography>
          <TripDays days={q.data.itinerary} />
        </>
      )}
    </Container>
  );
}
