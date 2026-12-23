import { useState, type FormEvent } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  QuickSleepModal,
  QuickStepsModal,
  QuickWeightModal,
} from '@/components/habits/QuickHabitModals';

describe('QuickHabitModals (v1.29.0 — Etapa 3)', () => {
  it('QuickWeightModal exibe meta centralizada, ajusta ±0,1 kg via stepper e remove observação e link externo', () => {
    const onSubmit = vi.fn((e: FormEvent<HTMLFormElement>) => e.preventDefault());

    function Harness() {
      const [weightInput, setWeightInput] = useState('82.4');
      return (
        <QuickWeightModal
          currentWeightKg={82.4}
          targetWeightKg={78}
          weightInput={weightInput}
          onWeightInputChange={setWeightInput}
          onSubmit={onSubmit}
          onClose={vi.fn()}
          saving={false}
          error={null}
        />
      );
    }

    render(<Harness />);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Peso' })).toBeInTheDocument();
    expect(within(dialog).getByText('Meta: 78,0 kg')).toBeInTheDocument();

    const input = within(dialog).getByLabelText('Peso') as HTMLInputElement;
    expect(input.value).toBe('82.4');

    fireEvent.click(screen.getByRole('button', { name: 'Aumentar 0,1 kg' }));
    expect(input.value).toBe('82.5');

    fireEvent.click(screen.getByRole('button', { name: 'Diminuir 0,1 kg' }));
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir 0,1 kg' }));
    expect(input.value).toBe('82.3');

    expect(screen.queryByLabelText(/Observação/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Ver evolução completa/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Último peso/i)).not.toBeInTheDocument();
  });

  it('QuickSleepModal exibe números grandes de horas e minutos acima dos atalhos sem caixas extras ou link', () => {
    render(
      <QuickSleepModal
        sleepHours={7.5}
        sleepTargetHours={8}
        onSaveSleep={vi.fn(async () => undefined)}
        onClose={vi.fn()}
        saving={false}
        error={null}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Sono' })).toBeInTheDocument();
    expect(screen.getByText('Meta: 8h')).toBeInTheDocument();

    const hoursInput = screen.getByLabelText('Horas') as HTMLInputElement;
    const minutesInput = screen.getByLabelText('Minutos') as HTMLInputElement;
    expect(hoursInput.value).toBe('7');
    expect(minutesInput.value).toBe('30');

    const shortcutsGroup = screen.getByRole('group', { name: 'Atalhos de sono' });
    // Números de entrada aparecem antes do grupo de atalhos no DOM
    expect(
      Boolean(hoursInput.compareDocumentPosition(shortcutsGroup) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);

    expect(screen.queryByText(/Registro atual/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Duração exata/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Abrir página de Hábitos/i)).not.toBeInTheDocument();
  });

  it('QuickStepsModal ajusta ±500 passos via stepper e posiciona atalhos abaixo do bloco principal', () => {
    const onQuickDelta = vi.fn(async () => undefined);

    function Harness() {
      const [stepsInput, setStepsInput] = useState('2500');
      return (
        <QuickStepsModal
          steps={2500}
          stepsTarget={8000}
          stepsInput={stepsInput}
          onStepsInputChange={setStepsInput}
          onQuickDelta={onQuickDelta}
          onSubmit={(e) => e.preventDefault()}
          onClose={vi.fn()}
          saving={false}
          error={null}
        />
      );
    }

    render(<Harness />);

    expect(screen.getByRole('heading', { name: 'Passos' })).toBeInTheDocument();
    expect(screen.getByText('Meta: 8.000')).toBeInTheDocument();
    expect(screen.getByText('2.500 passos')).toBeInTheDocument();

    const input = screen.getByLabelText('Total de passos') as HTMLInputElement;
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar 500 passos' }));
    expect(input.value).toBe('3000');

    fireEvent.click(screen.getByRole('button', { name: 'Diminuir 500 passos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir 500 passos' }));
    expect(input.value).toBe('2000');

    const shortcutsGroup = screen.getByRole('group', { name: 'Atalhos de passos' });
    expect(
      Boolean(input.compareDocumentPosition(shortcutsGroup) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);

    expect(screen.queryByText(/Total atual/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Abrir página de Hábitos/i)).not.toBeInTheDocument();
  });
});
