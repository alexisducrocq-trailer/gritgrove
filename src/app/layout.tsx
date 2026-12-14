import type { Metadata, Viewport } from "next";
import { Poppins, Inter, Barlow_Condensed } from "next/font/google";
import "./globals.css";

const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["600", "700", "800"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const condensed = Barlow_Condensed({ variable: "--font-condensed", subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "GritGrove, ton coach d'endurance pour progresser", template: "%s | GritGrove" },
  description: "Un coach d'endurance qui lit tes séances et ta forme sur intervals.icu, tient compte de tes horaires et t'envoie tes entraînements directement sur ta montre. Bêta gratuite.",
  openGraph: {
    siteName: "GritGrove", locale: "fr_FR", type: "website",
    title: "GritGrove, ton coach d'endurance pour progresser",
    description: "Course, trail, marche, vélo, triathlon : un coach qui part de tes séances, tient compte de tes horaires et t'envoie tes entraînements sur ta montre. Bêta gratuite.",
    images: [{ url: "/icon-512.png", width: 512, height: 512 }],
  },
  applicationName: "GritGrove",
  appleWebApp: { title: "GritGrove", capable: true, statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#F6F3EF" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${poppins.variable} ${inter.variable} ${condensed.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
