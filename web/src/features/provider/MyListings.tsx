"use client";
import { RoomsAndPrice } from "./RoomsAndPrice";
import Link from "next/link";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { EmptyState } from "@/components/EmptyState";
import { toApiError } from "@/services/api";
import { useListingAction, useMyBusiness, useMyListings, type MyListing } from "./providerApi";

const LABEL: Record<MyListing["status"], string> = {
  DRAFT: "Draft", PENDING_REVIEW: "In review", APPROVED: "Approved", REJECTED: "Rejected", NEEDS_CHANGES: "Changes requested", SUSPENDED: "Suspended", ARCHIVED: "Archived",
};

/** Which actions to offer. The API enforces the real rules; this only avoids offering dead buttons. */
export const actionsFor = (l: Pick<MyListing, "status" | "pausedAt">) => ({
  edit: l.status !== "SUSPENDED" && l.status !== "ARCHIVED",
  submit: ["DRAFT", "NEEDS_CHANGES", "REJECTED"].includes(l.status),
  pause: l.status === "APPROVED" && !l.pausedAt,
  resume: l.status === "APPROVED" && !!l.pausedAt,
  ...(l.status === "ARCHIVED" && { restore: true }),
  archive: l.status !== "SUSPENDED" && l.status !== "ARCHIVED",
});

export function MyListings() {
  const business = useMyBusiness();
  const listings = useMyListings();
  const act = useListingAction();

  if (business.isPending || listings.isPending) return <Skeleton variant="rounded" height={160} />;
  if (!business.data) {
    return <Alert severity="info" action={<Button component={Link} href="/provider/profile">Create profile</Button>}>Start by creating your business profile.</Alert>;
  }
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" component="h1">My listings</Typography>
        <Button component={Link} href="/provider/listings/new" variant="contained">New listing</Button>
      </Stack>
      {listings.error && <Alert severity="error">{toApiError(listings.error).message}</Alert>}
      {act.isError && <Alert severity="error">{toApiError(act.error).message}</Alert>}
      {listings.data?.length === 0 && <EmptyState title="No listings yet" hint="Create a listing, then submit it for review to make it public." />}
      {listings.data?.map((l) => {
        const a = actionsFor(l);
        const run = (action: "submit" | "archive" | "pause" | "resume" | "restore") => act.mutate({ id: l.id, action });
        return (
          <Card key={l.id} variant="outlined">
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="h6">{l.name}</Typography>
                <Chip size="small" label={l.pausedAt ? "Paused (hidden)" : LABEL[l.status]} color={l.status === "APPROVED" && !l.pausedAt ? "success" : "default"} />
                {l.verifiedAt && <Chip size="small" color="success" variant="outlined" label="Verified" />}
              </Stack>
              <Typography variant="body2" color="text.secondary">{l.category.name}</Typography>
              {a.edit && <RoomsAndPrice id={l.id} price={l.priceFrom ?? null} rooms={l.roomsAvailable ?? null} />}
              <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                {a.edit && <Button size="small" component={Link} href={`/provider/listings/${l.id}/edit`}>Edit</Button>}
                {a.submit && <Button size="small" variant="contained" disabled={act.isPending} onClick={() => run("submit")}>Submit for review</Button>}
                {a.pause && <Button size="small" disabled={act.isPending} onClick={() => run("pause")}>Pause</Button>}
                {a.resume && <Button size="small" disabled={act.isPending} onClick={() => run("resume")}>Resume</Button>}
                {l.status === "APPROVED" && !l.pausedAt && <Button size="small" component={Link} href={`/listings/${l.slug}`}>View public page</Button>}
                {a.restore && <Button size="small" variant="contained" disabled={act.isPending} onClick={() => run("restore")}>Restore</Button>}
                {a.archive && <Button size="small" color="error" disabled={act.isPending} onClick={() => run("archive")}>Archive</Button>}
              </Stack>
            </CardContent>
          </Card>
        );
      })}
    </Stack>
  );
}
