import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useModalBackHistory } from '@/hooks/useModalBackHistory';
import { registerBlockingOverlay } from '@/shared/modalPresence';
import styles from './Modal.module.css';

export type ModalSize = 'sm' | 'md' | 'xl' | 'wide';
export type ModalMobileMode = 'dialog' | 'sheet' | 'fullscreen';

export interface ModalProps {
  title: string;
  subtitle?: string;
  titleId?: string;
  closeLabel?: string;
  size?: ModalSize;
  mobileMode?: ModalMobileMode;
  hideHeader?: boolean;
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  nested?: boolean;
  className?: string;
  onClose: () => boolean | void;
  children: ReactNode;
}

let activeModalLocks = 0;
let previousBodyOverflow = '';

export function Modal({
  title,
  subtitle,
  titleId,
  closeLabel = 'Fechar janela',
  size = 'md',
  mobileMode = 'dialog',
  hideHeader = false,
  closeOnEscape = true,
  closeOnBackdrop = true,
  nested = false,
  className = '',
  onClose,
  children,
}: ModalProps) {
  const generatedTitleId = useId();
  const resolvedTitleId = titleId ?? generatedTitleId;

  useModalBackHistory({
    active: true,
    onBack: onClose,
  });

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (activeModalLocks === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeModalLocks += 1;
    const unregisterOverlay = registerBlockingOverlay();

    return () => {
      unregisterOverlay();
      activeModalLocks = Math.max(0, activeModalLocks - 1);
      if (activeModalLocks === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    if (!closeOnEscape) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeOnEscape, onClose]);

  const backdropClasses = [
    styles.backdrop,
    mobileMode === 'sheet' ? styles.backdropSheet : '',
    mobileMode === 'fullscreen' ? styles.backdropFullscreen : '',
    nested ? styles.backdropNested : '',
  ]
    .filter(Boolean)
    .join(' ');

  const dialogClasses = [
    styles.dialog,
    styles[size],
    mobileMode === 'sheet' ? styles.dialogSheet : '',
    mobileMode === 'fullscreen' ? styles.dialogFullscreen : '',
    hideHeader ? styles.dialogHeaderless : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={backdropClasses}
      onClick={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={dialogClasses}
        role="dialog"
        aria-modal="true"
        aria-label={hideHeader ? title : undefined}
        aria-labelledby={hideHeader ? undefined : resolvedTitleId}
      >
        {!hideHeader && (
          <header className={styles.header}>
            <div className={styles.headerText}>
              <h2 id={resolvedTitleId} className={styles.title}>
                {title}
              </h2>
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            <button
              type="button"
              className={styles.closeButton}
              aria-label={closeLabel}
              onClick={onClose}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>
        )}

        <div className={styles.content}>{children}</div>
      </div>
    </div>
  );
}
