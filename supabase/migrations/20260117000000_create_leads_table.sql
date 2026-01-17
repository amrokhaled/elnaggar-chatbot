create table if not exists public.leads (
  id uuid default gen_random_uuid() primary key,
  created_at timestamptz default now(),
  name text,
  phone text,
  messenger_id text unique,
  last_message text
);

-- Enable RLS
alter table public.leads enable row level security;

-- Create policy to allow the edge function to handle data (service_role bypasses as well)
create policy "Allow service_role access" on public.leads
  for all using (true) with check (true);
