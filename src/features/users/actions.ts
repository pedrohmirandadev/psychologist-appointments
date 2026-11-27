'use server';

import { createSupabaseServiceClient } from '@/lib/supabase/service';
import { userCreateSchema } from '@/lib/validators';
import { revalidatePath } from 'next/cache';
import { requireAdminAction } from '@/lib/auth';

export async function createUserAction(input: unknown) {
  const data = userCreateSchema.parse(input);
  await requireAdminAction();
  const supabase = createSupabaseServiceClient();

  const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
    email: data.email,
    password: data.password,
    email_confirm: true,
    user_metadata: {
      full_name: data.fullName,
      phone: data.phone ?? '',
      role: data.role,
    },
  });

  if (authError) throw new Error(authError.message);
  if (!authUser.user) throw new Error('Usuário não foi criado.');

  const { error: profileError } = await supabase.from('profiles').upsert({
    id: authUser.user.id,
    full_name: data.fullName,
    phone: data.phone ?? null,
    avatar_url: null,
    role: data.role,
  } as any);

  if (profileError) throw new Error(profileError.message);

  revalidatePath('/users');
  return { ok: true };
}
