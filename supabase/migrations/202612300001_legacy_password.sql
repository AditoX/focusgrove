-- Only the server that validated the password with Firebase may adopt it.
create table if not exists fg_import.pending_passwords (
  user_id uuid primary key references auth.users(id) on delete cascade,
  original_hash text not null
);
revoke all on fg_import.pending_passwords from public, anon, authenticated;
create or replace function public.adopt_focus_password(old_uid text, old_email text, pass text, verified boolean)
returns boolean language sql security definer set search_path = '' as $$
  with changed as (
    update auth.users set encrypted_password = extensions.crypt(pass, extensions.gen_salt('bf', 10)),
      email_confirmed_at = case when verified then coalesce(email_confirmed_at, now()) else email_confirmed_at end,
      updated_at = now()
    where raw_app_meta_data->>'firebase_uid' = old_uid and lower(email) = lower(old_email)
      and exists (select 1 from fg_import.pending_passwords p
        where p.user_id = auth.users.id and p.original_hash = coalesce(auth.users.encrypted_password,'')) and (banned_until is null or banned_until < now())
    returning id
  ) select exists(select from changed)
$$;
revoke all on function public.adopt_focus_password(text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.adopt_focus_password(text,text,text,boolean) to service_role;
