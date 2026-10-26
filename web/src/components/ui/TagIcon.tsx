import Coffee from "@mui/icons-material/Coffee";
import Forest from "@mui/icons-material/Forest";
import Hiking from "@mui/icons-material/Hiking";
import Landscape from "@mui/icons-material/Landscape";
import PhotoCamera from "@mui/icons-material/PhotoCamera";
import TempleHindu from "@mui/icons-material/TempleHindu";
import WaterDrop from "@mui/icons-material/WaterDrop";

const ICONS: Record<string, React.ElementType> = { nature: Forest, coffee: Coffee, trekking: Hiking, waterfalls: WaterDrop, temples: TempleHindu, viewpoints: PhotoCamera };

export function TagIcon({ tag, fontSize = "small" }: { tag: string; fontSize?: "small" | "medium" | "large" }) {
  const Icon = ICONS[tag] ?? Landscape;
  return <Icon fontSize={fontSize} aria-hidden />;
}
