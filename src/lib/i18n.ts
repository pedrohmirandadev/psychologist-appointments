export const locales = ['pt-BR', 'en-US'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'pt-BR';

export const dictionaries = {
  'pt-BR': {
    appName: 'Visão Sistêmica',
    appSubtitle: 'Clínica psicológica',
    nav: {
      dashboard: 'Painel',
      calendar: 'Calendário',
      appointments: 'Agendamentos',
      availability: 'Disponibilidade',
      reports: 'Relatórios',
      users: 'Usuários',
      settings: 'Configurações',
    },
    actions: {
      newAppointment: 'Novo agendamento',
      filters: 'Filtros',
      save: 'Salvar',
      cancel: 'Cancelar',
      approve: 'Aprovar',
      reject: 'Rejeitar',
      blockTime: 'Bloquear horário',
    },
    dashboard: {
      welcome: 'Gestão de agendamentos moderna, intuitiva e poderosa.',
      hero: 'Uma plataforma completa para administrar clientes, horários, tipos de atendimento e finanças com uma experiência premium.',
    },
  },
  'en-US': {
    appName: 'Systemic Vision',
    appSubtitle: 'Psychology clinic',
    nav: {
      dashboard: 'Dashboard',
      calendar: 'Calendar',
      appointments: 'Appointments',
      availability: 'Availability',
      reports: 'Reports',
      users: 'Users',
      settings: 'Settings',
    },
    actions: {
      newAppointment: 'New appointment',
      filters: 'Filters',
      save: 'Save',
      cancel: 'Cancel',
      approve: 'Approve',
      reject: 'Reject',
      blockTime: 'Block time',
    },
    dashboard: {
      welcome: 'Modern, intuitive, powerful appointment management.',
      hero: 'A complete platform to manage clients, schedules, appointment types, and finances with a premium experience.',
    },
  },
} as const;

export type Dictionary = (typeof dictionaries)[Locale];

export function getDictionary(locale: Locale = defaultLocale): Dictionary {
  return dictionaries[locale] ?? dictionaries[defaultLocale];
}
