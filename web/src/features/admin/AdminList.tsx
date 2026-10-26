"use client";
import { useState } from "react";
import Link from "next/link";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Pagination from "@mui/material/Pagination";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { EmptyState } from "@/components/EmptyState";
import { toApiError } from "@/services/api";
import { useAdminList, type Status } from "./adminApi";

interface Row {
  id: string;
  slug: string;
  status: Status;
  updatedAt: string;
  name?: string;
  title?: string;
}

export function AdminList({ resource, heading }: { resource: "places" | "guides"; heading: string }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<Status | "">("");
  const { data, isPending, error } = useAdminList<Row>(resource, page, status);

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }} justifyContent="space-between">
        <Typography variant="h5" component="h1">{heading}</Typography>
        <Stack direction="row" spacing={2}>
          <TextField select size="small" label="Status" value={status} onChange={(e) => { setStatus(e.target.value as Status | ""); setPage(1); }} sx={{ minWidth: 140 }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="DRAFT">Draft</MenuItem>
            <MenuItem value="PUBLISHED">Published</MenuItem>
            <MenuItem value="ARCHIVED">Archived</MenuItem>
          </TextField>
          <Button component={Link} href={`/admin/${resource}/new`} variant="contained">New</Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error">{toApiError(error).message}</Alert>}
      {isPending && <Skeleton variant="rounded" height={160} />}
      {data && data.items.length === 0 && <EmptyState title="Nothing here yet" hint="Create the first entry, or clear the status filter." />}
      {data && data.items.length > 0 && (
        <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow><TableCell>Name</TableCell><TableCell>Slug</TableCell><TableCell>Status</TableCell><TableCell>Updated</TableCell><TableCell /></TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell>{r.name ?? r.title}</TableCell>
                  <TableCell>{r.slug}</TableCell>
                  <TableCell>{r.status}</TableCell>
                  <TableCell>{new Date(r.updatedAt).toLocaleDateString("en-IN")}</TableCell>
                  <TableCell align="right"><Button component={Link} href={`/admin/${resource}/${r.id}/edit`} size="small">Edit</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {data && data.totalPages > 1 && (
        <Box sx={{ display: "flex", justifyContent: "center" }}>
          <Pagination count={data.totalPages} page={page} onChange={(_, p) => setPage(p)} />
        </Box>
      )}
    </Stack>
  );
}
