/** The written title, or "client - service" (only the client when there is no service). */
export function appointmentTitle({ title, client, service }: { title?: string | null; client?: string | null; service?: string | null }) {
  const written = title?.trim();
  if (written) return written;
  return [client?.trim(), service?.trim()].filter(Boolean).join(' - ');
}
