'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { controlClass } from './input';
import { cleanMoneyText, formatMoney, parseMoney } from './money-text';
import { useEditingSelection } from './use-editing-selection';

export type MoneyInputProps = {
  /** Controlled value in reais. null = empty. */
  value?: number | null; defaultValue?: number | null; onChange?: (value: number | null) => void; onBlur?: () => void;
  /** When set, a hidden input submits the plain number ("1234.5") or "" for FormData. */
  name?: string; id?: string; required?: boolean; max?: number; disabled?: boolean; placeholder?: string; className?: string;
  'aria-invalid'?: boolean; 'aria-label'?: string;
};

export function MoneyInput({ value, defaultValue, onChange, onBlur, name, max, disabled, className, placeholder = '0,00', ...props }: MoneyInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [internal, setInternal] = useState<number | null>(defaultValue ?? null);
  // Text being edited, valid only for the value it produced: a change from outside replaces it, so the
  // field never shows one amount while holding another (a disabled fieldset may not fire blur).
  const [draft, setDraft] = useState<{ text: string; value: number | null } | null>(null);
  const current = value === undefined ? internal : value;
  const text = draft && draft.value === current ? draft.text : null;
  const selection = useEditingSelection(ref, draft !== null);

  useLayoutEffect(() => {
    const message = current != null && max != null && Number(current) > max ? `O valor máximo é R$ ${formatMoney(max)}.`
      : text && current == null ? 'Informe um valor válido.' : '';
    ref.current?.setCustomValidity(message);
  }, [current, text, max]);

  function change(input: HTMLInputElement) {
    const raw = input.value;
    const nextText = cleanMoneyText(raw);
    if (nextText !== raw) {
      // Rewriting the text would send the caret to the end; keep it after the same characters.
      const caret = Math.min(cleanMoneyText(raw.slice(0, input.selectionStart ?? raw.length)).length, nextText.length);
      input.value = nextText;
      input.setSelectionRange(caret, caret);
    }
    const next = parseMoney(nextText);
    setDraft({ text: nextText, value: next });
    if (next === current) return;
    setInternal(next);
    onChange?.(next);
  }

  return (
    <span className="relative block w-full before:pointer-events-none before:absolute before:left-3 before:top-1/2 before:-translate-y-1/2 before:text-sm before:text-muted before:content-['R$']">
      <input
        {...props} {...selection} ref={ref} type="text" inputMode="decimal" autoComplete="off" disabled={disabled} placeholder={placeholder}
        value={text ?? formatMoney(current)}
        onFocus={() => setDraft({ text: formatMoney(current), value: current })}
        onChange={(event) => change(event.currentTarget)}
        onBlur={() => { setDraft(null); onBlur?.(); }}
        className={cn(controlClass, 'h-10 pl-10 pr-3 tabular-nums', className)}
      />
      {name && <input type="hidden" name={name} value={current == null ? '' : String(Number(current))} disabled={disabled} />}
    </span>
  );
}
