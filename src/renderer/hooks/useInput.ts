import { useEffect, useRef, useCallback, useMemo } from 'react';
import { InputState, InputEvent, InputDevice, createEmptyInputState, ButtonId, DirectionId } from '@shared/types';

export type KeyMap = Record<string, ButtonId | DirectionId>;

function applyMapping(key: string, keyMap: KeyMap, state: InputState, pressed: boolean): InputState {
  const mapped = keyMap[key];
  if (!mapped) return state;
  const next = { ...state };
  (next as Record<string, boolean>)[mapped] = pressed;
  return next;
}

export interface InputSystemHandle {
  getBuffer: () => InputEvent[];
  getState: () => InputState;
  clearBuffer: () => void;
}

export function useInput(keyMap: KeyMap, device: InputDevice): InputSystemHandle {
  const stateRef = useRef<InputState>(createEmptyInputState());
  const bufferRef = useRef<InputEvent[]>([]);

  // Keyboard input
  useEffect(() => {
    if (device !== 'keyboard' && device !== 'leverless') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const next = applyMapping(e.key, keyMap, stateRef.current, true);
      if (next !== stateRef.current) {
        stateRef.current = next;
        bufferRef.current.push({ state: { ...next }, timestamp: performance.now() });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const next = applyMapping(e.key, keyMap, stateRef.current, false);
      if (next !== stateRef.current) {
        stateRef.current = next;
        bufferRef.current.push({ state: { ...next }, timestamp: performance.now() });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [keyMap, device]);

  // Controller (gamepad) input
  useEffect(() => {
    if (device !== 'controller') return;

    let rafId: number;
    const poll = () => {
      const gamepads = navigator.getGamepads?.() ?? [];
      for (const gp of gamepads) {
        if (!gp) continue;
        const next = { ...stateRef.current };

        // D-pad: buttons 12=up, 13=down, 14=left, 15=right
        next.up = gp.buttons[12]?.pressed ?? false;
        next.down = gp.buttons[13]?.pressed ?? false;
        next.left = gp.buttons[14]?.pressed ?? false;
        next.right = gp.buttons[15]?.pressed ?? false;

        // Analog stick fallback
        if (Math.abs(gp.axes[0]) > 0.5) {
          next.left = gp.axes[0] < -0.5;
          next.right = gp.axes[0] > 0.5;
        }
        if (Math.abs(gp.axes[1]) > 0.5) {
          next.up = gp.axes[1] < -0.5;
          next.down = gp.axes[1] > 0.5;
        }

        // Face buttons: 0-5 mapped to lp, mp, hp, lk, mk, hk
        next.lp = gp.buttons[0]?.pressed ?? false;
        next.mp = gp.buttons[1]?.pressed ?? false;
        next.hp = gp.buttons[2]?.pressed ?? false;
        next.lk = gp.buttons[3]?.pressed ?? false;
        next.mk = gp.buttons[4]?.pressed ?? false;
        next.hk = gp.buttons[5]?.pressed ?? false;

        const changed = (Object.keys(next) as (keyof InputState)[]).some(
          k => next[k] !== stateRef.current[k]
        );
        if (changed) {
          stateRef.current = next;
          bufferRef.current.push({ state: { ...next }, timestamp: performance.now() });
        }
        break; // First connected gamepad
      }
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [device]);

  const getBuffer = useCallback(() => bufferRef.current, []);
  const getState = useCallback(() => stateRef.current, []);
  const clearBuffer = useCallback(() => { bufferRef.current = []; }, []);

  return useMemo(() => ({ getBuffer, getState, clearBuffer }), [getBuffer, getState, clearBuffer]);
}
