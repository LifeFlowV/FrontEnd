import { Monitor, Moon, Sun } from 'lucide-react';
import { useId } from 'react';
import { useTheme, type ThemeChoice } from '../hooks/useTheme';

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Automático', icon: Monitor },
];

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const name = useId();
  return (
    <fieldset className="theme-switch">
      <legend>Aparência</legend>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <label key={value}>
          <input type="radio" name={name} value={value} checked={theme === value} onChange={() => setTheme(value)} />
          <span><Icon size={16} aria-hidden="true" /> {label}</span>
        </label>
      ))}
    </fieldset>
  );
}
