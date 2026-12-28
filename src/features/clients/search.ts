type Searchable = { full_name: string; email?: string | null; phone?: string | null; cpf?: string | null };

/** Lowercase and strip accents so "Joao" finds "João". */
export function normalizeText(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Matches name, email, phone or CPF; digit-only queries also match formatted phone/CPF numbers. */
export function filterClients<T extends Searchable>(clients: T[], query: string) {
  const search = normalizeText(query.trim());
  if (!search) return clients;
  const digits = search.replace(/\D/g, '');
  return clients.filter((client) => normalizeText([client.full_name, client.email, client.phone, client.cpf].filter(Boolean).join(' ')).includes(search)
    || Boolean(digits && [client.phone, client.cpf].some((value) => value?.replace(/\D/g, '').includes(digits))));
}

const nameKey = (name: string) => normalizeText(name).trim().replace(/\s+/g, ' ');

/** Same name regardless of accents, case or extra spaces. */
export function isSameName(a: string, b: string) {
  return nameKey(a) === nameKey(b);
}

/** Everyone whose name contains the text, ignoring accents. Names starting with it come first, then other words. */
export function matchClientNames<T extends { full_name: string }>(clients: T[], query: string) {
  const search = nameKey(query);
  const rank = (name: string) => (name.startsWith(search) ? 0 : name.includes(` ${search}`) ? 1 : 2);
  return clients.map((client) => ({ client, name: nameKey(client.full_name) }))
    .filter(({ name }) => name.includes(search))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
    .map(({ client }) => client);
}
