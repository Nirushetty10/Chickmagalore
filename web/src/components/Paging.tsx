import Link from "next/link";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

export function Paging({ basePath, page, totalPages }: { basePath: string; page: number; totalPages: number }) {
  if (totalPages <= 1) return null;
  return (
    <Stack direction="row" spacing={2} alignItems="center" justifyContent="center" sx={{ mt: 4 }} component="nav" aria-label="Pagination">
      <Button component={Link} href={`${basePath}?page=${page - 1}`} disabled={page <= 1}>
        Previous
      </Button>
      <Typography variant="body2">
        Page {page} of {totalPages}
      </Typography>
      <Button component={Link} href={`${basePath}?page=${page + 1}`} disabled={page >= totalPages}>
        Next
      </Button>
    </Stack>
  );
}
