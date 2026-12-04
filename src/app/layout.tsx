import type { Metadata, Viewport } from "next";
import { Poppins, Inter } from "next/font/google";
import "./globals.css";

const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["600", "700", "800"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "GritGrove, votre coach pour préparer le marathon de Paris", template: "%s | GritGrove" },
  description: "Un coach d'endurance qui lit vos séances et votre forme sur intervals.icu, tient compte de vos horaires et écrit vos entraînements directement sur votre montre. Bêta gratuite.",
  applicationName: "GritGrove",
  appleWebApp: { title: "GritGrove", capable: true, statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#C65E33" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${poppins.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
