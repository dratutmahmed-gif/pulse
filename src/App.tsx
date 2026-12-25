import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Search, Send, Moon, Sun, MessageCircle, LogOut, Menu, X, Zap } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Chat = { id: string; title: string; preview: string; time: string; unread?: number; online?: boolean; color: string };
type Message = { id: string; body: string; created_at: string; sender_id?: string; mine: boolean };

const initialChats: Chat[] = [
  { id: "demo-1", title: "Команда Pulse", preview: "Добро пожаловать в Pulse 👋", time: "12:42", unread: 2, online: true, color: "violet" },
  { id: "demo-2", title: "Александр", preview: "Отправил тебе файл", time: "11:18", online: true, color: "blue" },
  { id: "demo-3", title: "Дизайн и идеи", preview: "Мария: выглядит отлично!", time: "Вчера", color: "pink" },
  { id: "demo-4", title: "Илья", preview: "Увидимся позже", time: "Вт", color: "green" },
];

export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [tab, setTab] = useState("messages");
  const [active, setActive] = useState("demo-1");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [chats, setChats] = useState(isSupabaseConfigured ? [] : initialChats);
  const [messages, setMessages] = useState<Record<string, Message[]>>(isSupabaseConfigured ? {} : {
    "demo-1": [
      { id: "1", body: "Добро пожаловать в Pulse 👋", created_at: "12:35", mine: false },
      { id: "2", body: "Это пространство для твоих разговоров. Здесь будет удобно общаться с друзьями и командами.", created_at: "12:36", mine: false },
      { id: "3", body: "Класс! Интерфейс уже выглядит круто.", created_at: "12:40", mine: true },
      { id: "4", body: "Мы только начинаем. Подключи Supabase, чтобы включить настоящие аккаунты и синхронизацию.", created_at: "12:42", mine: false },
    ]
  });
  const [session, setSession] = useState<any>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (!next) { setChats([]); setMessages({}); setActive(""); setDraft(""); setRecovery(false); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) return;
    const me = session.user.id;
    const toMessage = (m: any): Message => ({ ...m, mine: m.sender_id === me, created_at: new Date(m.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) });
    const add = (m: any) => setMessages(prev => {
      const list = prev[m.conversation_id] || [];
      return list.some(x => x.id === m.id) ? prev : { ...prev, [m.conversation_id]: [...list, toMessage(m)] };
    });
    const load = async () => {
      const [c, m] = await Promise.all([
        supabase!.from("conversations").select("id,title").order("created_at"),
        supabase!.from("messages").select("id,body,created_at,sender_id,conversation_id").order("created_at", { ascending: false }).limit(500),
      ]);
      if (c.error || m.error) { alert("Не удалось загрузить чаты. Проверьте интернет и обновите страницу."); return; }
      setChats(c.data.map((x: any) => ({ id: x.id, title: x.title || "Личный чат", preview: "", time: "", color: "violet" })));
      setActive(c.data[0]?.id || "");
      [...m.data].reverse().forEach(add);
    };
    void load();
    const channel = supabase.channel("pulse-messages")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, p => add(p.new))
      .subscribe();
    return () => { void supabase!.removeChannel(channel); };
  }, [session?.user?.id]);

  const filtered = useMemo(() => chats.filter(c => c.title.toLowerCase().includes(query.toLowerCase())), [chats, query]);
  const activeChat = chats.find(c => c.id === active) || chats[0] || { id: "", title: "Нет чатов", preview: "", time: "", color: "violet", online: false };
  const currentMessages = messages[active] || [];

  async function authenticate(e: FormEvent) {
    e.preventDefault(); setAuthError(""); setAuthBusy(true);
    if (!supabase) { setAuthError("Сначала добавь настройки Supabase в файл .env."); setAuthBusy(false); return; }
    const result = authMode === "signup"
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) setAuthError(result.error.message);
    else if (authMode === "signup" && !result.data.session) setAuthError("Проверь почту и подтверди регистрацию.");
    setAuthBusy(false);
  }

  async function resetPassword() {
    if (!email) { setAuthError("Введите электронную почту."); return; }
    const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    setAuthError(error ? error.message : "Если такой аккаунт есть, мы отправили письмо со ссылкой.");
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    const { error } = await supabase!.auth.updateUser({ password });
    if (error) setAuthError(error.message); else { setRecovery(false); setPassword(""); setAuthError(""); }
  }

  if (recovery) return (
    <main className={`auth-page ${theme}`}><form className="auth-card" onSubmit={savePassword}>
      <h1>Новый пароль</h1>
      <label>Пароль<input type="password" minLength={6} required value={password} onChange={e => setPassword(e.target.value)}/></label>
      {authError && <div className="error">{authError}</div>}
      <button className="primary full">Сохранить пароль</button>
    </form></main>
  );

  async function sendMessage(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim(); if (!body || !active) return;
    if (supabase && session?.user && !active.startsWith("demo-")) {
      const { error } = await supabase.from("messages").insert({ conversation_id: active, sender_id: session.user.id, body });
      if (error) { alert(`Не удалось отправить сообщение: ${error.message}`); return; }
    } else {
      const message = { id: crypto.randomUUID(), body, created_at: new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }), mine: true };
      setMessages(prev => ({ ...prev, [active]: [...(prev[active] || []), message] }));
      setChats(prev => prev.map(c => c.id === active ? { ...c, preview: body, time: "Сейчас" } : c));
    }
    setDraft("");
  }

  if (!session && isSupabaseConfigured) return (
    <main className={`auth-page ${theme}`}>
      <button className="theme-float" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun/> : <Moon/>}</button>
      <form className="auth-card" onSubmit={authenticate}>
        <div className="brand-mark"><Zap size={23} fill="currentColor"/></div><div className="brand-name">pulse<span>.</span></div>
        <h1>{authMode === "login" ? "С возвращением" : "Создать аккаунт"}</h1>
        <p>Твои разговоры — в одном ритме.</p>
        <label>Электронная почта<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com"/></label>
        <label>Пароль<input type="password" minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="Не менее 6 символов"/></label>
        {authError && <div className="error">{authError}</div>}
        <button className="primary full" disabled={authBusy}>{authBusy ? "Подождите…" : authMode === "login" ? "Войти" : "Зарегистрироваться"}</button>
        {authMode === "login" && <button type="button" className="text-button" onClick={resetPassword}>Забыли пароль?</button>}
        <button type="button" className="text-button" onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")}>{authMode === "login" ? "Нет аккаунта? Создать" : "Уже есть аккаунт? Войти"}</button>
      </form>
    </main>
  );

  return (
    <main className={`app-shell ${theme}`}>
      <aside className={`sidebar ${mobileOpen ? "mobile-visible" : ""}`}>
        <div className="side-top"><div className="brand"><div className="brand-mark"><Zap size={20} fill="currentColor"/></div><span>pulse<span className="dot">.</span></span></div><button className="icon-btn mobile-close" onClick={() => setMobileOpen(false)}><X/></button></div>
        <div className="profile-strip"><div className="avatar self">Я</div><div className="profile-copy"><b>{session?.user?.email?.split("@")[0] || "Гость Pulse"}</b><small><i className="status-dot"/> {session ? "В сети" : "Демо-режим интерфейса"}</small></div></div>
        <div className="search-wrap"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Поиск чатов"/></div>
        <div className="section-heading"><span>СООБЩЕНИЯ</span></div>
        <div className="chat-list">{filtered.map(chat => <button key={chat.id} className={`chat-item ${active === chat.id ? "selected" : ""}`} onClick={() => {setActive(chat.id); setMobileOpen(false);}}>
          <div className={`avatar ${chat.color}`}>{chat.title.slice(0,1)}</div><div className="chat-copy"><div className="chat-line"><b>{chat.title}</b><time>{chat.time}</time></div><div className="chat-line"><span>{chat.preview}</span>{chat.unread && <em>{chat.unread}</em>}</div></div>
        </button>)}</div>
        <div className="sidebar-bottom"><button className={`nav-item ${tab === "messages" ? "active" : ""}`} onClick={() => setTab("messages")}><MessageCircle size={18}/>Сообщения</button><div className="bottom-actions"><button className="icon-btn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} title="Сменить тему">{theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>}</button>{session && <button className="icon-btn" onClick={() => supabase?.auth.signOut()} title="Выйти"><LogOut size={18}/></button>}<span className="version">PULSE / 01</span></div></div>
      </aside>
      {mobileOpen && <div className="scrim" onClick={() => setMobileOpen(false)}/>}
      <section className="conversation">
        <header className="conversation-header"><button className="icon-btn menu-btn" onClick={() => setMobileOpen(true)}><Menu/></button><div className={`avatar ${activeChat.color}`}>{activeChat.title.slice(0,1)}</div><div className="header-person"><b>{activeChat.title}</b>{activeChat.online && <small>● Сейчас в сети</small>}</div></header>
        <div className="messages-area"><div className="date-divider"><span>СЕГОДНЯ</span></div>
          {currentMessages.map((m, i) => <div key={m.id} className={`message-row ${m.mine ? "mine" : ""}`}><div className="message-bubble">{!m.mine && <b className="sender">{activeChat.title}</b>}<p>{m.body}</p><time>{m.created_at}</time></div></div>)}
          {!currentMessages.length && <div className="empty-chat"><div className="empty-icon"><MessageCircle/></div><b>Пока нет сообщений</b><span>Начни разговор — отправь первое сообщение.</span></div>}
        </div>
        <form className="composer" onSubmit={sendMessage}><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Написать сообщение…" aria-label="Текст сообщения"/><span className="composer-hint">Enter ↵</span><button className="send-btn" disabled={!draft.trim()} aria-label="Отправить"><Send size={18}/></button></form>
        <div className="secure-note"><span>✦</span> Pulse — пространство для общения</div>
      </section>
      <aside className="info-panel"><div className="info-top"><span>ИНФОРМАЦИЯ</span></div><div className={`large-avatar ${activeChat.color}`}>{activeChat.title.slice(0,1)}</div><h2>{activeChat.title}</h2>{activeChat.online && <p>В сети</p>}<div className="info-stats"><div><b>{currentMessages.length}</b><span>сообщений</span></div><div><b>—</b><span>медиафайлов</span></div></div><div className="info-section"><span>О ЧАТЕ</span><p>Здесь появится информация о собеседнике, общие медиафайлы и настройки чата.</p></div><div className="info-footer">PULSE MESSENGER <span>v1.0.0</span></div></aside>
      {!isSupabaseConfigured && <div className="setup-banner"><span>●</span> Сейчас открыт предварительный интерфейс. Подключи Supabase по инструкции в README, чтобы включить реальные аккаунты и сообщения.</div>}
    </main>
  );
}
