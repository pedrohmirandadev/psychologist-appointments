'use client';

import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { clinicDate } from '@/lib/clinic-date';
import { cn } from '@/lib/utils';
import { DatePickerPopover } from './date-picker-popover';
import { clampDate, datePart, editableText, friendlyText, maskDateText, parseDateText, timePart, type ParsedText } from './date-text';
import { controlClass } from './input';
import { useEditingSelection } from './use-editing-selection';

export type DatePickerProps = {
  /** 'date' uses "yyyy-MM-dd"; 'datetime' uses "yyyy-MM-ddTHH:mm" (same strings as the native inputs). '' = empty. */
  mode: 'date' | 'datetime'; locale: 'pt-BR' | 'en-US';
  value?: string; defaultValue?: string; onChange?: (value: string) => void; onBlur?: () => void;
  /** Renders its own label/hint/error: do NOT wrap it in <Field>, whose <label> would forward clicks. */
  label: string; hint?: React.ReactNode; error?: string; required?: boolean; className?: string;
  /** 'datetime' only: "yyyy-MM-dd" already filled in while the value is empty, so only the time is missing. */
  defaultDay?: string;
  /** "yyyy-MM-dd" limits. */
  min?: string; max?: string;
  /** When set, submits the value through FormData / GET forms. */
  name?: string; disabled?: boolean; autoFocus?: boolean;
};

/**
 * A text field for typing plus a calendar popover. The visible field carries native validation; text that is
 * not yet a full valid date emits '' and blocks submission, like the native date inputs.
 */
