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
