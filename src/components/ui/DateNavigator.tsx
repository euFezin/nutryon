import { ChevronLeft, ChevronRight } from 'lucide-react';
import { isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import type { ISODateString } from '@/domain/types';
import { Button } from './Button';
import styles from './DateNavigator.module.css';

export interface DateNavigatorProps {
  value: ISODateString;
  today: ISODateString;
  onChange: (nextDate: ISODateString) => void;
  navAriaLabel?: string;
  inputAriaLabel?: string;
}

export function DateNavigator({
  value,
  today,
  onChange,
  navAriaLabel = 'Selecionar data',
  inputAriaLabel = 'Data selecionada',
}: DateNavigatorProps) {
  return (
    <div className={styles.dateNav} aria-label={navAriaLabel}>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Dia anterior"
        onClick={() => onChange(shiftISODate(value, -1))}
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </Button>

      <input
        type="date"
        aria-label={inputAriaLabel}
        className={styles.dateInput}
        value={value}
        onChange={(event) => {
          if (isValidISODate(event.target.value)) {
            onChange(event.target.value);
          }
        }}
      />

      <Button
        variant="secondary"
        size="sm"
        aria-label="Próximo dia"
        onClick={() => onChange(shiftISODate(value, 1))}
      >
        <ChevronRight size={16} aria-hidden="true" />
      </Button>

      {value !== today && (
        <Button variant="ghost" size="sm" onClick={() => onChange(today)}>
          Hoje
        </Button>
      )}
    </div>
  );
}