export function DatePicker({ mode, locale, value, defaultValue = '', defaultDay, onChange, onBlur, label, hint, error, required, className, min, max, name, disabled, autoFocus }: DatePickerProps) {
  const pt = locale === 'pt-BR';
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLTableElement>(null);
  const touch = useRef(false);
  const [internal, setInternal] = useState(defaultValue);
  const current = value ?? internal;
  const [focused, setFocused] = useState(false);
  // Unfinished text, valid only for the value it produced: a change from outside discards it.
  const [draft, setDraft] = useState<{ text: string; value: string; untouched?: boolean } | null>(() => mode === 'datetime' && defaultDay && !current ? { text: `${editableText(defaultDay, locale)} `, value: '', untouched: true } : null);
  const [popover, setPopover] = useState<{ cursor: string; focusGrid: boolean } | null>(null);
  const [pendingTime, setPendingTime] = useState('');
  const open = popover !== null && !disabled;

  const limits = { min, max };
  const read = (text: string, final = false) => parseDateText(text, { mode, locale, min, max, final, today: clinicDate() });
  const text = draft && draft.value === current ? draft.text : null;
  const shown = text ?? (focused ? editableText(current, locale) : friendlyText(current, locale));
  const format = `${pt ? 'dd/mm/aaaa' : 'mm/dd/yyyy'}${mode === 'datetime' ? ' hh:mm' : ''}`;
  const problem: ParsedText['problem'] = text && !current ? read(text).problem : null;
  const limitText = (limit?: string) => editableText(limit ?? '', locale);
  const problemText = !problem ? '' : {
    invalid: pt ? `Data inválida. Use ${format}.` : `Invalid date. Use ${format}.`,
    time: pt ? 'Informe também o horário.' : 'Enter the time as well.',
    min: pt ? `Use uma data a partir de ${limitText(min)}.` : `Use a date from ${limitText(min)}.`,
    max: pt ? `Use uma data até ${limitText(max)}.` : `Use a date up to ${limitText(max)}.`,
  }[problem];
  // A day that came filled in still blocks submission, but is not shown as a mistake before the person gets to it.
  const shownError = error || (!focused && !open && !draft?.untouched ? problemText : '');
  const selection = useEditingSelection(inputRef, focused);

  // The day already typed or picked, even while the time is missing.
  const typedDay = text && !current ? parseDateText(text.slice(0, 10), { mode: 'date', locale, min, max, today: clinicDate() }).value : '';
  const day = datePart(current) || typedDay;
  const time = timePart(current) || pendingTime;

  useLayoutEffect(() => { inputRef.current?.setCustomValidity(problemText); }, [problemText]);

  function emit(next: string) {
    if (next === current) return;
    setInternal(next);
    onChange?.(next);
  }

  function apply(nextText: string, final = false) {
    const parsed = read(nextText, final);
    const complete = final && parsed.value;
    setDraft(complete || !nextText.trim() ? null : { text: nextText, value: parsed.value });
    emit(parsed.value);
    const nextDay = datePart(parsed.value) || parseDateText(nextText.trim().slice(0, 10), { mode: 'date', locale, min, max, today: clinicDate() }).value;
    if (nextDay) setPopover((state) => state && { ...state, cursor: nextDay });
  }

  function change(input: HTMLInputElement) {
    const raw = input.value;
    const atEnd = input.selectionStart === raw.length;
    const nextText = atEnd ? maskDateText(raw, mode, locale) : raw.replace(/[^\d/.\-: ,T]/g, '');
    apply(nextText);
  }

  function show(focusGrid: boolean) {
    if (disabled) return;
    setPopover({ cursor: clampDate(day || clinicDate(), limits), focusGrid });
  }

  /** Focus goes to the calendar button, not the text field, so a phone keyboard does not open. */
  function close(returnFocus = true) {
    if (returnFocus && document.activeElement !== inputRef.current) buttonRef.current?.focus({ preventScroll: true });
    setPopover(null);
    setPendingTime('');
  }

  function pickDate(date: string) {
    if (mode === 'date') {
      setDraft(null);
      emit(date);
      close();
      return;
    }
    setPopover((state) => state && { ...state, cursor: date });
    if (time) { setDraft(null); emit(`${date}T${time}`); }
    else { setDraft({ text: `${editableText(date, locale)} `, value: '' }); emit(''); }
  }

  function pickTime(nextTime: string, done: boolean) {
    if (!day) { setPendingTime(nextTime); return; }
    setDraft(null);
    emit(`${day}T${nextTime}`);
    if (done) close();
  }

  const onEscape = useEffectEvent(() => close());
  const onOutside = useEffectEvent(() => close(false));
  useEffect(() => {
    if (!open) return;
    // Capture on the document runs before the surrounding dialog, so only the popover closes.
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    };
    const cancel = (event: Event) => {
      if (!(event.target instanceof HTMLDialogElement)) return;
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    };
    const pointerdown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || rootRef.current?.contains(target)) return;
      if (target instanceof HTMLDialogElement) {
        // A press on the backdrop closes only the calendar; its click must not close the dialog too.
        document.addEventListener('click', (click) => { if (click.target === target) click.stopPropagation(); }, { capture: true, once: true });
      }
      onOutside();
    };
    document.addEventListener('keydown', keydown, true);
    document.addEventListener('cancel', cancel, true);
    document.addEventListener('pointerdown', pointerdown, true);
    return () => {
      document.removeEventListener('keydown', keydown, true);
      document.removeEventListener('cancel', cancel, true);
      document.removeEventListener('pointerdown', pointerdown, true);
    };
  }, [open]);

  const describedBy = shownError ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div
      ref={rootRef} className={cn('grid min-w-0 content-start gap-1.5', className)}
      onPointerDown={(event) => { touch.current = event.pointerType === 'touch'; }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next && event.currentTarget.contains(next)) return;
        if (next) close(false);
        onBlur?.();
      }}
    >
      <label id={`${id}-label`} htmlFor={id} className="w-fit text-sm font-medium text-foreground">
        {label}
        {required && <span aria-hidden="true" className="ml-0.5 text-muted">*</span>}
      </label>
      <div ref={fieldRef} className="relative">
        <input
          ref={inputRef} id={id} type="text" inputMode="numeric" autoComplete="off" autoFocus={autoFocus} required={required} disabled={disabled}
          placeholder={format} value={shown} aria-invalid={Boolean(shownError)} aria-describedby={describedBy}
          onPointerDown={selection.onPointerDown}
          onClick={() => { selection.onClick(); if (!touch.current && !open) show(false); }}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); if (text !== null) apply(text, true); }}
          onChange={(event) => change(event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              if (open) gridRef.current?.querySelector<HTMLElement>('button[tabindex="0"]')?.focus({ preventScroll: true });
              else show(true);
            } else if (event.key === 'Enter') {
              if (text !== null) apply(text, true);
              // With the calendar open, Enter confirms the date instead of submitting the form.
              if (open) { event.preventDefault(); close(false); }
            }
          }}
          className={cn(controlClass, 'h-10 pl-3 pr-11 tabular-nums')}
        />
        <button
          ref={buttonRef} type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? `${id}-calendar` : undefined}
          aria-label={pt ? 'Abrir calendário' : 'Open calendar'} aria-describedby={`${id}-label`} onClick={() => (open ? close() : show(true))}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-muted transition-colors enabled:hover:text-accent focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-60"
        ><CalendarDays aria-hidden="true" className="h-4 w-4" /></button>
        {open && (
          <div className="contents" onKeyDown={(event) => {
            // Typing a date over the calendar goes to the text field; the browser inserts the digit there.
            if (/^\d$/.test(event.key) && gridRef.current?.contains(event.target as Node)) inputRef.current?.focus({ preventScroll: true });
            // Never submit the form from inside the calendar.
            if (event.key === 'Enter' && event.target instanceof HTMLInputElement) { event.preventDefault(); close(); }
          }}>
            <DatePickerPopover
              id={`${id}-calendar`} label={pt ? `Calendário: ${label}` : `Calendar: ${label}`} mode={mode} locale={locale} min={min} max={max}
              date={day} time={time} cursor={popover.cursor} required={required} focusGrid={popover.focusGrid} anchorRef={fieldRef} gridRef={gridRef}
              onCursor={(cursor) => setPopover((state) => state && { ...state, cursor })}
              onDate={pickDate} onTime={pickTime} onDone={() => close()}
              onClear={() => { setDraft(null); emit(''); close(); }}
            />
          </div>
        )}
      </div>
      {hint && !shownError && <span id={`${id}-hint`} className="text-xs text-muted">{hint}</span>}
      {shownError && <span id={`${id}-error`} role="alert" className="text-xs font-medium text-danger">{shownError}</span>}
      {name && <input type="hidden" name={name} value={current} disabled={disabled} />}
    </div>
  );
}
