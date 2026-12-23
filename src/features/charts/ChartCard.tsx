import type { ReactNode } from 'react';

/* Separado dos gráficos para a tela não precisar baixar a biblioteca deles antes de aparecer. */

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
