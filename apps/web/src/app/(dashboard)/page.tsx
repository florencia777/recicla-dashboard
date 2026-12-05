'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '@/lib/api';
import { formatKg, formatPercent } from '@/lib/format';

interface Stock {
  MP: number;
  SEMI: number;
  PT: number;
}
interface Production {
  production: number;
  efficiency: number;
}
interface EvolutionPoint {
  date: string;
  MP: number;
  SEMI: number;
  PT: number;
}

function buildQuery(from: string, to: string) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function KpiCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold" style={{ color }}>
        {value}
      </p>
    </div>
  );
}

export default function VistaGeneralPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const qs = buildQuery(from, to);

  const stock = useQuery({
    queryKey: ['stock', from, to],
    queryFn: () => apiFetch<Stock>(`/dashboard/stock${qs}`),
  });
  const production = useQuery({
    queryKey: ['production', from, to],
    queryFn: () => apiFetch<Production>(`/dashboard/production${qs}`),
  });
  const evolution = useQuery({
    queryKey: ['evolution', from, to],
    queryFn: () => apiFetch<EvolutionPoint[]>(`/dashboard/evolution${qs}`),
  });

  const loading = stock.isLoading || production.isLoading || evolution.isLoading;
  const error = stock.error || production.error || evolution.error;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold">Vista General</h1>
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
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {(error as Error).message}
        </p>
      )}

      {loading ? (
        <p className="text-slate-500">Cargando...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard label="Stock MP (kg)" value={formatKg(stock.data?.MP ?? 0)} color="#2563eb" />
            <KpiCard label="Stock SEMI (kg)" value={formatKg(stock.data?.SEMI ?? 0)} color="#d97706" />
            <KpiCard label="Stock PT (kg)" value={formatKg(stock.data?.PT ?? 0)} color="#047857" />
            <KpiCard
              label="Producción del período (kg)"
              value={formatKg(production.data?.production ?? 0)}
              color="#0f172a"
            />
            <KpiCard
              label="Eficiencia"
              value={formatPercent(production.data?.efficiency ?? 0)}
              color="#7c3aed"
            />
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-semibold">Evolución del stock</h2>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={evolution.data ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tickFormatter={formatDate} minTickGap={40} />
                  <YAxis tickFormatter={(v) => formatKg(v as number)} width={80} />
                  <Tooltip
                    labelFormatter={(l) => formatDate(String(l))}
                    formatter={(v) => `${formatKg(Number(v))} kg`}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="MP" name="Materia prima" stroke="#2563eb" dot={false} />
                  <Line type="monotone" dataKey="SEMI" name="Semielaborados" stroke="#d97706" dot={false} />
                  <Line type="monotone" dataKey="PT" name="Producto terminado" stroke="#047857" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}