import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatBRL } from '../../utils/format';

/** Variáveis CSS (global.css), para os gráficos acompanharem o tema claro/escuro. */
export const COLORS = { income: 'var(--chart-income)', expense: 'var(--chart-expense)', accent: 'var(--c1)', amber: 'var(--c4)', blue: 'var(--c3)', rose: 'var(--c5)', slate: 'var(--c8)' };
const PIE = Array.from({ length: 10 }, (_, i) => `var(--c${i + 1})`);
const money = (v: unknown) => formatBRL(Number(v ?? 0));
const compact = (v: number) => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
export const monthLabel = (ym: string) => { const [y, m] = ym.split('-'); return `${m}/${y.slice(2)}`; };

/** Cartão de gráfico com tabela equivalente (somente leitores de tela), pois o gráfico em si é visual. */
export function ChartCard({ title, children, columns, rows, empty }: { title: string; children: ReactNode; columns: string[]; rows: (string | number)[][]; empty?: boolean }) {
  return (
    <section className="card chart-card" aria-label={title}>
      <h2>{title}</h2>
      {empty ? <p className="muted">Sem dados no período.</p> : <div role="img" aria-label={`Gráfico: ${title}. Os dados estão na tabela a seguir.`}>{children}</div>}
      {/* A tabela fica dentro de um bloco escondido: tabelas ignoram a largura de 1px e alargariam a página. */}
      <div className="sr-only"><table><caption>{title}</caption>
        <thead><tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table></div>
    </section>
  );
}

export function IncomeExpenseChart({ data }: { data: { month: string; income: number; expense: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data.map((d) => ({ ...d, name: monthLabel(d.month) }))}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis tickFormatter={compact} width={48} />
        <Tooltip formatter={money} /><Legend />
        <Bar dataKey="income" name="Receitas" fill={COLORS.income} radius={[3, 3, 0, 0]} />
        <Bar dataKey="expense" name="Despesas" fill={COLORS.expense} radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function LineSeries({ data, name, color = COLORS.accent }: { data: { month: string; value: number }[]; name: string; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data.map((d) => ({ ...d, label: monthLabel(d.month) }))}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" /><YAxis tickFormatter={compact} width={48} />
        <Tooltip formatter={money} />
        <Line type="monotoneX" dataKey="value" name={name} stroke={color} strokeWidth={2} dot={{ r: 3, fill: 'var(--surface)' }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function PieByName({ data }: { data: { name: string; amount: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={data} dataKey="amount" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}>
          {data.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
        </Pie>
        <Tooltip formatter={money} /><Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function HorizontalBars({ data }: { data: { name: string; amount: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(180, data.length * 34 + 30)}>
      <BarChart data={data} layout="vertical" margin={{ left: 16 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" tickFormatter={compact} /><YAxis type="category" dataKey="name" width={120} />
        <Tooltip formatter={money} />
        <Bar dataKey="amount" name="Valor" fill={COLORS.accent} radius={[0, 3, 3, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StackedObligations({ data }: { data: { month: string; debts: number; cards: number; recurring: number; other: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data.map((d) => ({ ...d, name: monthLabel(d.month) }))}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis tickFormatter={compact} width={48} />
        <Tooltip formatter={money} /><Legend />
        <Bar dataKey="debts" name="Dívidas" stackId="a" fill={COLORS.rose} />
        <Bar dataKey="cards" name="Faturas de cartão" stackId="a" fill={COLORS.slate} />
        <Bar dataKey="recurring" name="Recorrentes" stackId="a" fill={COLORS.amber} />
        <Bar dataKey="other" name="Outras contas" stackId="a" fill={COLORS.expense} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SingleBars({ data, name, color = COLORS.blue }: { data: { month: string; value: number }[]; name: string; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data.map((d) => ({ ...d, label: monthLabel(d.month) }))}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" /><YAxis tickFormatter={compact} width={48} />
        <Tooltip formatter={money} /><Bar dataKey="value" name={name} fill={color} radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
