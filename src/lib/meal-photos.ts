/** Fixed dish photos, generated once; see meal-photo-rules for the assignment. */
import tortitas from "@/assets/meals/tortitas.webp.asset.json";
import batido from "@/assets/meals/batido.webp.asset.json";
import avena from "@/assets/meals/avena.webp.asset.json";
import crema from "@/assets/meals/crema.webp.asset.json";
import pasta from "@/assets/meals/pasta.webp.asset.json";
import arroz from "@/assets/meals/arroz.webp.asset.json";
import legumbres from "@/assets/meals/legumbres.webp.asset.json";
import quinoa from "@/assets/meals/quinoa.webp.asset.json";
import bocadillo from "@/assets/meals/bocadillo.webp.asset.json";
import tostadas from "@/assets/meals/tostadas.webp.asset.json";
import huevos from "@/assets/meals/huevos.webp.asset.json";
import pescado from "@/assets/meals/pescado.webp.asset.json";
import pollo from "@/assets/meals/pollo.webp.asset.json";
import carne from "@/assets/meals/carne.webp.asset.json";
import ensalada from "@/assets/meals/ensalada.webp.asset.json";
import patata from "@/assets/meals/patata.webp.asset.json";
import verduras from "@/assets/meals/verduras.webp.asset.json";
import yogur from "@/assets/meals/yogur.webp.asset.json";
import frutos_secos from "@/assets/meals/frutos-secos.webp.asset.json";
import fruta from "@/assets/meals/fruta.webp.asset.json";
import { mealPhotoKey, type MealPhotoKey } from "./meal-photo-rules";

const URLS: Record<MealPhotoKey, string> = {
  tortitas: tortitas.url,
  batido: batido.url,
  avena: avena.url,
  crema: crema.url,
  pasta: pasta.url,
  arroz: arroz.url,
  legumbres: legumbres.url,
  quinoa: quinoa.url,
  bocadillo: bocadillo.url,
  tostadas: tostadas.url,
  huevos: huevos.url,
  pescado: pescado.url,
  pollo: pollo.url,
  carne: carne.url,
  ensalada: ensalada.url,
  patata: patata.url,
  verduras: verduras.url,
  yogur: yogur.url,
  "frutos-secos": frutos_secos.url,
  fruta: fruta.url,
};

export function mealPhotoUrl(mealKey: string, name?: string | null, ingredients?: unknown): string {
  return URLS[mealPhotoKey(mealKey, name, ingredients)];
}
