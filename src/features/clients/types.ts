export type Client = {
  id: string;
  profile_id: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  cpf: string | null;
  birth_date: string | null;
  birthday_month: number | null;
  birthday_day: number | null;
  invoice_required: boolean;
  billing_day: number | null;
  preferred_onsite_weekdays: number[];
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  notes: string | null;
  default_remote_price: number | null;
  default_onsite_price: number | null;
  created_at: string;
  updated_at: string;
};

export type ClientOption = Pick<Client, 'id' | 'full_name' | 'phone' | 'cpf' | 'default_remote_price' | 'default_onsite_price'>;
