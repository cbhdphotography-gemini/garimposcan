/**
 * Contratos TypeScript partilhados do GarimpoScan.
 * Todas as strings voltadas para o utilizador / IA são em Português (PT).
 */

/**
 * Caixa delimitadora normalizada no formato Gemini:
 * [ymin, xmin, ymax, xmax] na escala de 0 a 1000.
 */
export type BoundingBox = [
  ymin: number,
  xmin: number,
  ymax: number,
  xmax: number,
];

export type CurrencyCode = "CVE" | "EUR" | "USD";

export type Verdict = "COMPRAR" | "TALVEZ" | "PASSAR";

export type CategoryId =
  | "roupa"
  | "malas"
  | "calcado"
  | "perfumes"
  | "relogios"
  | "livros"
  | "brinquedos";

export interface PriceRangeCve {
  min: number;
  max: number;
}

export interface MarketLinks {
  /** Pesquisa pré-preenchida no Google Shopping (artigo novo). */
  googleShoppingNew: string;
  /** Pesquisa pré-preenchida no eBay Sold (artigo usado). */
  ebaySoldUsed: string;
  /** Pesquisa pré-preenchida na Vinted (referência usada UE). */
  vinted: string;
  /** Pesquisa pré-preenchida na Shein (referência moda/novo). */
  shein: string;
}

export type CheckStatus = "ok" | "atencao" | "problema" | "nao_visivel";

export interface CheckItemResult {
  /** Nome do ponto do checklist em Português. */
  label: string;
  status: CheckStatus;
  /** Observação curta em Português sobre o que foi visto na foto. */
  note: string;
}

/** Item detetado num frame de Varrimento ao Vivo (Shelf Sweep). */
export interface ShelfDetection {
  id: string;
  /** Nome curto em Português (ex.: "Mala tiracolo couro"). */
  label: string;
  category: CategoryId;
  box: BoundingBox;
  estimatedResaleCve: PriceRangeCve;
  /** Confiança de 0 a 100. */
  confidence: number;
  /** Verdadeiro para o melhor achado destacado com "VER ESTE". */
  isBestFind: boolean;
  /** Etiqueta curta opcional, ex.: "VER ESTE". */
  callout?: string;
}

export interface ShelfSweepResponse {
  detections: ShelfDetection[];
  bestFindId: string | null;
  /** Resumo rápido em Português para o utilizador. */
  summaryPt: string;
  analyzedAt: string;
}

export interface VisualMatchPage {
  title: string;
  url: string;
}

export interface VisualMatches {
  /** Melhor palpite da pesquisa visual (Google Cloud Vision). */
  bestGuess?: string;
  /** Páginas reais encontradas com imagens correspondentes (máx. 4). */
  matchingPages: VisualMatchPage[];
}

/** Resultado completo da Inspeção Detalhada (Deep Inspect). */
export interface DeepInspectResult {
  itemName: string;
  brand: string;
  category: CategoryId;
  /** Resumo prático em Português para revenda em Cabo Verde. */
  summaryPt: string;
  /** Estimativa de preço novo em CVE. */
  newPriceCve: PriceRangeCve;
  /** Estimativa de preço usado / revenda local em CVE. */
  usedPriceCve: PriceRangeCve;
  /** Probabilidade de originalidade (0 a 100). */
  originalityScore: number;
  /** Estado físico / condição (0 a 100). */
  conditionScore: number;
  /** Resultados do checklist específico da categoria. */
  checks: CheckItemResult[];
  /** Veredicto final com base na regra de multiplicador em CVE. */
  verdict: Verdict;
  /** Explicação curta em Português para o veredicto. */
  verdictReasonPt: string;
  /** Query limpa para pesquisa de preços online. */
  searchQuery: string;
  /** Links pré-preenchidos de 1 toque para validar preços. */
  marketLinks: MarketLinks;
  /** Correspondências visuais na Web via Google Cloud Vision (opcional). */
  visualMatches?: VisualMatches;
}

export interface CostInput {
  /** Preço pedido / pago na moeda selecionada. */
  buyPrice: number;
  currency: CurrencyCode;
  /** Custo extra ou envio já em CVE (opcional, padrão 0). */
  extraCostCve: number;
  /** Taxa USD -> CVE usada no cálculo (padrão 103). */
  usdToCveRate?: number;
  /** Taxa de plataforma em percentagem (padrão 0%). */
  platformFeePercent?: number;
}

export interface ProfitCalculation {
  buyPriceCve: number;
  extraCostCve: number;
  totalCostCve: number;
  /** Valor esperado de revenda usado/local em CVE. */
  expectedResaleCve: number;
  /** Revenda líquida após taxa de plataforma em CVE. */
  netResaleCve: number;
  /** Lucro líquido estimado em CVE. */
  estimatedProfitCve: number;
  /** Rácio netResaleCve / totalCostCve. */
  multiplier: number;
  verdict: Verdict;
}

export type FlipStatus = "guardado" | "comprado" | "vendido" | "passado";

/** Registo persistido no localStorage com miniatura comprimida. */
export interface FlipItem {
  id: string;
  createdAt: string;
  /** Miniatura JPEG em base64 altamente comprimida. */
  thumbnailDataUrl: string;
  category: CategoryId;
  cost: CostInput;
  profit: ProfitCalculation;
  inspection: DeepInspectResult;
  notes?: string;
  status: FlipStatus;
}

export interface AppSettings {
  /** Taxa editável USD -> CVE (padrão: 103). */
  usdToCveRate: number;
  /** Taxa fixa oficial EUR -> CVE (110.265). */
  eurToCveRate: number;
  /** Comissão de plataforma em % (padrão: 0). */
  platformFeePercent: number;
  /** Intervalo de throttling do Varrimento ao Vivo em ms (2500–3000). */
  sweepIntervalMs: number;
}

export const DEFAULT_EUR_TO_CVE = 110.265;
export const DEFAULT_USD_TO_CVE = 103;
export const DEFAULT_PLATFORM_FEE_PERCENT = 0;
export const DEFAULT_SWEEP_INTERVAL_MS = 2800;
