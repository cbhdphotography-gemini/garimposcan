import { getCategoryById } from "@/lib/categories";
import {
  DEFAULT_EUR_TO_CVE,
  DEFAULT_PLATFORM_FEE_PERCENT,
  DEFAULT_USD_TO_CVE,
  type CategoryId,
  type CostInput,
  type CurrencyCode,
  type DeepInspectResult,
  type FlipItem,
  type MarketLinks,
  type PriceRangeCve,
  type ProfitCalculation,
  type ShelfSweepResponse,
  type Verdict,
} from "@/types/scan";

export function formatCve(value: number): string {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  return `${rounded.toLocaleString("pt-PT")} CVE`;
}

export function formatCveCompact(value: number): string {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  return rounded.toLocaleString("pt-PT");
}

export function convertToCve(
  amount: number,
  currency: CurrencyCode,
  usdToCveRate: number = DEFAULT_USD_TO_CVE,
): number {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  switch (currency) {
    case "EUR":
      return safeAmount * DEFAULT_EUR_TO_CVE;
    case "USD":
      return safeAmount * (usdToCveRate > 0 ? usdToCveRate : DEFAULT_USD_TO_CVE);
    case "CVE":
    default:
      return safeAmount;
  }
}

export function getMidPriceCve(range: PriceRangeCve): number {
  return Math.round((range.min + range.max) / 2);
}

export function getVerdictFromMultiplier(multiplier: number): Verdict {
  if (multiplier >= 1.5) return "COMPRAR";
  if (multiplier >= 1.2) return "TALVEZ";
  return "PASSAR";
}

export function calculateProfitLocal(
  usedPriceCve: PriceRangeCve,
  cost: CostInput,
): ProfitCalculation {
  const buyPriceCve = Math.round(
    convertToCve(cost.buyPrice, cost.currency, cost.usdToCveRate),
  );
  const extraCostCve = Math.round(
    Number.isFinite(cost.extraCostCve) && cost.extraCostCve > 0
      ? cost.extraCostCve
      : 0,
  );
  const totalCostCve = buyPriceCve + extraCostCve;
  const expectedResaleCve = getMidPriceCve(usedPriceCve);
  const feePercent = cost.platformFeePercent ?? DEFAULT_PLATFORM_FEE_PERCENT;
  const netResaleCve = Math.round(expectedResaleCve * (1 - feePercent / 100));
  const estimatedProfitCve = netResaleCve - totalCostCve;
  const multiplier = totalCostCve > 0 ? netResaleCve / totalCostCve : 0;
  const verdict: Verdict =
    totalCostCve > 0 ? getVerdictFromMultiplier(multiplier) : "TALVEZ";

  return {
    buyPriceCve,
    extraCostCve,
    totalCostCve,
    expectedResaleCve,
    netResaleCve,
    estimatedProfitCve,
    multiplier,
    verdict,
  };
}

export function buildGoogleSearchUrl(query: string): string {
  const encoded = encodeURIComponent(query.trim());
  return `https://www.google.com/search?q=${encoded}`;
}

export function buildMarketLinksLocal(query: string): MarketLinks {
  const encoded = encodeURIComponent(query.trim());
  return {
    googleShoppingNew: `https://www.google.com/search?tbm=shop&q=${encoded}`,
    ebaySoldUsed: `https://www.ebay.com/sch/i.html?_nkw=${encoded}&LH_Sold=1&LH_Complete=1`,
    vinted: `https://www.vinted.pt/catalog?search_text=${encoded}`,
    shein: `https://www.shein.com/pdsearch/${encoded}/`,
  };
}

const HISTORY_STORAGE_KEY = "garimposcan_history_v1";

