"use client";

import { useState, useMemo } from "react";
import { Download, Plus, X, FileSpreadsheet, AlertCircle } from "lucide-react";
import * as XLSX from "xlsx";
import {
  insuranceCompanies,
  comparisonAttributes,
  categoryOrder,
  type InsurancePlan,
  type InsuranceCompany,
} from "@/lib/insurance-data";

interface Selection {
  companyId: string;
  planId: string;
}

interface ResolvedSelection {
  company: InsuranceCompany;
  plan: InsurancePlan;
}

const SLOT_LABELS = ["第一間", "第二間", "第三間"];

export default function InsuranceComparisonPage() {
  const [selections, setSelections] = useState<Array<Partial<Selection>>>([{}, {}]);

  const resolvedSelections = useMemo<Array<ResolvedSelection | null>>(
    () =>
      selections.map((sel) => {
        if (!sel.companyId || !sel.planId) return null;
        const company = insuranceCompanies.find((c) => c.id === sel.companyId);
        if (!company) return null;
        const plan = company.plans.find((p) => p.id === sel.planId);
        if (!plan) return null;
        return { company, plan };
      }),
    [selections]
  );

  const readyCount = resolvedSelections.filter(Boolean).length;
  const canCompare = readyCount >= 2;

  function updateCompany(idx: number, companyId: string) {
    setSelections((prev) => {
      const next = [...prev];
      next[idx] = { companyId, planId: "" };
      return next;
    });
  }

  function updatePlan(idx: number, planId: string) {
    setSelections((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], planId };
      return next;
    });
  }

  function clearSlot(idx: number) {
    setSelections((prev) => {
      const next = [...prev];
      next[idx] = {};
      return next;
    });
  }

  function addThird() {
    setSelections((prev) => [...prev, {}]);
  }

  function removeThird() {
    setSelections((prev) => prev.slice(0, 2));
  }

  function generateExcel() {
    const ready = resolvedSelections.filter(Boolean) as ResolvedSelection[];
    if (ready.length < 2) return;

    const wb = XLSX.utils.book_new();
    const rows: (string | number)[][] = [];

    // Title row
    rows.push(["醫療保險計劃比較表", ...ready.map((r) => `${r.company.name}\n${r.plan.name}`)]);
    rows.push(["資料更新日期：" + new Date().toLocaleDateString("zh-HK"), ...ready.map(() => "")]);
    rows.push([]);

    for (const category of categoryOrder) {
      const attrs = comparisonAttributes.filter((a) => a.category === category);
      // Category header
      rows.push([`【${category}】`, ...ready.map(() => "")]);
      for (const attr of attrs) {
        rows.push([attr.label, ...ready.map((r) => r.plan.attributes[attr.key] ?? "—")]);
      }
      rows.push([]);
    }

    // Disclaimer
    rows.push(["⚠️ 免責聲明：以上資料僅供參考，實際保障條款以各保險公司官方文件為準，請向保險顧問查詢最新資料。", ...ready.map(() => "")]);

    const ws = XLSX.utils.aoa_to_sheet(rows);

    // Column widths
    const colWidths = [{ wch: 28 }, ...ready.map(() => ({ wch: 45 }))];
    ws["!cols"] = colWidths;

    // Style helpers — xlsx community edition supports limited styles via cell objects
    const totalCols = 1 + ready.length;
    let rowIdx = 0;

    // Title row style
    for (let c = 0; c < totalCols; c++) {
      const cellRef = XLSX.utils.encode_cell({ r: rowIdx, c });
      if (!ws[cellRef]) continue;
      ws[cellRef].s = {
        font: { bold: true, sz: 14, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "1e3a5f" } },
        alignment: { wrapText: true, vertical: "center", horizontal: c === 0 ? "left" : "center" },
      };
    }
    rowIdx++;

    // Date row
    for (let c = 0; c < totalCols; c++) {
      const cellRef = XLSX.utils.encode_cell({ r: rowIdx, c });
      if (!ws[cellRef]) continue;
      ws[cellRef].s = {
        font: { italic: true, color: { rgb: "666666" }, sz: 9 },
        fill: { fgColor: { rgb: "f8f9fa" } },
      };
    }
    rowIdx++; // blank row
    rowIdx++;

    for (const category of categoryOrder) {
      const attrs = comparisonAttributes.filter((a) => a.category === category);

      // Category header row
      for (let c = 0; c < totalCols; c++) {
        const cellRef = XLSX.utils.encode_cell({ r: rowIdx, c });
        if (!ws[cellRef]) ws[cellRef] = { t: "s", v: "" };
        ws[cellRef].s = {
          font: { bold: true, color: { rgb: "FFFFFF" }, sz: 11 },
          fill: { fgColor: { rgb: "2563eb" } },
          alignment: { horizontal: "left", vertical: "center" },
        };
      }
      rowIdx++;

      // Data rows
      for (let ai = 0; ai < attrs.length; ai++) {
        const isEven = ai % 2 === 0;
        for (let c = 0; c < totalCols; c++) {
          const cellRef = XLSX.utils.encode_cell({ r: rowIdx, c });
          if (!ws[cellRef]) continue;
          ws[cellRef].s = {
            font: { sz: 10 },
            fill: { fgColor: { rgb: isEven ? "EFF6FF" : "FFFFFF" } },
            alignment: { wrapText: true, vertical: "top", horizontal: c === 0 ? "left" : "left" },
            border: {
              bottom: { style: "thin", color: { rgb: "DBEAFE" } },
              right: { style: "thin", color: { rgb: "DBEAFE" } },
            },
          };
          if (c === 0) {
            ws[cellRef].s.font = { ...ws[cellRef].s.font, bold: true, color: { rgb: "1e40af" } };
          }
        }
        rowIdx++;
      }
      rowIdx++; // blank row
    }

    // Disclaimer row
    for (let c = 0; c < totalCols; c++) {
      const cellRef = XLSX.utils.encode_cell({ r: rowIdx, c });
      if (!ws[cellRef]) continue;
      ws[cellRef].s = {
        font: { italic: true, sz: 9, color: { rgb: "888888" } },
        alignment: { wrapText: true },
      };
    }

    // Merge title cell across all columns for the disclaimer
    if (!ws["!merges"]) ws["!merges"] = [];
    ws["!merges"].push({ s: { r: rowIdx, c: 0 }, e: { r: rowIdx, c: totalCols - 1 } });

    // Row heights
    ws["!rows"] = [{ hpt: 36 }, { hpt: 16 }, { hpt: 4 }];

    XLSX.utils.book_append_sheet(wb, ws, "醫療保險比較");
    XLSX.writeFile(wb, "醫療保險比較.xlsx");
  }

  const attrsByCategory = useMemo(
    () =>
      Object.fromEntries(
        categoryOrder.map((cat) => [cat, comparisonAttributes.filter((a) => a.category === cat)])
      ),
    []
  );

  const activePlanIds = new Set(selections.map((s) => s.planId).filter(Boolean));

  return (
    <div className="flex-1 overflow-auto bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-5 sticky top-0 z-20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="text-brand-500" size={24} />
            <div>
              <h1 className="text-xl font-bold text-slate-800">醫療保險比較工具</h1>
              <p className="text-xs text-slate-400 mt-0.5">比較香港主要醫療保險計劃，並匯出 Excel 報告</p>
            </div>
          </div>
          <button
            onClick={generateExcel}
            disabled={!canCompare}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
              disabled:opacity-40 disabled:cursor-not-allowed
              bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
          >
            <Download size={16} />
            下載 Excel 比較表
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Selection cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {selections.map((sel, idx) => {
            const company = insuranceCompanies.find((c) => c.id === sel.companyId);
            const availablePlans = company
              ? company.plans.filter(
                  (p) => p.id === sel.planId || !activePlanIds.has(p.id)
                )
              : [];

            return (
              <div
                key={idx}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
              >
                {/* Card header */}
                <div
                  className="flex items-center justify-between px-4 py-3 text-white text-sm font-semibold"
                  style={{ backgroundColor: company?.color ?? "#4f6ef7" }}
                >
                  <span>{SLOT_LABELS[idx]}保險公司</span>
                  <div className="flex items-center gap-2">
                    {sel.companyId && (
                      <button
                        onClick={() => clearSlot(idx)}
                        className="hover:bg-white/20 rounded p-0.5 transition-colors"
                        title="清除選擇"
                      >
                        <X size={14} />
                      </button>
                    )}
                    {idx === 2 && (
                      <button
                        onClick={removeThird}
                        className="hover:bg-white/20 rounded p-0.5 transition-colors"
                        title="移除第三間"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Selectors */}
                <div className="p-4 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">選擇保險公司</label>
                    <select
                      value={sel.companyId ?? ""}
                      onChange={(e) => updateCompany(idx, e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2
                        bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                    >
                      <option value="">— 請選擇保險公司 —</option>
                      {insuranceCompanies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">選擇醫療計劃</label>
                    <select
                      value={sel.planId ?? ""}
                      onChange={(e) => updatePlan(idx, e.target.value)}
                      disabled={!sel.companyId}
                      className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2
                        bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent
                        disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="">— 請選擇計劃 —</option>
                      {availablePlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {sel.companyId && sel.planId && (
                    <div className="text-xs text-emerald-600 font-medium flex items-center gap-1 pt-1">
                      <span className="w-2 h-2 bg-emerald-500 rounded-full inline-block" />
                      已選擇，將納入比較
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Add third slot */}
          {selections.length === 2 && (
            <button
              onClick={addThird}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed
                border-slate-300 hover:border-brand-400 hover:bg-brand-50 transition-colors
                min-h-[140px] text-slate-400 hover:text-brand-500"
            >
              <Plus size={20} />
              <span className="text-sm font-medium">加入第三間保險公司</span>
            </button>
          )}
        </div>

        {/* Info banner when not enough selections */}
        {!canCompare && (
          <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-sm text-blue-700">
            <AlertCircle size={16} className="flex-shrink-0" />
            <span>請選擇至少兩間保險公司及其計劃，以開始比較。</span>
          </div>
        )}

        {/* Comparison table */}
        {canCompare && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-slate-800 text-white text-left px-4 py-3 font-semibold min-w-[180px] border-r border-slate-700">
                      比較項目
                    </th>
                    {resolvedSelections.map((res, idx) =>
                      res ? (
                        <th
                          key={idx}
                          className="text-white text-center px-4 py-3 font-semibold min-w-[200px] border-r border-white/20"
                          style={{ backgroundColor: res.company.color }}
                        >
                          <div className="text-xs font-normal opacity-80">{res.company.name}</div>
                          <div className="text-sm">{res.plan.name}</div>
                        </th>
                      ) : null
                    )}
                  </tr>
                </thead>
                <tbody>
                  {categoryOrder.map((category) => (
                    <>
                      {/* Category row */}
                      <tr key={`cat-${category}`} className="bg-blue-600">
                        <td
                          colSpan={1 + (resolvedSelections.filter(Boolean).length)}
                          className="px-4 py-2 font-bold text-white text-xs tracking-wide"
                        >
                          {category}
                        </td>
                      </tr>

                      {/* Attribute rows */}
                      {attrsByCategory[category].map((attr, attrIdx) => {
                        const values = resolvedSelections
                          .filter(Boolean)
                          .map((r) => r!.plan.attributes[attr.key] ?? "—");

                        const allSame = values.every((v) => v === values[0]);

                        return (
                          <tr
                            key={attr.key}
                            className={attrIdx % 2 === 0 ? "bg-blue-50/40" : "bg-white"}
                          >
                            <td className="sticky left-0 z-10 px-4 py-3 font-semibold text-blue-900 border-r border-slate-100 text-xs leading-snug"
                              style={{ backgroundColor: attrIdx % 2 === 0 ? "#eff6ff" : "#ffffff" }}>
                              {attr.label}
                            </td>
                            {resolvedSelections.map((res, idx) =>
                              res ? (
                                <td
                                  key={idx}
                                  className={`px-4 py-3 text-xs leading-relaxed border-r border-slate-100 align-top
                                    ${!allSame ? "text-amber-900 bg-amber-50" : "text-slate-700"}`}
                                >
                                  {res.plan.attributes[attr.key] ?? "—"}
                                </td>
                              ) : null
                            )}
                          </tr>
                        );
                      })}
                    </>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 px-4 py-3 border-t border-slate-100 bg-slate-50 text-xs text-slate-500">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-amber-100 border border-amber-300 inline-block" />
                <span>計劃間存在差異的項目</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-blue-50 border border-slate-200 inline-block" />
                <span>計劃間一致的項目</span>
              </div>
              <span className="ml-auto">資料僅供參考，請向保險顧問查詢最新條款</span>
            </div>
          </div>
        )}

        {/* Bottom download button */}
        {canCompare && (
          <div className="flex justify-center pb-4">
            <button
              onClick={generateExcel}
              className="flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold
                bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-colors"
            >
              <Download size={18} />
              下載 Excel 比較表（可編輯）
            </button>
          </div>
        )}

        {/* Disclaimer */}
        <p className="text-xs text-slate-400 text-center pb-2">
          ⚠️ 以上保險資料僅供參考，保障範圍及保費視乎投保人年齡、健康狀況及所選計劃而有所不同。
          實際條款及保障詳情以各保險公司官方文件為準。
        </p>
      </div>
    </div>
  );
}
