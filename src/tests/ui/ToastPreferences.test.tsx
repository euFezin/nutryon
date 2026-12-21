import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from '@/components/ui';
import type { ToastDuration } from '@/domain/types';

function ToastHarness() {
  const { showToast } = useToast();
  return (
    <div>
      <button
        type="button"
        onClick={() => showToast({ message: 'Salvo com sucesso', tone: 'success' })}
      >
        Sucesso
      </button>
      <button
        type="button"
        onClick={() =>
          showToast({
            message: 'Item adicionado',
            tone: 'success',
            action: { label: 'Desfazer', onClick: () => undefined },
          })
        }
      >
        Com ação
      </button>
      <button
        type="button"
        onClick={() => showToast({ message: 'Falha crítica', tone: 'error' })}
      >
        Erro
      </button>
    </div>
  );
}

describe('ToastProvider com duração configurável (v1.22.0)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function renderWithDuration(duration: ToastDuration) {
    return render(
      <ToastProvider toastDuration={duration}>
        <ToastHarness />
      </ToastProvider>,
    );
  }

  it('em modo off oculta toasts de sucesso e com ação, mas mantém toasts de erro', () => {
    renderWithDuration('off');

    fireEvent.click(screen.getByRole('button', { name: 'Sucesso' }));
    expect(screen.queryByText('Salvo com sucesso')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Com ação' }));
    expect(screen.queryByText('Item adicionado')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Erro' }));
    expect(screen.getByText('Falha crítica')).toBeInTheDocument();
  });

  it('respeita duração escolhida (3s) e soma +1,5s quando há botão de ação', () => {
    vi.useFakeTimers();
    renderWithDuration('3s');

    fireEvent.click(screen.getByRole('button', { name: 'Sucesso' }));
    expect(screen.getByText('Salvo com sucesso')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2900);
    });
    expect(screen.getByText('Salvo com sucesso')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByText('Salvo com sucesso')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Com ação' }));
    expect(screen.getByText('Item adicionado')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4400);
    });
    expect(screen.getByText('Item adicionado')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByText('Item adicionado')).not.toBeInTheDocument();
  });
});
