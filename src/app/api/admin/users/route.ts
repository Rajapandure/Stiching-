import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createServerSupabase } from '../../../../lib/supabase/server';

function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

async function requireAdmin() {
  const supabase = await createServerSupabase();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, username, role, is_active')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'admin' || !profile.is_active) return null;
  return profile;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const service = getServiceClient();
  const { data, error } = await service
    .from('profiles')
    .select('id, username, role, assigned_line, display_name, is_active, updated_at')
    .order('role', { ascending: true })
    .order('assigned_line', { ascending: true, nullsFirst: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ users: data });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const body = await req.json();
  const { userId, displayName, newPassword, isActive } = body as {
    userId: string;
    displayName?: string;
    newPassword?: string;
    isActive?: boolean;
  };

  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  if (newPassword && newPassword.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
  }

  const service = getServiceClient();

  if (newPassword) {
    const { error: pwdErr } = await service.auth.admin.updateUserById(userId, {
      password: newPassword
    });
    if (pwdErr) {
      return NextResponse.json({ error: pwdErr.message }, { status: 400 });
    }
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof displayName === 'string' && displayName.trim()) {
    updates.display_name = displayName.trim();
  }
  if (typeof isActive === 'boolean' && userId !== admin.id) {
    updates.is_active = isActive;
  }

  const { error: profErr } = await service
    .from('profiles')
    .update(updates)
    .eq('id', userId);

  if (profErr) {
    return NextResponse.json({ error: profErr.message }, { status: 500 });
  }

  await service.from('audit_logs').insert({
    actor_id: admin.id,
    actor_username: admin.username,
    action: newPassword ? 'ADMIN_RESET_PASSWORD' : 'ADMIN_UPDATE_USER',
    target_scope: userId,
    details: { updatedDisplayName: Boolean(displayName), toggledActive: typeof isActive === 'boolean' }
  });

  return NextResponse.json({ ok: true });
}
