'use client';

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import type { Placement } from './core';

const useIsoLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function Portal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(children, document.body);
}

interface ControllableArgs<T> {
  value?: T;
  defaultValue: T;
  onChange?: (value: T) => void;
}

export function useControllableState<T>({ value, defaultValue, onChange }: ControllableArgs<T>) {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState<T>(defaultValue);
  const current = controlled ? (value as T) : internal;
  const set = useCallback(
    (next: T) => {
      if (!controlled) setInternal(next);
      onChange?.(next);
    },
    [controlled, onChange],
  );
  return [current, set] as const;
}

export function useOutsideClick(
  refs: Array<RefObject<HTMLElement | null>>,
  handler: () => void,
  active = true,
) {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    const onDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      for (const ref of refs) {
        if (ref.current?.contains(target)) return;
      }
      handler();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [refs, handler, active]);
}

export function useEscape(handler: () => void, active = true) {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handler();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [handler, active]);
}

export function useBodyLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);
}

export interface AnchoredStyle {
  top: number;
  left: number;
  width?: number;
  placement: 'top' | 'bottom';
}

export function useAnchoredPosition(
  anchorRef: RefObject<HTMLElement | null>,
  open: boolean,
  placement: Placement = 'bottom-start',
  minWidthMatch = true,
): AnchoredStyle {
  const [pos, setPos] = useState<AnchoredStyle>({ top: 0, left: 0, placement: 'bottom' });

  const measure = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor || typeof window === 'undefined') return;
    const rect = anchor.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const flip = placement.startsWith('top') || spaceBelow < 220;
    const alignEnd = placement.endsWith('end');
    const left = alignEnd ? rect.right : rect.left;
    setPos({
      top: flip ? rect.top : rect.bottom + 6,
      left,
      width: minWidthMatch ? rect.width : undefined,
      placement: flip ? 'top' : 'bottom',
    });
  }, [anchorRef, placement, minWidthMatch]);

  useIsoLayout(() => {
    if (open) measure();
  }, [open, measure]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const onScroll = () => measure();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open, measure]);

  return pos;
}

export function anchoredStyles(pos: AnchoredStyle, placement: Placement): CSSProperties {
  const alignEnd = placement.endsWith('end');
  const translateY = pos.placement === 'top' ? '-100%' : '0';
  const translateX = alignEnd ? '-100%' : '0';
  return {
    position: 'fixed',
    top: pos.top,
    left: pos.left,
    width: pos.width,
    zIndex: 70,
    transform: `translate(${translateX}, ${translateY})`,
    transformOrigin: `${alignEnd ? 'right' : 'left'} ${pos.placement === 'top' ? 'bottom' : 'top'}`,
    marginTop: pos.placement === 'bottom' ? 0 : -6,
  };
}

export function useRovingIndex(length: number, open: boolean) {
  const [index, setIndex] = useState(-1);
  useEffect(() => {
    if (!open) setIndex(-1);
  }, [open]);
  const move = useCallback(
    (delta: number) => {
      if (length === 0) return;
      setIndex((prev) => {
        let next = prev + delta;
        if (next < 0) next = length - 1;
        if (next >= length) next = 0;
        return next;
      });
    },
    [length],
  );
  return { index, setIndex, move };
}
