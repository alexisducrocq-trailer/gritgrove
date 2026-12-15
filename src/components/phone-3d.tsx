import Image from "next/image";

/**
 * Trois téléphones en 3D (CSS seulement, sans bibliothèque) avec de vraies captures de l'app.
 * L'épaisseur vient d'une pile de tranches décalées en profondeur : léger à charger, net sur tous les écrans.
 * Aucune marque de téléphone : cadre neutre, encoche en pilule.
 */
const SCREENS = {
  accueil: { src: "/accueil/ecran-accueil.webp", alt: "Écran Accueil de GritGrove : objectif Semi de Lille à J-83, message du coach et séance du jour" },
  coach: { src: "/accueil/ecran-coach.webp", alt: "Écran Coach de GritGrove : conversation avec le coach sur le bilan de la semaine" },
  progres: { src: "/accueil/ecran-progres.webp", alt: "Écran Progrès de GritGrove : temps, distance et volume par semaine" },
} as const;

type Screen = keyof typeof SCREENS;

const SLICES = 9;

function Phone({ screen, priority = false }: { screen: Screen; priority?: boolean }) {
  const s = SCREENS[screen];
  return (
    <div className="phone3d">
      {Array.from({ length: SLICES }, (_, i) => (
        <span key={i} className="phone3d-slice" style={{ transform: `translateZ(${-(i + 1) * 1.4}px)` }} aria-hidden="true" />
      ))}
      <span className="phone3d-btn phone3d-btn-l1" aria-hidden="true" />
      <span className="phone3d-btn phone3d-btn-l2" aria-hidden="true" />
      <span className="phone3d-btn phone3d-btn-r" aria-hidden="true" />
      <div className="phone3d-face">
        <div className="phone3d-screen">
          <span className="phone3d-status" aria-hidden="true" />
          <Image src={s.src} alt={s.alt} width={600} height={1298} priority={priority} loading={priority ? undefined : "lazy"} sizes="240px" />
          <span className="phone3d-island" aria-hidden="true" />
          <span className="phone3d-glare" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

export function PhoneShowcase() {
  return (
    <div className="phone3d-stage" role="group" aria-label="Aperçu de l'application GritGrove">
      <div className="phone3d-halo" aria-hidden="true" />
      <div className="phone3d-floor" aria-hidden="true" />
      <div className="phone3d-scene">
        <div className="phone3d-slot phone3d-left"><Phone screen="coach" /></div>
        <div className="phone3d-slot phone3d-right"><Phone screen="progres" /></div>
        <div className="phone3d-slot phone3d-center"><Phone screen="accueil" priority /></div>
      </div>
    </div>
  );
}
