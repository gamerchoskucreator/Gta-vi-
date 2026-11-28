import { useEffect, useRef } from 'react';
import { inputManager } from '../engine/input';
import { ControllerSettings } from '../types/game';

interface MenuNavOptions {
  enabled: boolean;
  containerRef: React.RefObject<HTMLElement | null>;
  controllerSettings: ControllerSettings;
  onBack?: () => void;
  onPrevTab?: () => void;
  onNextTab?: () => void;
}

export function useControllerMenuNav({
  enabled,
  containerRef,
  controllerSettings,
  onBack,
  onPrevTab,
  onNextTab,
}: MenuNavOptions) {
  const indexRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    let rafId = 0;

    const getFocusable = (): HTMLElement[] => {
      const root = containerRef.current;
      if (!root) return [];
      return Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), [data-nav-item="true"]'
        )
      ).filter((el) => el.offsetParent !== null);
    };

    const focusAt = (idx: number) => {
      const items = getFocusable();
      if (items.length === 0) return;
      const wrapped = ((idx % items.length) + items.length) % items.length;
      indexRef.current = wrapped;
      items[wrapped].focus({ preventScroll: true });
      items[wrapped].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    const loop = () => {
      const frame = inputManager.poll(controllerSettings, 1.0);
      if (frame.dpadDownPressed || frame.dpadRightPressed) {
        focusAt(indexRef.current + 1);
      } else if (frame.dpadUpPressed || frame.dpadLeftPressed) {
        focusAt(indexRef.current - 1);
      } else if (frame.confirmPressed) {
        const active = document.activeElement as HTMLElement | null;
        if (active && containerRef.current?.contains(active)) {
          active.click();
        } else {
          const items = getFocusable();
          items[0]?.click();
        }
      } else if (frame.backPressed) {
        onBack?.();
      } else if (frame.prevEquipPressed) {
        onPrevTab?.();
      } else if (frame.nextEquipPressed) {
        onNextTab?.();
      }
      rafId = requestAnimationFrame(loop);
    };

    const timer = window.setTimeout(() => focusAt(0), 60);
    rafId = requestAnimationFrame(loop);

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(rafId);
    };
  }, [enabled, containerRef, controllerSettings, onBack, onPrevTab, onNextTab]);
}
