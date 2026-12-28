import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Selects the whole value when editing starts, so typing replaces it. The browser places the caret after
 * focus on a mouse click, so the first click selects again; later clicks move the caret normally.
 */
export function useEditingSelection(ref: RefObject<HTMLInputElement | null>, editing: boolean) {
  const firstClick = useRef(false);
  useLayoutEffect(() => { if (editing) ref.current?.select(); }, [ref, editing]);
  return {
    onPointerDown: () => { firstClick.current = document.activeElement !== ref.current; },
    onClick: () => {
      const input = ref.current;
      if (input && firstClick.current && input.selectionStart === input.selectionEnd) input.select();
      firstClick.current = false;
    },
  };
}
