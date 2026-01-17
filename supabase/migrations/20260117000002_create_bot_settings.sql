create table if not exists public.bot_settings (
  id text primary key default 'default',
  welcome_text text not null default 'أهلاً بك.. تحب أساعدك إزاي النهاردة؟',
  quick_replies jsonb default '[{"content_type": "text", "title": "📅 حجز موعد", "payload": "BTN_BOOKING"}, {"content_type": "text", "title": "❓ استفسار أو شكوى", "payload": "BTN_INQUIRY"}]'::jsonb,
  system_prompt text not null default 'أنت مساعد ذكي في عيادة دكتور محمد النجار للأسنان. رد بأسلوب مصري ودي ومحترم واستخدم ايموجي.',
  updated_at timestamptz default now()
);

-- Insert initial data
insert into public.bot_settings (id, welcome_text, system_prompt)
values ('default', 'أهلاً بك في عيادة د. محمد النجار 🦷.. تحب أساعدك إزاي النهاردة؟', 'أنت مساعد ذكي في عيادة دكتور محمد النجار للأسنان. رد بأسلوب مصري ودي ومحترم واستخدم ايموجي. ساعد المرضى في استفساراتهم الطبية البسيطة أو العامة عن العيادة.')
on conflict (id) do nothing;

-- Enable RLS
alter table public.bot_settings enable row level security;

-- Create policy
create policy "Allow all for service_role" on public.bot_settings
  for all using (true) with check (true);
