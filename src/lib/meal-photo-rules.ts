/** Assigns one of a fixed set of dish photos to a recipe from its name and ingredients. No image is generated per recipe. */
export const MEAL_PHOTO_KEYS = [
  "tortitas", "batido", "avena", "crema", "pasta", "arroz", "legumbres", "quinoa", "bocadillo", "tostadas",
  "huevos", "pescado", "pollo", "carne", "ensalada", "patata", "verduras", "yogur", "frutos-secos", "fruta",
] as const;
export type MealPhotoKey = (typeof MEAL_PHOTO_KEYS)[number];

const RULES: Record<MealPhotoKey, string[]> = {
  tortitas: ["tortita", "pancake", "crep"],
  batido: ["batido", "smoothie", "licuado"],
  avena: ["avena", "porridge", "gachas"],
  crema: ["crema de", "sopa", "caldo", "pure", "gazpacho", "salmorejo"],
  pasta: ["pasta", "espagueti", "macarron", "tallarin", "fideo", "lasana", "noodle", "noqui", "raviol"],
  arroz: ["arroz", "risotto", "paella"],
  legumbres: ["lenteja", "garbanzo", "alubia", "legumbre", "hummus", "frijol", "judias blancas"],
  quinoa: ["quinoa", "cuscus", "bulgur", "mijo"],
  bocadillo: ["bocadillo", "sandwich", "wrap", "burrito", "fajita", "pita", "hamburguesa"],
  tostadas: ["tostada", "pan con", "pan integral", "pan de", "biscote"],
  huevos: ["tortilla", "huevo", "revuelto"],
  pescado: ["salmon", "merluza", "atun", "bacalao", "pescado", "dorada", "lubina", "sardina", "gamba", "langostino", "caballa", "trucha", "sepia", "calamar"],
  pollo: ["pollo", "pavo"],
  carne: ["ternera", "cerdo", "lomo", "carne", "filete", "solomillo", "conejo", "cordero"],
  ensalada: ["ensalada"],
  patata: ["patata", "boniato"],
  verduras: ["tofu", "tempeh", "verdura", "salteado", "wok", "brocoli", "pisto", "champinon"],
  yogur: ["yogur", "kefir", "skyr", "queso fresco", "requeson", "granola", "muesli"],
  "frutos-secos": ["frutos secos", "nuez", "nueces", "almendra", "anacardo", "barrita", "datil"],
  fruta: ["fruta", "platano", "manzana", "naranja", "fresa", "kiwi", "macedonia", "pera"],
};

const FALLBACK: Record<string, MealPhotoKey> = {
  desayuno: "tostadas", media_manana: "fruta", comida: "arroz", merienda: "yogur", cena: "verduras",
};

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Earliest keyword that starts a word wins, so "Arroz con pollo" is rice and "Pollo con arroz" is chicken. */
function firstMatch(text: string): MealPhotoKey | null {
  const t = normalize(text);
  let best: MealPhotoKey | null = null;
  let bestAt = Infinity;
  for (const key of MEAL_PHOTO_KEYS) {
    for (const word of RULES[key]) {
      let at = t.indexOf(word);
      while (at > 0 && /[a-z0-9]/.test(t[at - 1] ?? "")) at = t.indexOf(word, at + 1);
      if (at >= 0 && at < bestAt) { best = key; bestAt = at; }
    }
  }
  return best;
}

export function mealPhotoKey(mealKey: string, name?: string | null, ingredients?: unknown): MealPhotoKey {
  const list = Array.isArray(ingredients) ? ingredients.filter((i): i is string => typeof i === "string") : [];
  return firstMatch(name ?? "") ?? firstMatch(list.join(" | ")) ?? FALLBACK[mealKey] ?? "ensalada";
}
