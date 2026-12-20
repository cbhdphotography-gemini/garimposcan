"use client";

import { useMemo, useState } from "react";
import {
  computeFlipSummary,
  formatCve,
  type StoredFlipItem,
} from "@/lib/storage";

export type HistoryFilter =
  | "todos"
  | "comprar"
  | "talvez"
  | "passar"
  | "comprado"
  | "vendido";

interface HistoryDrawerProps {
  items: StoredFlipItem[];
  onMarkBought: (id: string) => void;
  onMarkSold: (id: string, soldPriceCve: number) => void;
  onDelete: (id: string) => void;
  onClearAll?: () => void;
}

const FILTERS: { id: HistoryFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "comprar", label: "Comprar" },
  { id: "talvez", label: "Talvez" },
  { id: "passar", label: "Passar" },
  { id: "comprado", label: "Comprado" },
  { id: "vendido", label: "Vendido" },
];

export function HistoryDrawer({
  items,
  onMarkBought,
  onMarkSold,
  onDelete,
  onClearAll,
}: HistoryDrawerProps) {
  const [filter, setFilter] = useState<HistoryFilter>("todos");
  const [sellingId, setSellingId] = useState<string | null>(null);
  const [soldPriceInput, setSoldPriceInput] = useState<string>("");

  const summary = useMemo(() => computeFlipSummary(items), [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      switch (filter) {
        case "comprar":
          return item.profit.verdict === "COMPRAR";
        case "talvez":
          return item.profit.verdict === "TALVEZ";
        case "passar":
          return item.profit.verdict === "PASSAR";
        case "comprado":
          return item.status === "comprado";
        case "vendido":
          return item.status === "vendido";
        default:
          return true;
      }
    });
  }, [items, filter]);

  const openSellInput = (item: StoredFlipItem) => {
    setSellingId(item.id);
    const defaultPrice = item.soldPriceCve ?? item.profit.expectedResaleCve ?? 0;
    setSoldPriceInput(defaultPrice > 0 ? String(Math.round(defaultPrice)) : "");
  };

  const confirmSell = (id: string) => {
    const parsed = parseFloat(soldPriceInput);
    const safeSold = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0;
    onMarkSold(id, safeSold);
    setSellingId(null);
    setSoldPriceInput("");
  };

  return (
    <section
      className="space-y-4"
      aria-label="Histórico e Registo de Garimpo"
    >
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">
            Histórico (Registo de Garimpo)
          </h2>
          <p className="text-xs text-zinc-400">
            {items.length} {items.length === 1 ? "artigo guardado" : "artigos guardados"} localmente
          </p>
        </div>
        {onClearAll && items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="min-h-11 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
          >
            Limpar tudo
          </button>
        )}
      </div>

      {/* Barra de Resumo em CVE */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-3">
          <p className="text-[11px] font-medium text-zinc-400">Total Gasto</p>
          <p className="mt-0.5 text-sm font-bold text-white">
            {formatCve(summary.totalGastoCve)}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-3">
          <p className="text-[11px] font-medium text-zinc-400">Valor em Stock</p>
          <p className="mt-0.5 text-sm font-bold text-amber-300">
            {formatCve(summary.valorEmStockCve)}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-3">
          <p className="text-[11px] font-medium text-zinc-400">Lucro Realizado</p>
          <p
            className={`mt-0.5 text-sm font-bold ${
              summary.lucroRealizadoCve >= 0 ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {summary.lucroRealizadoCve >= 0 ? "+" : ""}
            {formatCve(summary.lucroRealizadoCve)}
          </p>
        </div>
      </div>

      {/* Filtros horizontais roláveis com uma mão */}
      <div
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
        role="tablist"
        aria-label="Filtrar registos"
      >
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.id)}
              className={`min-h-11 shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition ${
                active
                  ? "border-amber-400 bg-amber-400/20 text-amber-200"
                  : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Lista de Cartões */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-6 text-center">
          <p className="text-sm font-medium text-zinc-300">
            Nenhum artigo neste filtro.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Guarda uma inspeção ou altera o filtro para ver outros registos.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredItems.map((item) => {
            const verdictBadge =
              item.profit.verdict === "COMPRAR"
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                : item.profit.verdict === "TALVEZ"
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-rose-500/20 text-rose-300 border-rose-500/40";

            const statusLabel =
              item.status === "comprado"
                ? "Comprado"
                : item.status === "vendido"
                  ? "Vendido"
                  : item.status === "passado"
                    ? "Passado"
                    : "Guardado";

            const actualProfit =
              item.status === "vendido"
                ? (item.soldPriceCve ?? item.profit.expectedResaleCve) -
                  item.profit.totalCostCve
                : item.profit.estimatedProfitCve;

            return (
              <li
                key={item.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3 space-y-3"
              >
                <div className="flex gap-3">
                  {item.thumbnailDataUrl ? (
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.inspection.itemName}
                      className="h-16 w-16 shrink-0 rounded-xl border border-zinc-800 object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-[10px] font-medium text-zinc-500">
                      Sem foto
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-white">
                        {item.inspection.itemName}
                      </h3>
                      <span
                        className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${verdictBadge}`}
                      >
                        {item.profit.verdict}
                      </span>
                    </div>

                    <p className="truncate text-xs text-zinc-400">
                      {item.inspection.brand || "Marca n/d"} · {statusLabel}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="text-zinc-300">
                        Custo:{" "}
                        <strong className="text-white">
                          {formatCve(item.profit.totalCostCve)}
                        </strong>
                      </span>
                      <span
                        className={
                          actualProfit >= 0
                            ? "font-semibold text-emerald-300"
                            : "font-semibold text-rose-300"
                        }
                      >
                        {item.status === "vendido" ? "Lucro Real: " : "Lucro Est.: "}
                        {actualProfit >= 0 ? "+" : ""}
                        {formatCve(actualProfit)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Input rápido do preço real de venda */}
                {sellingId === item.id && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-zinc-950/90 p-2">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      value={soldPriceInput}
                      onChange={(e) => setSoldPriceInput(e.target.value)}
                      placeholder="Preço vendido (CVE)"
                      className="min-h-11 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => confirmSell(item.id)}
                      className="min-h-11 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setSellingId(null)}
                      className="min-h-11 rounded-lg border border-zinc-700 px-2.5 text-xs text-zinc-300"
                    >
                      Cancelar
                    </button>
                  </div>
                )}

                {/* Ações de 1 toque */}
                <div className="flex items-center gap-2">
                  {item.status !== "comprado" && item.status !== "vendido" && (
                    <button
                      type="button"
                      onClick={() => onMarkBought(item.id)}
                      className="min-h-11 flex-1 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-400/25"
                    >
                      Marcar Comprado
                    </button>
                  )}

                  {item.status !== "vendido" && (
                    <button
                      type="button"
                      onClick={() => openSellInput(item)}
                      className="min-h-11 flex-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      Marcar Vendido
                    </button>
                  )}

                  {item.status === "vendido" && (
                    <div className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2.5 text-xs text-zinc-300">
                      Vendido por{" "}
                      <strong className="text-emerald-300">
                        {formatCve(item.soldPriceCve ?? item.profit.expectedResaleCve)}
                      </strong>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={`Apagar ${item.inspection.itemName}`}
                    className="min-h-11 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs font-medium text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/10"
                  >
                    Apagar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
