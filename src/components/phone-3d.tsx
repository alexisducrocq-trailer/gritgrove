import Image from "next/image";

/**
 * Un téléphone en 3D (CSS seulement, sans bibliothèque) avec une vraie capture de l'app.
 * L'épaisseur vient d'une pile de tranches décalées en profondeur : léger à charger, net sur tous les écrans.
 * Aucune marque de téléphone : cadre neutre, encoche en pilule.
 */
const SCREENS = {
  accueil: { src: "/accueil/ecran-accueil.webp", alt: "Écran Accueil de GritGrove : objectif Semi de Lille à J-83, message du coach et séance du jour" },
} as const;

type Screen = keyof typeof SCREENS;

const SLICES = 9;

function Phone({ screen }: { screen: Screen }) {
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
          <Image src={s.src} alt={s.alt} width={600} height={1298} priority sizes="240px" />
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
        <div className="phone3d-slot phone3d-center"><Phone screen="accueil" /></div>
      </div>
    </div>
  );
}
