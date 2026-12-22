import { InlineError, InlineLoading } from '../../components/ScreenMessage';
import { useAuth } from '../../hooks/useAuth';
import { useNotificationPreference } from '../../hooks/useBrowserNotifications';
import { isNativeApp, testNativeNotification } from '../../mobile/native';
import { useReminderMutations, useReminderSettings } from '../../hooks/useReminders';
import { useToast } from '../../hooks/useToast';
import type { ReminderSettings } from '../../types/reminder';

const groups = [
  { enabled: 'eventsEnabled', days: 'eventDays', label: 'Compromissos' },
  { enabled: 'tasksEnabled', days: 'taskDays', label: 'Tarefas' },
  { enabled: 'billsEnabled', days: 'billDays', label: 'Contas, parcelas e faturas' },
] as const;

const DAY_OPTIONS = [0, 1, 2, 3, 5, 7, 15, 30];
const dayLabel = (d: number) => (d === 0 ? 'No dia' : d === 1 ? '1 dia antes' : `${d} dias antes`);

export function ReminderSettingsPanel() {
  const settings = useReminderSettings();
  const { saveSettings } = useReminderMutations();
  const toast = useToast();
  const { user } = useAuth();
  const notify = useNotificationPreference(user?.id);

  const save = (next: ReminderSettings) =>
    saveSettings.mutate(next, { onError: () => toast.error('Não foi possível salvar a preferência.') });
  // Enquanto salva, mostra o que foi escolhido.
  const current = saveSettings.isPending ? saveSettings.variables : settings.data;

  return (
    <section className="card" aria-labelledby="reminder-settings">
      <h2 id="reminder-settings">Quando avisar</h2>
      {settings.isLoading ? <InlineLoading label="Carregando preferências…" />
        : !current ? <InlineError message="Não foi possível carregar as preferências." onRetry={() => void settings.refetch()} />
        : (
          <ul className="reminder-settings">
            {groups.map((g) => (
              <li key={g.enabled}>
                <label className="check">
                  <input type="checkbox" checked={current[g.enabled]} disabled={saveSettings.isPending}
                    onChange={(e) => save({ ...current, [g.enabled]: e.target.checked })} />
                  {g.label}
                </label>
                <select className="mini-select" aria-label={`Antecedência: ${g.label}`} value={current[g.days]} disabled={!current[g.enabled] || saveSettings.isPending}
                  onChange={(e) => save({ ...current, [g.days]: Number(e.target.value) })}>
                  {[...new Set([...DAY_OPTIONS, current[g.days]])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{dayLabel(d)}</option>)}
                </select>
              </li>
            ))}
          </ul>
        )}

      {isNativeApp() ? (
        <>
          <p className="muted small">No app para Android os avisos chegam como notificações do celular, mesmo com o app fechado: às 9h e uma hora antes do que tem horário. O Android pode atrasar alguns minutos para poupar bateria.</p>
          <button type="button" className="btn" onClick={() => toast.success(testNativeNotification()
            ? 'Aviso de teste agendado. Feche o app: ele chega em cerca de 1 minuto.'
            : 'Permita as notificações na pergunta do Android e toque de novo.')}>
            Testar aviso no celular
          </button>
        </>
      ) : (
        <>
          <label className="check">
            <input type="checkbox" checked={notify.enabled} disabled={notify.permission === 'unsupported'}
              onChange={(e) => void notify.setEnabled(e.target.checked)} />
            Avisar também com notificações deste navegador
          </label>
          <p className="muted small">
            {notify.permission === 'unsupported' ? 'Este navegador não oferece notificações.'
              : notify.permission === 'denied' ? 'As notificações estão bloqueadas. Libere nas configurações do navegador para este site.'
              : 'Funciona enquanto o Tempo e Troco está aberto. Itens com horário avisam de novo uma hora antes.'}
          </p>
        </>
      )}
    </section>
  );
}