export function saveFlipToLocalHistory(item: FlipItem): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const current = Array.isArray(parsed) ? (parsed as FlipItem[]) : [];
    const next = [item, ...current].slice(0, 60);
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function getMockLiveScanResponse(): ShelfSweepResponse {
  return {
    detections: [
      {
        id: "mock-best-1",
        label: "Mala tiracolo couro",
        category: "malas",
        box: [240, 140, 660, 560],
        estimatedResaleCve: { min: 4500, max: 6500 },
        confidence: 88,
        isBestFind: true,
        callout: "VER ESTE",
      },
      {
        id: "mock-item-2",
        label: "Sapatilhas clássicas",
        category: "calcado",
        box: [560, 580, 860, 910],
        estimatedResaleCve: { min: 2800, max: 3900 },
        confidence: 74,
        isBestFind: false,
      },
    ],
    bestFindId: "mock-best-1",
    summaryPt:
      "Modo demonstração: 2 artigos detetados. A mala em couro tem o maior potencial de revenda em CVE.",
    analyzedAt: new Date().toISOString(),
  };
}

interface MockPreset {
  itemName: string;
  brand: string;
  summaryPt: string;
  newPriceCve: PriceRangeCve;
  usedPriceCve: PriceRangeCve;
  originalityScore: number;
  conditionScore: number;
  searchQuery: string;
  notes: string[];
}

const MOCK_PRESETS: Record<CategoryId, MockPreset> = {
  roupa: {
    itemName: "Casaco vintage ganga estruturado",
    brand: "Levi's",
    summaryPt:
      "Peça vintage muito procurada no Instagram e Facebook Marketplace em Cabo Verde. Bom corte e etiqueta visível.",
    newPriceCve: { min: 9500, max: 12500 },
    usedPriceCve: { min: 4200, max: 5800 },
    originalityScore: 86,
    conditionScore: 82,
    searchQuery: "Levis vintage denim jacket",
    notes: [
      "Etiqueta vermelha com grafia consistente.",
      "Costuras duplas firmes nos ombros e bolsos.",
      "Sem rasgos; ligeiro desgaste natural nas mangas.",
      "Ganga pesada 100% algodão com boa textura.",
    ],
  },
  malas: {
    itemName: "Mala tiracolo couro caramelo",
    brand: "Coach",
    summaryPt:
      "Modelo clássico com ferragens sólidas e boa procura local. Confirmar número de série no bolso interior.",
    newPriceCve: { min: 18500, max: 24000 },
    usedPriceCve: { min: 6500, max: 8900 },
    originalityScore: 84,
    conditionScore: 88,
    searchQuery: "Coach crossbody leather bag",
    notes: [
      "Logótipo gravado com boa definição.",
      "Fechos metálicos deslizando suavemente.",
      "Forro limpo, sem odores ou manchas fortes.",
      "Cantos preservados e alça sem fissuras.",
    ],
  },
  calcado: {
    itemName: "Sapatilhas desportivas retro",
    brand: "Adidas",
    summaryPt:
      "Boa saída no mercado local se o tamanho estiver entre 38 e 43. Sola com pouco desgaste.",
    newPriceCve: { min: 10500, max: 13000 },
    usedPriceCve: { min: 4800, max: 6200 },
    originalityScore: 82,
    conditionScore: 80,
    searchQuery: "Adidas retro sneakers",
    notes: [
      "Piso da sola com ~80% de vida útil.",
      "Etiqueta interna legível — confirmar código SKU.",
      "Exterior limpo com vincos leves normais de uso.",
      "Palmilha íntegra e interior sem rasgões.",
    ],
  },
  perfumes: {
    itemName: "Eau de Parfum 100ml",
    brand: "Carolina Herrera",
    summaryPt:
      "Perfumes originais vendem rápido em Cabo Verde. Validar batch code antes de fechar negócio.",
    newPriceCve: { min: 9800, max: 12800 },
    usedPriceCve: { min: 4500, max: 6000 },
    originalityScore: 79,
    conditionScore: 90,
    searchQuery: "Carolina Herrera Eau de Parfum 100ml",
    notes: [
      "Confirmar batch code gravado no fundo do frasco.",
      "Borrifador firme e tampa com bom encaixe.",
      "Nível do líquido estimado acima de 85%.",
      "Sem caixa original visível nas fotos.",
    ],
  },
  relogios: {
    itemName: "Relógio analógico aço inoxidável",
    brand: "Seiko",
    summaryPt:
      "Relógio fiável com forte procura para revenda. Verificar funcionamento do movimento e coroa.",
    newPriceCve: { min: 16000, max: 22000 },
    usedPriceCve: { min: 7000, max: 9800 },
    originalityScore: 87,
    conditionScore: 85,
    searchQuery: "Seiko stainless steel analog watch",
    notes: [
      "Mostrador limpo e ponteiros alinhados.",
      "Gravação traseira nítida com referência do modelo.",
      "Fecho seguro sem folga excessiva.",
      "Apenas microrriscos superficiais na caixa.",
    ],
  },
  livros: {
    itemName: "Edição capa dura colecionável",
    brand: "Editora Clássica",
    summaryPt:
      "Venda mais nichada, mas com ótima margem quando comprado por preço baixo no mercado.",
    newPriceCve: { min: 2600, max: 3500 },
    usedPriceCve: { min: 1200, max: 1800 },
    originalityScore: 94,
    conditionScore: 86,
    searchQuery: "hardcover collector edition book",
    notes: [
      "Capa firme e lombada sem vincos profundos.",
      "ISBN visível na contracapa para confirmar edição.",
      "Páginas limpas sem sublinhados.",
    ],
  },
  brinquedos: {
    itemName: "Figura colecionável edição limitada",
    brand: "LEGO / Mattel",
    summaryPt:
      "Colecionáveis completos mantêm bom valor de revenda. Confirmar acessórios e marca do ano.",
    newPriceCve: { min: 7200, max: 9600 },
    usedPriceCve: { min: 3400, max: 4800 },
    originalityScore: 85,
    conditionScore: 84,
    searchQuery: "limited edition collectible figure",
    notes: [
      "Marca e ano gravados na base.",
      "Aparenta estar com as peças principais completas.",
      "Sem caixa original — reduz ligeiramente o teto.",
    ],
  },
};

