import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import TextField from "@mui/material/TextField";
import Search from "@mui/icons-material/Search";

interface Props {
  action: string;
  q?: string;
  placeholder: string;
  label: string;
  sort?: { value: string; options: [value: string, label: string][] };
  verified?: boolean | null;
  /** Preserved query params (e.g. tag). */
  hidden?: Record<string, string | undefined>;
}

/** Plain GET form, so searches work without JavaScript, can be bookmarked and survive reloads. */
export function GetSearchBar({ action, q = "", placeholder, label, sort, verified = null, hidden = {} }: Props) {
  return (
    <Box component="form" method="get" action={action} role="search" aria-label={label} sx={{ bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 10px 40px rgba(20,40,30,0.18)", p: { xs: 2, md: 2.5 }, display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: sort ? "1fr 220px auto" : "1fr auto" }, alignItems: "center" }}>
      {Object.entries(hidden).map(([k, v]) => v ? <input key={k} type="hidden" name={k} value={v} /> : null)}
      <TextField name="q" defaultValue={q} label={label} placeholder={placeholder} slotProps={{ inputLabel: { shrink: true } }} />
      {sort && (
        <TextField select name="sort" label="Sort by" defaultValue={sort.value} slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
          {sort.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </TextField>
      )}
      <Button type="submit" variant="contained" size="large" startIcon={<Search />} sx={{ height: 56 }}>Search</Button>
      {verified !== null && (
        <FormControlLabel sx={{ gridColumn: "1 / -1", m: 0 }} control={<Checkbox name="verified" value="true" defaultChecked={verified} />} label="Verified by us only" />
      )}
    </Box>
  );
}
