'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '@/lib/api';
import { formatKg, formatPercent } from '@/lib/format';

interface Production {
  production: number;
  efficiency: number;
}
interface SubcategoryItem {
  subcategory: string;
  income: number;
  consumption: number;
}
interface PerformanceItem {
  code: string;
  name: string;
  subcategory: string;
  income: number;
  consumption: number;
  yield: number;
}

const COLORS: Record<string, string> = {
  PEAD: '#2563eb',
  PEBD: '#d97706',
  PP: '#047857',
};

function buildQuery(from: string, to: string) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export default function AnalisisPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const qs = buildQuery(from, to);

  const production = useQuery({
    queryKey: ['production', from, to],
    queryFn: () => apiFetch<Production>(`/dashboard/production${qs}`),
  });
  const bySubcategory = useQuery({
    queryKey: ['by-subcategory', from, to],
    queryFn: () => apiFetch<SubcategoryItem[]>(`/dashboard/by-subcategory${qs}`),
  });
  const performance = useQuery({
    queryKey: ['performance', from, to],
    queryFn: () => apiFetch<PerformanceItem[]>(`/dashboard/performance${qs}`),
  });

  const loading = production.isLoading || bySubcategory.isLoading || performance.isLoading;
  const error = production.error || bySubcategory.error || performance.error;
  const efficiency = production.data?.efficiency ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold">Análisis</h1>
        <div className="flex items-end gap-3">
          <label className="text-sm text-slate-600">
            Desde
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </label>
          <label className="text-sm text-slate-600">
            Hasta
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </label>
          {(from || to) && (
            <button
              onClick={() => {
                setFrom('');
                setTo('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{(error as Error).message}</p>
      )}

      {loading ? (
        <p className="text-slate-500">Cargando...</p>
      ) : (
        <>
          {/* Indicador de eficiencia */}
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Eficiencia del período</h2>
            <p className="mt-2 text-4xl font-bold text-violet-600">{formatPercent(efficiency)}</p>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-violet-600"
                style={{ width: `${Math.min(efficiency, 100)}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-slate-500">
              Consumo de materia prima sobre ingreso. Producción del período:{' '}
              {formatKg(production.data?.production ?? 0)} kg
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Donut de consumo */}
            <div className="rounded-xl bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold">Consumo por subcategoría</h2>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={bySubcategory.data ?? []}
                      dataKey="consumption"
                      nameKey="subcategory"
                      innerRadius="55%"
                      outerRadius="80%"
                      paddingAngle={2}
                      label={(entry) => entry.name}
                    >
                      {(bySubcategory.data ?? []).map((item) => (
                        <Cell key={item.subcategory} fill={COLORS[item.subcategory] ?? '#64748b'} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => `${formatKg(Number(v))} kg`} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Barras agrupadas */}
            <div className="rounded-xl bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold">Ingreso vs. consumo por subcategoría</h2>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bySubcategory.data ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="subcategory" />
                    <YAxis tickFormatter={(v) => formatKg(v as number)} width={80} />
                    <Tooltip formatter={(v) => `${formatKg(Number(v))} kg`} />
                    <Legend />
                    <Bar dataKey="income" name="Ingreso" fill="#2563eb" />
                    <Bar dataKey="consumption" name="Consumo" fill="#d97706" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Tabla de rendimiento */}
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-semibold">Rendimiento por material (top 10 por ingreso)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Código</th>
                    <th className="py-2 pr-4">Material</th>
                    <th className="py-2 pr-4">Subcategoría</th>
                    <th className="py-2 pr-4 text-right">Ingreso (kg)</th>
                    <th className="py-2 pr-4 text-right">Consumo (kg)</th>
                    <th className="py-2 text-right">Rendimiento</th>
                  </tr>
                </thead>
                <tbody>
                  {(performance.data ?? []).map((row) => (
                    <tr key={`${row.code}-${row.subcategory}`} className="border-b border-slate-100">
                      <td className="py-2 pr-4">{row.code}</td>
                      <td className="py-2 pr-4">{row.name}</td>
                      <td className="py-2 pr-4">{row.subcategory}</td>
                      <td className="py-2 pr-4 text-right">{formatKg(row.income)}</td>
                      <td className="py-2 pr-4 text-right">{formatKg(row.consumption)}</td>
                      <td className="py-2 text-right font-medium">{formatPercent(row.yield)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}