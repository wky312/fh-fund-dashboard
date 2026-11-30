-- 後台設定（推薦基金／推薦組合／聯絡資訊）。專案：FHactiveETF（與其他站共用，所以只加這一張表＋一個函式）。
-- 安全模型：
--   * site_settings 開 RLS，anon 只有 select（內容本來就是公開網頁上的文字）；沒有 insert/update/delete 政策 → 不能直接寫。
--   * 寫入只能呼叫 save_site_setting(p_secret, ...)：secret 存在 fh_private（不暴露在 API），且只放在 Vercel 伺服器端環境變數 ADMIN_RPC_SECRET。
--   * 管理密碼（ADMIN_PASSWORD）只在 Next.js 伺服器端驗證，登入後才會帶 secret 呼叫此函式。

create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;

drop policy if exists "site_settings public read" on public.site_settings;
create policy "site_settings public read" on public.site_settings
  for select to anon, authenticated using (true);

create schema if not exists fh_private;
revoke all on schema fh_private from public, anon, authenticated;
create table if not exists fh_private.admin_secret (
  id     int primary key default 1 check (id = 1),
  secret text not null
);
revoke all on fh_private.admin_secret from public, anon, authenticated;

create or replace function public.save_site_setting(p_secret text, p_key text, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_key not in ('featured', 'contact', 'portfolios') then
    raise exception 'invalid key';
  end if;
  if not exists (select 1 from fh_private.admin_secret s where s.secret = p_secret) then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  insert into public.site_settings (key, value, updated_at) values (p_key, p_value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
end
$$;
revoke all on function public.save_site_setting(text, text, jsonb) from public;
grant execute on function public.save_site_setting(text, text, jsonb) to anon, authenticated;

-- 設定 secret（只做一次；值不要進 git）：
--   insert into fh_private.admin_secret (id, secret) values (1, '<隨機字串>')
--   on conflict (id) do update set secret = excluded.secret;
