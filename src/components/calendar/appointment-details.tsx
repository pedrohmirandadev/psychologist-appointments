'use client';

import { format } from 'date-fns';
import { enUS, ptBR } from 'date-fns/locale';
import { CalendarX2, Clock3, FileText, MapPin, NotebookPen, Pencil, UserRound, Video, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormActions } from '@/components/ui/field';
import { StatusBadge } from '@/components/ui/status-badge';
import type { CalendarEvent, CalendarLocale } from '@/features/calendar/types';
import { capitalize } from '@/lib/format';
import { isActiveStatus } from '@/lib/status';

export function AppointmentDetails({ event, locale, canManage, onClose, onEdit, onCancel }: {
  event: CalendarEvent; locale: CalendarLocale; canManage: boolean; onClose: () => void; onEdit: () => void; onCancel: () => void;
}) {
  const pt = locale === 'pt-BR';
  const imported = canManage && event.importReviewUrl && event.notes?.includes('AGENDA!');
  const day = capitalize(format(event.start, pt ? "EEEE, d 'de' MMMM 'de' yyyy" : 'EEEE, MMMM d, yyyy', { locale: pt ? ptBR : enUS }));
  return (
    <Dialog open onClose={onClose} title={event.title} titleId="appointment-title" closeLabel={pt ? 'Fechar detalhes' : 'Close details'} className="max-w-lg"
      description={<span className="mt-2 flex flex-wrap items-center gap-2">
        <StatusBadge status={event.status} locale={locale} />
        <span className="inline-flex items-center gap-1.5">
          {event.typeColor && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: event.typeColor }} />}{event.type}
        </span>
      </span>}>
      <dl className="-mt-5 divide-y divide-line">
        <Detail icon={Clock3} label={pt ? 'Data e horário' : 'Date and time'} value={`${day}, ${format(event.start, 'HH:mm')}–${format(event.end, 'HH:mm')}`} />
        {/* Without a written title the heading already starts with the client's name. */}
        {event.rawTitle && <Detail icon={UserRound} label={pt ? 'Cliente' : 'Client'} value={event.person} />}
        <Detail icon={event.isRemote ? Video : MapPin} label={!event.modalityConfirmed ? (pt ? 'Formato a confirmar' : 'Format to confirm') : event.isRemote ? (pt ? 'Online' : 'Remote') : (pt ? 'Presencial' : 'On-site')}
          value={!event.modalityConfirmed ? (pt ? 'A planilha não informa um formato confirmado.' : 'The workbook does not specify a confirmed format.') : event.isRemote ? event.meetingUrl || (pt ? 'Link não informado' : 'No meeting link') : event.location || (pt ? 'Local a confirmar' : 'Location to confirm')}
          href={event.isRemote && event.meetingUrl && /^https?:\/\//i.test(event.meetingUrl) ? event.meetingUrl : undefined} />
        <Detail icon={Wallet} label={pt ? 'Valor' : 'Price'} value={event.price} />
        {event.description && <Detail icon={FileText} label={pt ? 'Descrição' : 'Description'} value={event.description} />}
        {event.notes && <Detail icon={NotebookPen} label={pt ? 'Observações' : 'Notes'} value={event.notes} />}
      </dl>
      {imported && <a href={event.importReviewUrl} className="mb-4 mt-2 inline-flex text-sm font-semibold text-accent hover:underline">{pt ? 'Revisar na agenda importada' : 'Review in the imported agenda'}</a>}
      {canManage && isActiveStatus(event.status) && <FormActions>
        {(event.status === 'pending' || event.status === 'approved') && <Button type="button" variant="ghost" className="text-danger" onClick={onCancel}><CalendarX2 />{pt ? 'Cancelar atendimento' : 'Cancel appointment'}</Button>}
        <Button type="button" onClick={onEdit}><Pencil />{pt ? 'Editar' : 'Edit'}</Button>
      </FormActions>}
    </Dialog>
  );
}

function Detail({ icon: Icon, label, value, href }: { icon: typeof Clock3; label: string; value: string; href?: string }) {
  return <div className="flex gap-3 py-3.5">
    <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.8} />
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line break-words text-sm font-medium">{href ? <a href={href} target="_blank" rel="noreferrer" className="text-accent hover:underline">{value}</a> : value}</dd>
    </div>
  </div>;
}
