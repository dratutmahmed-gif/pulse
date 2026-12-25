-- Запустить после schema.sql. Повторный запуск безопасен.
begin;
-- Чаты и участники создаются только через функцию ниже
drop policy if exists "Signed-in users can create conversations" on public.conversations;
drop policy if exists "Conversation creator can add members" on public.conversation_members;

-- Менять можно только текст своего сообщения в чате, где ты участник
revoke update on public.messages from anon, authenticated;
grant update (body) on public.messages to authenticated;
drop policy if exists "Authors can edit own messages" on public.messages;
create policy "Authors can edit own messages" on public.messages for update to authenticated
  using (sender_id = auth.uid() and public.is_conversation_member(conversation_id))
  with check (sender_id = auth.uid() and public.is_conversation_member(conversation_id));
drop policy if exists "Authors can delete own messages" on public.messages;
create policy "Authors can delete own messages" on public.messages for delete to authenticated
  using (sender_id = auth.uid() and public.is_conversation_member(conversation_id));

-- Серверное время и ограничение спама: 20 сообщений за 10 секунд
create or replace function public.guard_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then new.edited_at := now(); return new; end if;
  perform pg_advisory_xact_lock(hashtext(new.sender_id::text));
  if (select count(*) from messages where sender_id = new.sender_id
      and created_at > now() - interval '10 seconds') >= 20 then
    raise exception 'Слишком много сообщений, подождите немного';
  end if;
  new.created_at := now(); new.edited_at := null; return new;
end $$;
drop trigger if exists guard_message on public.messages;
create trigger guard_message before insert or update on public.messages
  for each row execute function public.guard_message();
create index if not exists messages_sender_idx on public.messages(sender_id, created_at);

-- Личный чат по username (для следующего этапа)
create or replace function public.start_direct_chat(target_username text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); other uuid; chat uuid;
begin
  select id into other from profiles where lower(username) = lower(target_username) limit 1;
  if me is null or other is null or other = me then raise exception 'Пользователь не найден'; end if;
  perform pg_advisory_xact_lock(hashtext(least(me, other)::text || greatest(me, other)::text));
  select c.id into chat from conversations c
    join conversation_members a on a.conversation_id = c.id and a.user_id = me
    join conversation_members b on b.conversation_id = c.id and b.user_id = other
    where not c.is_group limit 1;
  if chat is null then
    insert into conversations (created_by) values (me) returning id into chat;
    insert into conversation_members (conversation_id, user_id) values (chat, me), (chat, other);
  end if;
  return chat;
end $$;
revoke execute on function public.start_direct_chat(text) from public, anon;
grant execute on function public.start_direct_chat(text) to authenticated;
commit;
