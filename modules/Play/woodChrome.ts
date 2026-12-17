/** Dark walnut used by the 3D table menus, matching the table surround. */
export const woodPaperSx = {
  color: "#fff6dc",
  bgcolor: "#241611",
  backgroundImage: "linear-gradient(180deg, #3b241c 0%, #271812 46%, #1c110e 100%)",
  border: "1px solid #966534",
} as const;

export const woodMute = "#efe1bf";
export const woodBrass = "#e8c27a";

export const woodContainedSx = {
  color: "#1c110e",
  backgroundColor: woodBrass,
  boxShadow: "none",
  "&.MuiButton-contained:hover": {
    color: "#1c110e",
    backgroundColor: "#f3d7a0",
    boxShadow: "none",
  },
} as const;

export const woodOutlinedSx = {
  color: "#fff6dc",
  borderColor: "#c49655",
  "&:hover": { borderColor: woodBrass, backgroundColor: "#ffffff14" },
} as const;

/** Same rest, hover, and selected colors for every 3D setup choice. */
export const woodToggleRootSx = {
  color: "#fff6dc",
  borderColor: "#8a6238",
  backgroundColor: "#241611",
  "&:hover": {
    color: "#fff6dc",
    borderColor: "#c49655",
    backgroundColor: "#3a261c",
  },
  "& .MuiTypography-root, & .choice-icon, & .MuiSvgIcon-root": {
    color: "inherit",
  },
  "&.Mui-selected": {
    color: "#1c110e",
    borderColor: "#e8c27a",
    backgroundColor: "#e8c27a",
    fontWeight: 700,
    "&:hover": {
      color: "#1c110e",
      borderColor: "#f3d7a0",
      backgroundColor: "#f3d7a0",
    },
    "& .MuiTypography-root, & .choice-icon, & .MuiSvgIcon-root": {
      color: "inherit",
    },
  },
} as const;

export const woodSectionSx = {
  color: "#fff6dc",
  backgroundColor: "#2a1a14",
  backgroundImage: "none",
  borderColor: "#8a6238",
  boxShadow: "none",
} as const;
