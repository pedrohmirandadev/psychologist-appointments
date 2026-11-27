import { describe, expect, it } from 'vitest';
import { APPOINTMENT_STATUSES, isActiveStatus, isAppointmentStatus, isConfirmedStatus, statusLabel, statusTone } from '@/lib/status';

describe('appointment status helpers', () => {
  it('labels every status in both languages', () => {
    for (const status of APPOINTMENT_STATUSES) {
      expect(statusLabel(status, 'pt-BR')).not.toBe(status);
      expect(statusLabel(status, 'en-US')).not.toBe(status);
    }
    expect(statusLabel('completed', 'pt-BR')).toBe('Concluído');
    expect(statusLabel('cancelled', 'en-US')).toBe('Cancelled');
  });

  it('shows unknown values as-is instead of hiding them', () => {
    expect(statusLabel('archived', 'pt-BR')).toBe('archived');
    expect(isAppointmentStatus('archived')).toBe(false);
    expect(isAppointmentStatus(undefined)).toBe(false);
  });

  it('maps each status to its tone class and falls back to pending', () => {
    expect(statusTone('approved')).toBe('status-approved');
    expect(statusTone('rejected')).toBe('status-rejected');
    expect(statusTone('weird')).toBe('status-pending');
  });

  it('separates active sessions from cancelled/rejected and confirmed revenue states', () => {
    expect(APPOINTMENT_STATUSES.filter(isActiveStatus)).toEqual(['pending', 'approved', 'completed']);
    expect(APPOINTMENT_STATUSES.filter(isConfirmedStatus)).toEqual(['approved', 'completed']);
  });
});
