'use client';

import { createContext, useContext } from 'react';
import type { ClientOption } from '@/features/clients/types';
import type { AppointmentTypeOption } from '../form';

type AppointmentWorkspace = {
  /** null when the list could not be loaded. */
  clients: ClientOption[] | null; appointmentTypes: AppointmentTypeOption[];
  /** Confirms a finished action in the app-wide toast, which outlives the control that started it. */
  notify: (message: string) => void;
};

const Context = createContext<AppointmentWorkspace>({ clients: [], appointmentTypes: [], notify: () => {} });
export const AppointmentWorkspaceProvider = Context.Provider;
export const useAppointmentWorkspace = () => useContext(Context);
