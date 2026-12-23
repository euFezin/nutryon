import { useEffect, useState, type ReactNode } from 'react';
import { Button } from './Button';
import styles from './ConfirmInline.module.css';

export interface ConfirmInlineProps {
  /** Rótulo acessível do botão inicial de disparo (ex.: "Excluir modelo Café padrão"). */
  triggerLabel: string;
  /** Conteúdo visual do botão inicial (ícone ou texto). */
  triggerContent: ReactNode;
  /** Texto curto exibido durante a confirmação (padrão: "Excluir?"). */
  promptText?: string;
  /** Rótulo do botão de confirmação final (padrão: "Confirmar"). */
  confirmLabel?: string;
  /** Variante do botão inicial (padrão: "ghost"). */
  triggerVariant?: 'ghost' | 'danger' | 'secondary';
  /** Classe opcional para alinhar visualmente o gatilho a botões adjacentes. */
  triggerClassName?: string;
  /** Tooltip opcional do gatilho inicial. */
  triggerTitle?: string;
  /** Callback executado apenas após o 2º clique de confirmação. */
  onConfirm: () => void | Promise<void>;
}

export function ConfirmInline({
  triggerLabel,
  triggerContent,
  promptText = 'Excluir?',
  confirmLabel = 'Confirmar',
  triggerVariant = 'ghost',
  triggerClassName,
  triggerTitle,
  onConfirm,
}: ConfirmInlineProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setConfirming(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirming]);

  async function handleConfirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  if (!confirming) {
    if (triggerClassName) {
      return (
        <button
          type="button"
          className={triggerClassName}
          aria-label={triggerLabel}
          title={triggerTitle}
          onClick={() => setConfirming(true)}
        >
          {triggerContent}
        </button>
      );
    }

    return (
      <Button
        type="button"
        size="sm"
        variant={triggerVariant}
        aria-label={triggerLabel}
        title={triggerTitle}
        onClick={() => setConfirming(true)}
      >
        {triggerContent}
      </Button>
    );
  }

  return (
    <span className={styles.confirmGroup} role="group" aria-label={`Confirmar: ${triggerLabel}`}>
      <span className={styles.prompt}>{promptText}</span>
      <Button
        type="button"
        size="sm"
        variant="danger"
        disabled={busy}
        onClick={() => void handleConfirm()}
      >
        {busy ? 'Removendo...' : confirmLabel}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={busy}
        onClick={() => setConfirming(false)}
      >
        Cancelar
      </Button>
    </span>
  );
}
