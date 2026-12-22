import { ChevronLeft, ChevronRight } from 'lucide-react';
import { currentMonth, formatMonth, shiftMonth } from '../utils/format';

/** Troca de mês com setas; o nome do mês aparece por extenso em qualquer navegador. */
export function MonthSwitcher({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const isCurrent = month === currentMonth();
  return (
    <div className="month-switch" role="group" aria-label="Mês de referência">
      <button type="button" className="icon-btn" aria-label="Mês anterior" onClick={() => onChange(shiftMonth(month, -1))}><ChevronLeft size={18} /></button>
      <span aria-live="polite">{formatMonth(month)}</span>
      <button type="button" className="icon-btn" aria-label="Próximo mês" onClick={() => onChange(shiftMonth(month, 1))}><ChevronRight size={18} /></button>
      {!isCurrent && <button type="button" className="btn btn-sm" onClick={() => onChange(currentMonth())}>Mês atual</button>}
    </div>
  );
}
