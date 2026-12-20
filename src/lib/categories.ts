import type { CategoryId } from "@/types/scan";

export interface CategoryDefinition {
  id: CategoryId;
  name: string;
  shortName: string;
  /** Pontos obrigatórios de verificação em Português. */
  checklist: string[];
  /** Dicas curtas para guiar as 1–3 fotos na Inspeção Detalhada. */
  photoTips: string[];
}

export const CATEGORIES: Record<CategoryId, CategoryDefinition> = {
  roupa: {
    id: "roupa",
    name: "Roupa / Vintage / Moda Feminina",
    shortName: "Roupa",
    checklist: ["Etiqueta/marca", "Costuras", "Manchas/rasgos", "Tecido"],
    photoTips: [
      "Foto 1: Peça inteira de frente com boa luz",
      "Foto 2: Close-up da etiqueta da marca e composição",
      "Foto 3: Costuras, tecido ou eventuais manchas/rasgos",
    ],
  },
  malas: {
    id: "malas",
    name: "Malas / Bolsas",
    shortName: "Malas",
    checklist: [
      "Logótipo",
      "Fechos/ferragens",
      "Forro interior",
      "Cantos/alças",
    ],
    photoTips: [
      "Foto 1: Vista geral da mala/bolsa",
      "Foto 2: Logótipo, fechos e ferragens de perto",
      "Foto 3: Forro interior, cantos inferiores e alças",
    ],
  },
  calcado: {
    id: "calcado",
    name: "Calçado",
    shortName: "Calçado",
    checklist: [
      "Sola/desgaste",
      "Etiqueta de tamanho",
      "Estado exterior",
      "Interior",
    ],
    photoTips: [
      "Foto 1: Perfil lateral exterior do par",
      "Foto 2: Sola para avaliar desgaste",
      "Foto 3: Etiqueta de tamanho e interior/palmilha",
    ],
  },
  perfumes: {
    id: "perfumes",
    name: "Perfumes",
    shortName: "Perfumes",
    checklist: [
      "Batch code/lote",
      "Tampa/borrifador",
      "Nível do líquido",
      "Caixa",
    ],
    photoTips: [
      "Foto 1: Frasco de frente mostrando o nível do líquido",
      "Foto 2: Fundo do frasco / caixa com batch code (lote)",
      "Foto 3: Tampa, borrifador e rótulo de perto",
    ],
  },
  relogios: {
    id: "relogios",
    name: "Relógios / Joias",
    shortName: "Relógios",
    checklist: [
      "Mostrador",
      "Tampa traseira/marcações",
      "Fecho/bracelete",
      "Riscos",
    ],
    photoTips: [
      "Foto 1: Mostrador ou frente da peça com foco nítido",
      "Foto 2: Tampa traseira e gravações/marcações",
      "Foto 3: Fecho, bracelete e eventuais riscos",
    ],
  },
  livros: {
    id: "livros",
    name: "Livros",
    shortName: "Livros",
    checklist: ["Capa/lombada", "ISBN/edição", "Estado das páginas"],
    photoTips: [
      "Foto 1: Capa e lombada",
      "Foto 2: Contracapa ou página de ficha técnica com ISBN/edição",
      "Foto 3: Corte lateral e estado das páginas",
    ],
  },
  brinquedos: {
    id: "brinquedos",
    name: "Brinquedos / Colecionáveis",
    shortName: "Brinquedos",
    checklist: ["Marca/ano gravado", "Peças completas", "Caixa"],
    photoTips: [
      "Foto 1: Artigo completo com todos os acessórios",
      "Foto 2: Marca e ano gravados na peça",
      "Foto 3: Caixa original ou detalhes de desgaste",
    ],
  },
};

export const CATEGORY_LIST: CategoryDefinition[] = Object.values(CATEGORIES);

export function getCategoryById(id: CategoryId): CategoryDefinition {
  return CATEGORIES[id];
}
