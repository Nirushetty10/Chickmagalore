"use client";
import { createTheme } from "@mui/material/styles";

export const SERIF = 'var(--font-serif), Georgia, serif';

export const theme = createTheme({
  cssVariables: true,
  palette: {
    primary: { main: "#0E5A3A", dark: "#093F29", light: "#3F8B67", contrastText: "#FFFFFF" },
    secondary: { main: "#BDF3C8", dark: "#8FD9A1", light: "#E3F8E8", contrastText: "#093F29" },
    background: { default: "#FBF8F1", paper: "#FFFFFF" },
    text: { primary: "#1C2822", secondary: "#55625B" },
    divider: "#E6E1D4",
    success: { main: "#2E7D4F" },
  },
  shape: { borderRadius: 4 },
  typography: {
    fontFamily: 'var(--font-sans), system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    h1: { fontFamily: SERIF, fontWeight: 400, letterSpacing: "-0.02em" },
    h2: { fontFamily: SERIF, fontWeight: 400, letterSpacing: "-0.015em" },
    h3: { fontFamily: SERIF, fontWeight: 400, letterSpacing: "-0.01em" },
    h4: { fontFamily: SERIF, fontWeight: 400 },
    h5: { fontFamily: SERIF, fontWeight: 400 },
    h6: { fontFamily: SERIF, fontWeight: 400 },
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 10 } } },
    MuiCard: { styleOverrides: { root: { boxShadow: "0 2px 14px rgba(28,40,34,0.08)", overflow: "hidden", borderRadius: 16 } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
    MuiTextField: { defaultProps: { variant: "outlined" } },
  },
});
