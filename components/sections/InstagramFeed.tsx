import PhotoGallery from "@/components/sections/PhotoGallery";
import { INSTAGRAM_URL } from "@/lib/constants";
import { homeContent } from "@/lib/content/home";

// Grilla curada estática (homeContent.galeria). El feed vía API
// (lib/instagram.ts) queda reservado para una mejora futura.
export default function InstagramFeed() {
  return (
    <PhotoGallery
      titulo="Sígueme en Instagram"
      texto="Comparto el bosque, las plantas y mis actividades en @puepu_bienestar."
      imagenes={homeContent.galeria}
      enlace={{
        href: INSTAGRAM_URL,
        ariaLabel: "Ver en Instagram (se abre en una pestaña nueva)",
        ctaLabel: "Ver en Instagram",
      }}
    />
  );
}
