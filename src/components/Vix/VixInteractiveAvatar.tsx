import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { getAvatarFrameById } from '@/domain/vix/avatarFrameCatalog';
import {
  buildVixSpeechEntries,
  pickNextVixSpeech,
  type VixSpeechContext,
  type VixSpeechEntry,
} from '@/domain/vix/vixSpeech';
import type { VixAvatarDefinition } from '@/domain/vix/vixCatalog';
import { triggerHaptic } from '@/shared/haptics';
import styles from './VixInteractiveAvatar.module.css';

export interface VixInteractiveAvatarProps {
  avatar: VixAvatarDefinition;
  frameId?: string | null;
  size?: 'sm' | 'md' | 'lg';
  speechContext?: VixSpeechContext;
  interactive?: boolean;
  showHalo?: boolean;
  hideBubble?: boolean;
  onFirstInteract?: () => void;
  onTapAvatar?: () => void;
  className?: string;
}

export function VixInteractiveAvatar({
  avatar,
  frameId,
  size = 'lg',
  speechContext,
  interactive = true,
  showHalo = true,
  hideBubble = false,
  onFirstInteract,
  onTapAvatar,
  className = '',
}: VixInteractiveAvatarProps) {
  const [bouncing, setBouncing] = useState(false);
  const [speechEntry, setSpeechEntry] = useState<VixSpeechEntry | null>(null);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const hasInteractedRef = useRef(false);
  const bounceTimerRef = useRef<number | null>(null);
  const speechTimerRef = useRef<number | null>(null);

  const speechEntries = useMemo(
    () =>
      buildVixSpeechEntries({
        avatarId: avatar.id,
        hourOfDay: new Date().getHours(),
        ...(speechContext ?? {}),
      }),
    [avatar.id, speechContext],
  );

  const activeFrame = getAvatarFrameById(frameId);
  const hasFrame = activeFrame.id !== 'frame_none';

  useEffect(() => {
    return () => {
      if (bounceTimerRef.current !== null) window.clearTimeout(bounceTimerRef.current);
      if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
    };
  }, []);

  function handleTap() {
    if (!interactive) return;
    triggerHaptic('light');

    if (!hasInteractedRef.current) {
      hasInteractedRef.current = true;
      onFirstInteract?.();
    }

    setBouncing(false);
    requestAnimationFrame(() => {
      setBouncing(true);
    });
    if (bounceTimerRef.current !== null) window.clearTimeout(bounceTimerRef.current);
    bounceTimerRef.current = window.setTimeout(() => setBouncing(false), 450);

    onTapAvatar?.();

    if (hideBubble) return;

    const { entry, nextIndex } = pickNextVixSpeech(speechEntries, phraseIndex);
    setSpeechEntry(entry);
    setPhraseIndex(nextIndex);

    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => setSpeechEntry(null), 5000);
  }

  const stageStyle = {
    '--vix-halo-color': avatar.haloColor,
    '--vix-frame-bg': activeFrame.ringGradient,
    '--vix-frame-glow': hasFrame ? `0 0 24px ${activeFrame.glowColor}` : 'none',
    '--vix-frame-accent': activeFrame.accentColor,
  } as CSSProperties;

  const avatarContent = hasFrame ? (
    <span className={styles.frameOuter}>
      {activeFrame.ornament === 'crown' && (
        <span className={styles.frameOrnament} aria-hidden="true">
          <svg width="24" height="16" viewBox="0 0 24 16" fill="none">
            <path
              d="M2.5 13L4.5 4.5L9.5 8.5L12 2.5L14.5 8.5L19.5 4.5L21.5 13H2.5Z"
              fill={activeFrame.accentColor}
              stroke="#0f172a"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
      {activeFrame.ornament === 'stars' && (
        <span className={styles.frameOrnament} aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path
              d="M10 1.8L12.1 7.9L18.2 10L12.1 12.1L10 18.2L7.9 12.1L1.8 10L7.9 7.9L10 1.8Z"
              fill={activeFrame.accentColor}
              stroke="#0f172a"
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
      <span className={styles.frameInner}>
        <img
          src={avatar.imagePath}
          alt={avatar.name}
          className={styles.framedAvatarImg}
          draggable={false}
        />
      </span>
    </span>
  ) : (
    <>
      {showHalo && <span className={styles.halo} aria-hidden="true" />}
      <img
        src={avatar.imagePath}
        alt={avatar.name}
        className={styles.avatarImg}
        draggable={false}
      />
    </>
  );

  return (
    <div className={`${styles.container} ${styles[size]} ${className}`} style={stageStyle}>
      {!hideBubble && speechEntry && (
        <div className={styles.speechOverlay}>
          <div className={styles.speechBubble} role="status" aria-live="polite">
            <span>{speechEntry.text}</span>
            {speechEntry.actionLabel && speechEntry.actionTo && (
              <Link
                to={speechEntry.actionTo}
                className={styles.speechActionLink}
                onClick={() => setSpeechEntry(null)}
              >
                {speechEntry.actionLabel} →
              </Link>
            )}
          </div>
        </div>
      )}

      {interactive ? (
        <button
          type="button"
          className={`${styles.stageButton} ${bouncing ? styles.bouncing : ''}`}
          aria-label={`Interagir com ${avatar.name}`}
          onClick={handleTap}
        >
          {avatarContent}
        </button>
      ) : (
        <div className={styles.stageStatic}>{avatarContent}</div>
      )}
    </div>
  );
}
