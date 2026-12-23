import { SlidersHorizontal } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

/** Filtros sempre visíveis em telas largas; no celular ficam recolhidos atrás de um botão. */
export function FilterPanel({ label, activeCount = 0, children }: { label: string; activeCount?: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="filter-panel">
      <button type="button" className="btn filter-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal size={16} aria-hidden="true" /> Filtros{activeCount > 0 && <span className="count">{activeCount}</span>}
      </button>
      <section id={id} className="card filters" data-open={open} aria-label={label}>{children}</section>
    </div>
  );
}
