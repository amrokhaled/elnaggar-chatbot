create table if not exists public.chat_sessions (
  facebook_id text primary key,
  current_step text not null default 'idle',
  temp_data jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

-- Enable RLS
alter table public.chat_sessions enable row level security;

-- Create policy for service_role/edge functions
create policy "Allow all for service_role" on public.chat_sessions
  for all using (true) with check (true);
