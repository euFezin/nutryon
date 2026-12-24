import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styles from './VerticalWheelPicker.module.css';

interface VerticalWheelPickerProps {
  label: string;
  values: readonly number[];
  value: number;
  unit?: string;
  secondaryUnitHint?: string;
  compact?: boolean;
  formatValue?: (val: number) => string;
  onChange: (nextValue: number) => void;
}

const ITEM_HEIGHT = 56;

export function VerticalWheelPicker({
  label,
  values,
  value,
  unit,
  secondaryUnitHint,
  compact = false,
  formatValue,
  onChange,
}: VerticalWheelPickerProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const [editingInline, setEditingInline] = useState(false);
  const [draftInput, setDraftInput] = useState('');

  const selectedIndex = useMemo(() => {
    const exactIdx = values.indexOf(value);
    if (exactIdx >= 0) return exactIdx;
    let closestIdx = 0;
    let minDiff = Infinity;
    values.forEach((candidate, idx) => {
      const diff = Math.abs(candidate - value);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = idx;
      }
    });
    return closestIdx;
  }, [value, values]);

  const formatItem = useCallback(
    (item: number) => (formatValue ? formatValue(item) : String(item)),
    [formatValue],
  );

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const targetTop = selectedIndex * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      el.scrollTo?.({ top: targetTop, behavior: 'auto' });
      el.scrollTop = targetTop;
    }
  }, [selectedIndex]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  function handleScroll() {
    const el = listRef.current;
    if (!el) return;
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      const idx = Math.min(
        values.length - 1,
        Math.max(0, Math.round(el.scrollTop / ITEM_HEIGHT)),
      );
      const nextVal = values[idx];
      if (nextVal !== undefined && nextVal !== value) {
        onChange(nextVal);
      }
    }, 60);
  }

  function stepBy(delta: number) {
    const nextIdx = Math.min(values.length - 1, Math.max(0, selectedIndex + delta));
    const nextVal = values[nextIdx];
    if (nextVal !== undefined) {
      onChange(nextVal);
      const el = listRef.current;
      if (el) {
        el.scrollTo?.({ top: nextIdx * ITEM_HEIGHT, behavior: 'smooth' });
      }
    }
  }

  function commitInlineEdit() {
    setEditingInline(false);
    const parsed = Number(draftInput.replace(',', '.'));
    if (!Number.isFinite(parsed)) return;
    let closest = values[0];
    let bestDiff = Infinity;
    for (const candidate of values) {
      const diff = Math.abs(candidate - parsed);
      if (diff < bestDiff) {
        bestDiff = diff;
        closest = candidate;
      }
    }
    if (closest !== undefined) {
      onChange(closest);
    }
  }

  return (
    <div className={`${styles.root} ${compact ? styles.rootCompact : ''}`}>
      <div className={`${styles.wheelStage} ${compact ? styles.wheelStageCompact : ''}`}>
        <div
          ref={listRef}
          className={`${styles.scroller} ${compact ? styles.scrollerCompact : ''}`}
          role="listbox"
          aria-label={label}
          tabIndex={0}
          onScroll={handleScroll}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              stepBy(1);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              stepBy(-1);
            }
          }}
        >
          {values.map((item, idx) => {
            const distance = Math.abs(idx - selectedIndex);
            const isSelected = idx === selectedIndex;
            const distanceClass =
              distance === 0
                ? styles.itemSelected
                : distance === 1
                  ? styles.itemNear
                  : styles.itemFar;

            return (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`${styles.item} ${distanceClass}`}
                onClick={() => {
                  if (isSelected) {
                    setDraftInput(formatItem(item));
                    setEditingInline(true);
                  } else {
                    onChange(item);
                    listRef.current?.scrollTo?.({
                      top: idx * ITEM_HEIGHT,
                      behavior: 'smooth',
                    });
                  }
                }}
              >
                {isSelected && editingInline ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    aria-label={`Digitar ${label.toLowerCase()}`}
                    className={styles.inlineInput}
                    value={draftInput}
                    onChange={(e) => setDraftInput(e.target.value)}
                    onBlur={commitInlineEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitInlineEdit();
                      } else if (e.key === 'Escape') {
                        setEditingInline(false);
                      }
                    }}
                  />
                ) : (
                  <span>{formatItem(item)}</span>
                )}
              </button>
            );
          })}
        </div>

        {(unit || secondaryUnitHint) && (
          <div className={styles.unitColumn} aria-hidden="true">
            {unit && <span className={styles.unitActive}>{unit}</span>}
            {secondaryUnitHint && <span className={styles.unitSecondary}>{secondaryUnitHint}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