export function buildMockDeepInspect(
  category: CategoryId,
  cost: CostInput,
): DeepInspectResult {
  const def = getCategoryById(category);
  const preset = MOCK_PRESETS[category];
  const profit = calculateProfitLocal(preset.usedPriceCve, cost);

  const verdictReasonPt =
    cost.buyPrice <= 0
      ? "Modo demonstração: introduz o preço pedido para calcular o lucro e o veredicto real em CVE."
      : profit.verdict === "COMPRAR"
        ? `Revenda líquida estimada (${formatCve(profit.netResaleCve)}) é ${profit.multiplier.toFixed(2)}x o custo total. Margem acima de 1.5x!`
        : profit.verdict === "TALVEZ"
          ? `Retorno de ${profit.multiplier.toFixed(2)}x o custo total (faixa 1.2x–1.49x). Tenta negociar um desconto antes de comprar.`
          : `Retorno de apenas ${profit.multiplier.toFixed(2)}x o custo total (< 1.2x). Risco elevado para revenda local.`;

  return {
    itemName: preset.itemName,
    brand: preset.brand,
    category,
    summaryPt: preset.summaryPt,
    newPriceCve: preset.newPriceCve,
    usedPriceCve: preset.usedPriceCve,
    originalityScore: preset.originalityScore,
    conditionScore: preset.conditionScore,
    checks: def.checklist.map((label, idx) => ({
      label,
      status: idx === def.checklist.length - 1 ? "atencao" : "ok",
      note: preset.notes[idx] ?? "Sem anomalias visíveis na foto.",
    })),
    verdict: profit.verdict,
    verdictReasonPt,
    searchQuery: preset.searchQuery,
    marketLinks: buildMarketLinksLocal(preset.searchQuery),
  };
}
