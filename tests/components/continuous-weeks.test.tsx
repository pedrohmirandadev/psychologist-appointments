// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ContinuousWeeks } from '@/components/calendar/continuous-weeks';
import type { CalendarEvent } from '@/features/calendar/types';

it('counts a Monday morning appointment in its own week', () => {
  const event = { id: '1', title: 'Cliente Teste', person: 'Cliente Teste', type: 'Consulta online', status: 'approved', start: new Date('2026-12-28T10:00:00-03:00'), end: new Date('2026-12-28T11:00:00-03:00') } as unknown as CalendarEvent;
  render(<ContinuousWeeks pages={[{ startDate: '2026-12-21', endDate: '2027-01-04', events: [event], blocks: [] }]} events={[event]} blocks={[]} locale="pt-BR" canManage={false}
    onOpen={vi.fn()} onSchedule={vi.fn()} loading={false} fetching={false} failed={false} canLoadMore={false} paused={false} onLoadMore={vi.fn()} onRetry={vi.fn()} />);
  const count = (heading: RegExp) => screen.getByRole('heading', { name: heading }).parentElement?.textContent;
  expect(count(/^21 de dez/)).toContain('0 atendimentos');
  expect(count(/^28 de dez/)).toContain('1 atendimento');
});
