// Emails a user when a possible match is recorded.
// Triggered by a Database Webhook on INSERT into public.notifications.
// Secrets needed: WEBHOOK_SECRET, RESEND_API_KEY, MAIL_FROM, APP_URL
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const secret = Deno.env.get('WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-webhook-secret') !== secret) return new Response('forbidden', { status: 403 });

  const { record } = await req.json();
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: note } = await db.from('notifications').select('user_id,item_id').eq('id', record.id).single();
  if (!note) return new Response('no alert');
  const { data: pref } = await db.from('private_contacts').select('email_alerts').eq('user_id', note.user_id).single();
  if (!pref?.email_alerts) return new Response('opted out');
  const { data: item } = await db.from('items').select('name,location,item_type,hidden').eq('id', note.item_id).single();
  const { data: account } = await db.auth.admin.getUserById(note.user_id);
  if (!item || item.hidden || !account.user?.email) return new Response('skipped');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('MAIL_FROM'),
      to: account.user.email,
      subject: 'LOOP: a possible match for your report',
      text: `A new ${item.item_type} report may match yours: ${item.name}, ${item.location}.\n\n` +
        `Open it: ${Deno.env.get('APP_URL')}#/item/${note.item_id}\n\nTurn these emails off in your LOOP profile.`
    })
  });
  return new Response(res.ok ? 'sent' : 'mail failed', { status: res.ok ? 200 : 502 });
});
