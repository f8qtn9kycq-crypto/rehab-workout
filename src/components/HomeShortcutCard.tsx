import type { ReactNode } from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../services/i18n';

export const homeEntryRow = 'focus-ring flex min-h-11 items-center gap-2 px-3 py-1.5 font-bold text-calm-800 focus-visible:ring-inset hover:bg-calm-50';
export const homeEntryIcon = 'shrink-0 text-calm-700';

export function SorenessShortcutRow() {
  const { t } = useI18n();
  return (
    <Link to="/logs/body-response" className={homeEntryRow}>
      <MapPin size={18} className={homeEntryIcon} aria-hidden="true" />
      <span className="min-w-0 flex-1">{t('todayEntry.sorenessShortcut')}</span>
      <ChevronRight size={16} className={homeEntryIcon} aria-hidden="true" />
    </Link>
  );
}

export default function HomeShortcutCard({ children }: { children?: ReactNode }) {
  return (
    <div className="divide-y divide-calm-100 rounded-lg border border-calm-100 bg-white" data-testid="home-shortcuts">
      <SorenessShortcutRow />
      {children}
    </div>
  );
}
