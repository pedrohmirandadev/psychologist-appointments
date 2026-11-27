import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatStrip } from '@/components/ui/stat-strip';
import { Tag } from '@/components/ui/status-badge';
import { CreateUserForm } from '@/features/users/components/create-user-form';
import { requireAdminPage } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { createSupabaseServiceClient } from '@/lib/supabase/service';

export const metadata: Metadata = { title: 'Contas de acesso' };

export default async function UsersPage() {
  const locale = await getRequestLocale();
  await requireAdminPage();
  const service = createSupabaseServiceClient();
  const [{ data: profileRows }, { data: authUsers }] = await Promise.all([
    service.from('profiles').select('id,full_name,phone,role,created_at').order('created_at', { ascending: false }),
    service.auth.admin.listUsers({ page: 1, perPage: 100 }),
  ]);
  const emailMap = new Map((authUsers?.users ?? []).map((user) => [user.id, user.email ?? '']));
  const users = (profileRows ?? []).map((profile) => ({ ...profile, email: emailMap.get(profile.id) ?? '' }));
  const pt = locale === 'pt-BR';
  return (
    <div className="space-y-8">
      <PageHeader title={pt ? 'Contas de acesso' : 'Access accounts'} description={pt ? 'Quem pode entrar na plataforma. O cadastro de clientes, sem login, fica na página Clientes.' : 'Who can sign in to the platform. Client records without a login live on the Clients page.'} />
      <StatStrip label={pt ? 'Resumo' : 'Summary'} items={[
        { label: pt ? 'Contas' : 'Accounts', value: users.length },
        { label: pt ? 'Clientes com acesso' : 'Clients with access', value: users.filter((user) => user.role === 'client').length },
        { label: pt ? 'Administradores' : 'Administrators', value: users.filter((user) => user.role === 'admin').length },
      ]} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Card>
          <CardHeader><CardTitle>{pt ? 'Contas' : 'Accounts'}</CardTitle></CardHeader>
          <CardContent className={users.length ? 'p-0' : undefined}>
            {users.length ? (
              <ul className="divide-y divide-line">
                {users.map((profile) => (
                  <li key={profile.id} className="flex items-center gap-3 px-5 py-3.5">
                    <Avatar name={profile.full_name || profile.email} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{profile.full_name || (pt ? 'Sem nome' : 'Unnamed')}</p>
                      <p className="truncate text-sm text-muted">{[profile.email, profile.phone].filter(Boolean).join(' · ') || (pt ? 'Sem contato' : 'No contact details')}</p>
                    </div>
                    {profile.role === 'admin'
                      ? <Tag className="bg-primary/10 text-accent">{pt ? 'Administração' : 'Admin'}</Tag>
                      : <Tag>{pt ? 'Cliente' : 'Client'}</Tag>}
                  </li>
                ))}
              </ul>
            ) : <EmptyState compact icon={ShieldCheck} title={pt ? 'Nenhuma conta ainda' : 'No accounts yet'} />}
          </CardContent>
        </Card>
        <Card className="xl:sticky xl:top-20">
          <CardHeader><div><CardTitle>{pt ? 'Criar conta de acesso' : 'Create an access account'}</CardTitle><CardDescription>{pt ? 'A pessoa entra com a senha temporária definida aqui.' : 'The person signs in with the temporary password you set here.'}</CardDescription></div></CardHeader>
          <CardContent><CreateUserForm locale={locale} /></CardContent>
        </Card>
      </div>
    </div>
  );
}
