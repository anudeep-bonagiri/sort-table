// Words for the shelf sign. Limits come from the chart file, never from here.
// The conditions are the "Cans - unacceptable" list in the Arkansas Foodbank guidelines. The Spanish has not been checked by a native speaker yet.
import type { Unit } from "../../lib/verdict.ts";

export interface Sign { en: string; es: string; can: boolean }

export const SIGNS: Record<string, Sign> = {
  "can-low-acid": { can: true, en: "Canned meat, soup, beans, corn, peas, carrots", es: "Latas de carne, sopa, frijoles, maíz, chícharos y zanahorias" },
  "can-high-acid": { can: true, en: "Canned tomatoes, fruit, sauerkraut", es: "Latas de tomate, fruta y chucrut" },
  "dry-staples": { can: false, en: "Dry beans, rice, pasta, ramen", es: "Frijoles secos, arroz, pasta y ramen" },
  boxed: { can: false, en: "Cereal, crackers, mixes", es: "Cereal, galletas saladas y mezclas" },
};

const ES_UNIT: Record<Unit, [string, string]> = { day: ["día", "días"], week: ["semana", "semanas"], month: ["mes", "meses"], year: ["año", "años"] };
export const lengthEn = (n: number, u: Unit) => `${n} ${u}${n === 1 ? "" : "s"}`;
export const lengthEs = (n: number, u: Unit) => `${n} ${ES_UNIT[u][n === 1 ? 0 : 1]}`;

export const REFUSE = {
  can: {
    en: "Do not take a can that is puffy, leaking, rusted, badly dented or dented on the seal.",
    es: "No se lleve una lata hinchada, con fugas, oxidada, muy abollada o con golpes en el sello.",
  },
  pack: {
    en: "Do not take a package with a broken inner seal.",
    es: "No se lleve un paquete con el sello interior roto.",
  },
};
