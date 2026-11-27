import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { intakeClientRow, intakePayloadSchema, isAuthorizedIntake, normalizeCpf, validDate } from '@/features/intake/intake';
import { createSupabaseServiceClient } from '@/lib/supabase/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 64 * 1024;
const CLIENT_COLUMNS = 'id,full_name,email,phone,birth_date,address,emergency_contact_name,emergency_contact_phone,notes';

/**
 * Receives a patient's intake form and creates (or updates, matched by CPF) their client record.
 * Called server-to-server by the form app with `Authorization: Bearer <INTAKE_WEBHOOK_SECRET>`.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.INTAKE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'Intake is not configured.' }, { status: 503 });
  if (!isAuthorizedIntake(request.headers.get('authorization'), secret)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return NextResponse.json({ error: 'Payload too large.' }, { status: 413 });
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  const parsed = intakePayloadSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid intake.', issues: parsed.error.issues.map((issue) => issue.path.join('.')) }, { status: 400 });

  const payload = parsed.data;
  const receivedAt = payload.submittedAt ? new Date(payload.submittedAt) : new Date();
  const cpf = normalizeCpf(payload.cpf);
  const birthDate = validDate(payload.birthDate);
  const supabase = createSupabaseServiceClient();

  /** Match on CPF; without a valid CPF, only on the exact same name and birth date (never a fuzzy match). */
  async function findExisting() {
    if (cpf) {
      const { data, error } = await supabase.from('clients').select(CLIENT_COLUMNS).eq('cpf', cpf).maybeSingle();
      if (error) throw error;
      return data;
    }
    if (!birthDate) return null;
    const name = payload.name.replace(/\s+/g, ' ').replace(/[\\%_]/g, '\\$&');
    const { data, error } = await supabase.from('clients').select(CLIENT_COLUMNS).ilike('full_name', name).eq('birth_date', birthDate).limit(2);
    if (error) throw error;
    return data?.length === 1 ? data[0] : null;
  }

  try {
    let existing = await findExisting();
    if (!existing) {
      const { data, error } = await supabase.from('clients').insert(intakeClientRow(payload, null, receivedAt)).select('id').single();
      if (!error) return done(data.id, 'created');
      if (error.code !== '23505') throw error;
      existing = await findExisting(); // a concurrent submission created it first
      if (!existing) throw error;
    }
    const { error } = await supabase.from('clients').update(intakeClientRow(payload, existing, receivedAt)).eq('id', existing.id);
    if (error) throw error;
    return done(existing.id, 'updated');
  } catch (error) {
    console.error('Intake failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not save the client.' }, { status: 500 });
  }
}

function done(clientId: string, status: 'created' | 'updated') {
  for (const path of ['/clients', '/dashboard']) revalidatePath(path);
  return NextResponse.json({ clientId, status }, { status: status === 'created' ? 201 : 200 });
}
