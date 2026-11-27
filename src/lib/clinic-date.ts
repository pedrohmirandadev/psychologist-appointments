export const CLINIC_TIMEZONE = 'America/Sao_Paulo';

export function clinicDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: CLINIC_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function weekBirthdays<T extends { name: string; month: number; day: number }>(people: T[], today = clinicDate()) {
  const reference = new Date(`${today}T12:00:00Z`);
  const monday = new Date(reference);
  monday.setUTCDate(reference.getUTCDate() - (reference.getUTCDay() + 6) % 7);
  const dates = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  });
  return people.flatMap((person) => {
    const date = dates.find((value) => Number(value.slice(5, 7)) === person.month && Number(value.slice(8, 10)) === person.day);
    return date ? [{ ...person, date, isToday: date === today }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}
