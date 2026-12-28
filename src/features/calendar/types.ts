export type CalendarView = 'day' | 'week' | 'month' | 'continuous';
export type CalendarLocale = 'pt-BR' | 'en-US';
export type CalendarStatus = 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';
export type CalendarEvent = {
  id: string;
  /** What the calendar shows: the written title or "client - service". */
  title: string;
  /** The title as written; null when there is none. */
  rawTitle: string | null;
  clientId: string; appointmentTypeId: string | null; priceValue: number; priceConfirmed: boolean;
  start: Date; end: Date; status: CalendarStatus; type: string; typeColor?: string;
  person: string; price: string; description?: string | null; notes?: string | null; location?: string | null;
  meetingUrl?: string | null; isRemote: boolean; modalityConfirmed: boolean; importReviewUrl?: string;
};
export type CalendarBlock = { id: string; title: string; start: Date; end: Date };
export type CalendarSlice = { startDate: string; endDate: string; events: CalendarEvent[]; blocks: CalendarBlock[] };
export type CalendarFilterOptions = { types: string[]; people: string[] };
