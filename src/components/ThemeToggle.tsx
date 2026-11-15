import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle({
  showLabel = false,
  className = '',
}: {
  showLabel?: boolean;
  className?: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 min-h-[40px] ${
        showLabel ? 'px-3.5 py-2 text-xs font-medium' : 'w-10 h-10'
      } ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
      )}
      {showLabel && <span>{isDark ? 'Claro' : 'Oscuro'}</span>}
    </button>
  );
}
