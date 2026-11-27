import { NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/auth';
import { z } from 'zod';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user, profile } = await getCurrentProfile();
  if (!user || profile?.role !== 'admin') return new NextResponse(null, { status: 403 });
  const parsed = z.string().uuid().safeParse((await params).id);
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const { data, error } = await supabase.from('agenda_imports').select('filename,sheet_name,source_hash,source_data,created_at').eq('id', parsed.data).single();
  if (error || !data) return new NextResponse(null, { status: 404 });
  return NextResponse.json(data, { headers: { 'Content-Disposition': 'attachment; filename="agenda-audit.json"', 'Cache-Control': 'private, no-store' } });
}
