/** Helpers for the intake block stored in client notes. Safe to import from client components. */
export const INTAKE_NOTES_START = '[Ficha do formulário]';
export const INTAKE_NOTES_END = '[/Ficha do formulário]';
export const NOTES_MAX = 2000;

/** Replaces a previous form block (if any) and keeps the clinic's own notes; never exceeds the notes limit. */
export function mergeIntakeNotes(existing: string | null | undefined, block: string, max = NOTES_MAX) {
  const start = existing?.indexOf(INTAKE_NOTES_START) ?? -1;
  const end = existing?.indexOf(INTAKE_NOTES_END) ?? -1;
  const own = (start >= 0 && end > start
    ? `${existing!.slice(0, start)}${existing!.slice(end + INTAKE_NOTES_END.length)}`
    : existing ?? '').trim();
  const room = max - (own ? own.length + 2 : 0);
  if (room <= INTAKE_NOTES_END.length + 10) return own.slice(0, max);
  const fitted = block.length <= room ? block : `${block.slice(0, room - INTAKE_NOTES_END.length - 2)}…\n${INTAKE_NOTES_END}`;
  return own ? `${own}\n\n${fitted}` : fitted;
}

export function hasIntakeNotes(notes: string | null | undefined) {
  return Boolean(notes?.includes(INTAKE_NOTES_START));
}
