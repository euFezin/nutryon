import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  buttonClassName,
  ConfirmInline,
  DateNavigator,
  Modal,
  ToastProvider,
  useToast,
} from '@/components/ui';

describe('Primitivos compartilhados da Onda 1 (Modal, DateNavigator e buttonClassName)', () => {
  it('Modal aplica acessibilidade, trava e restaura scroll do body e fecha por Escape ou backdrop', () => {
    const onClose = vi.fn();
    document.body.style.overflow = '';

    const { unmount } = render(
      <Modal
        title="Salvar modelo"
        subtitle="Confirme o nome da refeição salva"
        size="sm"
        mobileMode="sheet"
        closeLabel="Fechar janela de modelo"
        onClose={onClose}
      >
        <p>Conteúdo interno do modal</p>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Salvar modelo' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Confirme o nome da refeição salva')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    // Clique interno não deve fechar
    fireEvent.click(screen.getByText('Conteúdo interno do modal'));
    expect(onClose).not.toHaveBeenCalled();

    // Clique no backdrop fecha
    fireEvent.click(dialog.parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Tecla Escape fecha
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);

    // Botão fechar fecha
    fireEvent.click(screen.getByRole('button', { name: 'Fechar janela de modelo' }));
    expect(onClose).toHaveBeenCalledTimes(3);

    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('Modal respeita closeOnEscape=false quando o conteúdo gerencia subestados internos', () => {
    const onClose = vi.fn();

    render(
      <Modal title="Seleção" closeOnEscape={false} onClose={onClose}>
        <span>Lista</span>
      </Modal>,
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('DateNavigator avança, retrocede, altera diretamente e exibe botão Hoje apenas em datas diferentes', () => {
    const onChange = vi.fn();

    const { rerender } = render(
      <DateNavigator
        value="2026-12-08"
        today="2026-12-08"
        onChange={onChange}
        navAriaLabel="Selecionar data do rastreador"
        inputAriaLabel="Data selecionada"
      />,
    );

    expect(screen.queryByRole('button', { name: 'Hoje' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dia anterior' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-07');

    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-09');

    fireEvent.change(screen.getByLabelText('Data selecionada'), {
      target: { value: '2026-12-01' },
    });
    expect(onChange).toHaveBeenLastCalledWith('2026-12-01');

    // Quando value !== today, botão Hoje deve aparecer e restaurar today
    rerender(
      <DateNavigator
        value="2026-12-01"
        today="2026-12-08"
        onChange={onChange}
        navAriaLabel="Selecionar data do rastreador"
        inputAriaLabel="Data selecionada"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-08');
  });

  it('buttonClassName compõe variantes e tamanhos de forma consistente', () => {
    const classes = buttonClassName({ variant: 'secondary', size: 'lg', fullWidth: true });
    expect(classes.length).toBeGreaterThan(0);
    expect(classes.split(/\s+/).length).toBeGreaterThanOrEqual(4);
  });

  it('ConfirmInline protege ações destrutivas em 2 cliques, suporta Cancelar e Escape', () => {
    const onConfirm = vi.fn();

    render(
      <ConfirmInline
        triggerLabel="Excluir medição"
        triggerContent="Excluir"
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Excluir medição' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('Excluir?')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Excluir?')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir medição' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('ToastProvider exibe notificação acessível, executa ação Desfazer e permite fechamento', () => {
    const onUndo = vi.fn();

    function DemoTrigger() {
      const { showToast } = useToast();
      return (
        <button
          type="button"
          onClick={() =>
            showToast({
              message: 'Item removido.',
              tone: 'warning',
              action: { label: 'Desfazer', onClick: onUndo },
            })
          }
        >
          Disparar toast
        </button>
      );
    }

    render(
      <ToastProvider>
        <DemoTrigger />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Disparar toast' }));
    expect(screen.getByRole('status')).toHaveTextContent('Item removido.');

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
