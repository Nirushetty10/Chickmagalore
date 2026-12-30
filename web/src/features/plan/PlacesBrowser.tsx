"use client";
import { useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MapOutlined from "@mui/icons-material/MapOutlined";
import ViewList from "@mui/icons-material/ViewList";

/** List beside map on desktop; one at a time, with a toggle, on phones. */
export function PlacesBrowser({ list, map, aside }: { list: ReactNode; map: ReactNode; aside?: ReactNode }) {
  const [showMap, setShowMap] = useState(false);
  return (
    <>
      <Button fullWidth variant="outlined" startIcon={showMap ? <ViewList /> : <MapOutlined />} onClick={() => setShowMap(!showMap)} sx={{ display: { md: "none" }, mb: 2 }}>
        {showMap ? "Show list" : "Show map"}
      </Button>
      <Box sx={{ display: "grid", gap: 2, alignItems: "start", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 38%" } }}>
        <Box sx={{ display: { xs: showMap ? "none" : "block", md: "block" } }}>{list}</Box>
        <Box sx={{ display: { xs: showMap ? "block" : "none", md: "grid" }, gap: 2 }}>{map}{aside}</Box>
      </Box>
    </>
  );
}
