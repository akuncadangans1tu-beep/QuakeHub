import type { Metadata } from "next";
import FullMapPage from "@/components/full-map-page";

export const metadata: Metadata = {
  title: "Peta gempa penuh",
  description:
    "Peta interaktif gempa bumi terbaru dari BMKG, USGS, dan EMSC dengan filter magnitudo, kedalaman, dan lapisan peta.",
};

export default function PetaPage() {
  return <FullMapPage />;
}
