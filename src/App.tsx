import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Settings,
  MessageSquare,
  Users,
  Save,
  RefreshCcw,
  CheckCircle2,
  AlertCircle,
  LayoutDashboard,
  Bot
} from 'lucide-react';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function App() {
  const [activeTab, setActiveTab] = useState<'settings' | 'leads'>('settings');
  const [settings, setSettings] = useState<any>(null);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error', msg: string } | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    const { data: settingsData } = await supabase.from('bot_settings').select('*').eq('id', 'default').single();
    const { data: leadsData } = await supabase.from('leads').select('*').order('created_at', { ascending: false });

    setSettings(settingsData);
    setLeads(leadsData || []);
    setLoading(false);
  }

  async function handleSave() {
    setSaving(true);
    const { error } = await supabase
      .from('bot_settings')
      .upsert({ ...settings, updated_at: new Date() });

    if (error) {
      setStatus({ type: 'error', msg: 'Failed to save settings' });
    } else {
      setStatus({ type: 'success', msg: 'Settings updated successfully!' });
      setTimeout(() => setStatus(null), 3000);
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center">
        <RefreshCcw className="w-8 h-8 text-primary-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200">
      {/* Sidebar */}
      <div className="fixed left-0 top-0 h-full w-64 glass border-r border-slate-800 p-6 flex flex-col gap-8">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary-500 rounded-lg shadow-lg shadow-primary-500/20">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight gradient-text">Bot Manager</h1>
        </div>

        <nav className="flex flex-col gap-2">
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'settings' ? 'bg-primary-500/10 text-primary-400 border border-primary-500/20' : 'hover:bg-slate-800/50 text-slate-400'}`}
          >
            <Settings className="w-5 h-5" />
            <span className="font-medium">Settings</span>
          </button>
          <button
            onClick={() => setActiveTab('leads')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'leads' ? 'bg-primary-500/10 text-primary-400 border border-primary-500/20' : 'hover:bg-slate-800/50 text-slate-400'}`}
          >
            <Users className="w-5 h-5" />
            <span className="font-medium">Captured Leads</span>
          </button>
        </nav>
      </div>

      {/* Main Content */}
      <main className="ml-64 p-10 max-w-6xl">
        <header className="mb-10 flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold text-white mb-2">
              {activeTab === 'settings' ? 'Bot Configuration' : 'Lead Generation'}
            </h2>
            <p className="text-slate-400">
              {activeTab === 'settings' ? 'Customize how your bot interacts with users.' : 'Review and manage potential clients captured by the bot.'}
            </p>
          </div>

          {activeTab === 'settings' && (
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-white px-6 py-2.5 rounded-xl transition-all shadow-lg shadow-primary-600/20 font-semibold"
            >
              {saving ? <RefreshCcw className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
              Save Changes
            </button>
          )}
        </header>

        {status && (
          <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 border ${status.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'}`}>
            {status.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            {status.msg}
          </div>
        )}

        {activeTab === 'settings' ? (
          <div className="grid gap-8">
            <section className="glass rounded-2xl p-8">
              <div className="flex items-center gap-3 mb-6">
                <MessageSquare className="w-6 h-6 text-primary-400" />
                <h3 className="text-xl font-bold">Greetings & Menus</h3>
              </div>

              <div className="grid gap-6">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-2">Welcome Message (Arabic Support)</label>
                  <textarea
                    value={settings?.welcome_text || ''}
                    onChange={(e) => setSettings({ ...settings, welcome_text: e.target.value })}
                    className="w-full bg-[#1e293b]/50 border border-slate-700 rounded-xl p-4 text-white focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all"
                    rows={3}
                    dir="rtl"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-2">Quick Replies (JSON Object)</label>
                  <textarea
                    value={JSON.stringify(settings?.quick_replies, null, 2) || '[]'}
                    onChange={(e) => {
                      try {
                        setSettings({ ...settings, quick_replies: JSON.parse(e.target.value) });
                      } catch (e) { }
                    }}
                    className="w-full font-mono text-sm bg-slate-950/50 border border-slate-700 rounded-xl p-4 text-blue-400 focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all"
                    rows={6}
                    dir="ltr"
                  />
                  <p className="mt-2 text-xs text-slate-500">Edit only if you understand the Messenger Button structure.</p>
                </div>
              </div>
            </section>

            <section className="glass rounded-2xl p-8">
              <div className="flex items-center gap-3 mb-6">
                <Bot className="w-6 h-6 text-primary-400" />
                <h3 className="text-xl font-bold">AI Personality</h3>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">System Instruction (Gemini)</label>
                <textarea
                  value={settings?.system_prompt || ''}
                  onChange={(e) => setSettings({ ...settings, system_prompt: e.target.value })}
                  className="w-full bg-[#1e293b]/50 border border-slate-700 rounded-xl p-4 text-white focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all"
                  rows={4}
                  dir="rtl"
                />
                <p className="mt-2 text-xs text-slate-500 italic">Describe how the AI should behave (e.g., Dental Assistant, friendly, emojis).</p>
              </div>
            </section>
          </div>
        ) : (
          <div className="glass rounded-2xl overflow-hidden border border-slate-800">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-800/50 text-slate-400 text-sm">
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider">Date</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider">Name</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider">Phone</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider">Last Activity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {leads.length > 0 ? leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-800/30 transition-all group">
                    <td className="px-6 py-4 text-sm text-slate-400">
                      {new Date(lead.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 font-medium text-white">{lead.name}</td>
                    <td className="px-6 py-4 text-primary-400 font-mono">{lead.phone}</td>
                    <td className="px-6 py-4 text-slate-400 text-sm truncate max-w-xs">{lead.last_message}</td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-20 text-center text-slate-500">
                      No leads captured yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
