import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <Box sx={{ textAlign: "center", py: 8, px: 2, border: 1, borderColor: "divider", borderRadius: 2, bgcolor: "background.paper" }}>
      <Typography variant="h6" gutterBottom>
        {title}
      </Typography>
      <Typography color="text.secondary">{hint}</Typography>
    </Box>
  );
}
