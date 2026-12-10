import { redirect } from 'next/navigation';
import { AdminLoginForm } from '@/components/admin/admin-login-form';
import { getAdminAccessState } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  const access = await getAdminAccessState();

  if (access.status === 'authorized') {
    redirect('/admin');
  }

  return <AdminLoginForm />;
}
