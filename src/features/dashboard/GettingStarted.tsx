import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface Step { done: boolean; title: string; text: string; to: string; action: string }

/** Guia de início: aparece enquanto a conta é nova, no lugar de um painel cheio de zeros. */
export function GettingStarted({ steps }: { steps: Step[] }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <section className="card getting-started" aria-labelledby="start-title">
      <div className="card-head"><h2 id="start-title">Comece por aqui</h2><span className="muted small">{done} de {steps.length} feitos</span></div>
      <ol>
        {steps.map((step) => (
          <li key={step.title} data-done={step.done}>
            <span className="step-mark" aria-hidden="true">{step.done && <Check size={14} />}</span>
            <span className="step-text"><strong>{step.title}</strong><span className="muted small">{step.done ? 'Feito' : step.text}</span></span>
            {!step.done && <Link className="btn btn-sm" to={step.to}>{step.action}</Link>}
          </li>
        ))}
      </ol>
    </section>
  );
}
