import { DEFAULT_ONSITE_LOCATION } from './clinic-location';

/**
 * Who issues receipts. Empty fields are left out of the document, and the receipt
 * page warns the admin while the name, document or professional registration is missing.
 */
export const CLINIC_ISSUER = {
  brand: 'Visão Sistêmica — Clínica Psicológica',
  /** Legal name of the company or full name of the psychologist. */
  name: '',
  /** CNPJ or CPF, already formatted. */
  document: '',
  /** Professional registration, e.g. "CRP 06/000000". */
  registration: '',
  phone: '',
  address: DEFAULT_ONSITE_LOCATION.replace(/, Brasil$/, ''),
};

export type ClinicIssuer = typeof CLINIC_ISSUER;

export function issuerIsComplete(issuer: ClinicIssuer) {
  return Boolean(issuer.name && issuer.document && issuer.registration);
}
