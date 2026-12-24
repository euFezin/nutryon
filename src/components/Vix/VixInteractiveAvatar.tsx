import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { buildVixSpeechPool, pickNextVixPhrase, type VixSpeechContext } from '@/domain/vix/vixSpeech';
import type { VixAvatarDefinition } from '@/domain/vix/vixCatalog';
import { triggerHaptic } from '@/shared/haptics';
import styles from './VixInteractiveAvatar.module.css';

export interface VixInteractiveAvatarProps {
  avatar: VixAvatarDefinition;
  size?: 'sm' | 'md' | 'lg';
  speechContext?: VixSpeechContext;
  interactive?: boolean;
  showHalo?: boolean;
  className?: string;
}

export function VixInteractiveAvatar({
  avatar,
  size = 'lg',
  speechContext,
  interactive = true,
  showHalo = true,
  className = '',
}: VixInteractiveAvatarProps) {
  const [bouncing, setBouncing] = useState(false);
  const [speechText, setSpeechText] = useState<string | null>(null);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const bounceTimerRef = useRef<number | null>(null);
  const speechTimerRef = useRef<number | null>(null);

  const speechPool = useMemo(() => buildVixSpeechPool(speechContext ?? {}), [speechContext]);

  useEffect(() => {
    return () => {
      if (bounceTimerRef.current !== null) window.clearTimeout(bounceTimerRef.current);
      if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
    };
  }, []);

  function handleTap() {
    if (!interactive) return;
    triggerHaptic('light');

    setBouncing(false);
    requestAnimationFrame(() => {
      setBouncing(true);
    });
    if (bounceTimerRef.current !== null) window.clearTimeout(bounceTimerRef.current);
    bounceTimerRef.current = window.setTimeout(() => setBouncing(false), 450);

    const { phrase, nextIndex } = pickNextVixPhrase(speechPool, phraseIndex);
    setSpeechText(phrase);
    setPhraseIndex(nextIndex);

    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => setSpeechText(null), 4200);
  }

  const haloStyle = {
    '--vix-halo-color': avatar.haloColor,
  } as CSSProperties;

  return (
    <div className={`${styles.container} ${styles[size]} ${className}`} style={haloStyle}>
      {speechText && (
        <div className={styles.speechBubble} role="status" aria-live="polite">
          <span>{speechText}</span>
        </div>
      )}

      {interactive ? (
        <button
          type="button"
          className={`${styles.stageButton} ${bouncing ? styles.bouncing : ''}`}
          aria-label={`Interagir com ${avatar.name}`}
          onClick={handleTap}
        >
          {showHalo && <span className={styles.halo} aria-hidden="true" />}
          <img
            src={avatar.imagePath}
            alt={avatar.name}
            className={styles.avatarImg}
            draggable={false}
          />
        </button>
      ) : (
        <div className={styles.stageStatic}>
          {showHalo && <span className={styles.halo} aria-hidden="true" />}
          <img
            src={avatar.imagePath}
            alt={avatar.name}
            className={styles.avatarImg}
            draggable={false}
          />
        </div>
      )}
    </div>
  );
}
