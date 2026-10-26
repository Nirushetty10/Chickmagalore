"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Pagination from "@mui/material/Pagination";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { EmptyState } from "@/components/EmptyState";
import { toApiError } from "@/services/api";
import { useAdminList } from "./adminApi";

interface Entry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { name: string; email: string } | null;
}

export function AuditLogList() {
  const [page, setPage] = useState(1);
  const { data, isPending, error } = useAdminList<Entry>("audit-logs", page);
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">Audit log</Typography>
      {error && <Alert severity="error">{toApiError(error).message}</Alert>}
      {isPending && <Skeleton variant="rounded" height={160} />}
      {data && data.items.length === 0 && <EmptyState title="No activity yet" hint="Administrative actions will be recorded here." />}
      {data && data.items.length > 0 && (
        <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
          <Table size="small">
            <TableHead><TableRow><TableCell>When</TableCell><TableCell>Who</TableCell><TableCell>Action</TableCell><TableCell>Entity</TableCell></TableRow></TableHead>
            <TableBody>
              {data.items.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>{new Date(e.createdAt).toLocaleString("en-IN")}</TableCell>
                  <TableCell>{e.actor?.name ?? "Deleted user"}</TableCell>
                  <TableCell>{e.action}</TableCell>
                  <TableCell>{e.entityType}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {data && data.totalPages > 1 && <Box sx={{ display: "flex", justifyContent: "center" }}><Pagination count={data.totalPages} page={page} onChange={(_, p) => setPage(p)} /></Box>}
    </Stack>
  );
}
