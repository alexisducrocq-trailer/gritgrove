import type { Metadata } from "next";
import { Landing } from "@/components/landing";

const title = "GritGrove, ton coach pour préparer le marathon de Paris";
const description = "Marathon de Paris, 4 avril 2027 : un coach qui part de tes séances, tient compte de tes horaires et t'envoie tes entraînements sur ta montre. Bêta gratuite.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  openGraph: { title, description, url: "/paris" },
};

export default function ParisPage() {
  return <Landing parcours="paris" />;
}
