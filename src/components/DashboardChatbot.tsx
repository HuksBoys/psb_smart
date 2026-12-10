import { AnimatePresence, motion } from 'motion/react';
import React, { Fragment, useEffect, useRef, useState } from 'react';
import { useSpk } from '../context/SpkContext';
import { Icon } from './Icon';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
}

const STARTER_PROMPTS = [
  'Ringkasan kuota dan sebaran kelas saat ini?',
  'Siapa siswa peringkat 1 sementara?',
  'Siapa saja yang berkasnya masih menunggu?',
  'Cek bobot semua kriteria SMART sekarang',
];

function renderFormattedLine(line: string, lineKey: string) {
  // Safely render **bold** spans without innerHTML
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Fragment key={lineKey}>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={idx} className="font-semibold text-on-surface">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <Fragment key={idx}>{part}</Fragment>;
      })}
    </Fragment>
  );
}

function renderSafeMessage(text: string) {
  const lines = text.split('\n');
  return (
    <div className="flex flex-col gap-1">
      {lines.map((rawLine, i) => {
        const line = rawLine.trimEnd();
        if (!line) {
          return <div key={i} className="h-1" />;
        }
        return (
          <p key={i} className="leading-relaxed break-words">
            {renderFormattedLine(line, `line-${i}`)}
          </p>
        );
      })}
    </div>
  );
}

export function DashboardChatbot() {
  const { askDashboardAi, session } = useSpk();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      const t = window.setTimeout(() => inputRef.current?.focus(), 140);
      return () => window.clearTimeout(t);
    }
  }, [open, messages.length, loading]);

  if (!session || session.role === 'parent') {
    return null;
  }

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await askDashboardAi(trimmed, historyPayload);
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: res.reply,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'model',
          text:
            err instanceof Error
              ? err.message
              : 'Maaf, asisten AI gagal menghubungi server.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="no-print">
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="Asisten AI Data PSB (Read-Only)"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-22 right-5 z-40 w-[min(410px,calc(100vw-2rem))] h-[min(540px,calc(100vh-7.5rem))] bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <header className="px-4 py-3 bg-surface-container-low border-b border-outline-variant flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                  <Icon name="smart_toy" className="text-[20px]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-headline text-title-sm text-on-surface truncate">
                      Asisten AI PSB
                    </h3>
                    <span className="px-1.5 py-0.5 rounded bg-surface-container border border-outline-variant font-label text-[10px] text-on-surface-variant whitespace-nowrap">
                      Read-Only
                    </span>
                  </div>
                  <p className="font-body text-body-xs text-on-surface-variant truncate">
                    Tanya statistik, siswa, berkas &amp; ranking
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    title="Bersihkan percakapan"
                    aria-label="Bersihkan percakapan"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                  >
                    <Icon name="refresh" className="text-[18px]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup Asisten AI"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                >
                  <Icon name="close" className="text-[18px]" />
                </button>
              </div>
            </header>

            {/* Message Thread */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
              {messages.length === 0 ? (
                <div className="flex flex-col gap-3 my-auto">
                  <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 text-primary">
                      <Icon name="lock" className="text-[16px]" />
                      <span className="font-label text-label-md">
                        Akses Baca Database (Read-Only)
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Asisten ini hanya membaca data dari MySQL dan tidak dapat mengubah atau menghapus data apa pun. Silakan pilih contoh pertanyaan atau ketik langsung di bawah:
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="text-left px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant hover:border-primary/50 hover:bg-surface-container text-body-sm text-on-surface transition-colors flex items-center justify-between gap-2"
                      >
                        <span>{prompt}</span>
                        <Icon
                          name="north_east"
                          className="text-[15px] text-primary shrink-0"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-body-sm ${
                        msg.role === 'user'
                          ? 'bg-primary text-on-primary rounded-br-sm'
                          : msg.isError
                          ? 'bg-error-container text-on-error-container rounded-bl-sm'
                          : 'bg-surface-container-low border border-outline-variant text-on-surface rounded-bl-sm'
                      }`}
                    >
                      {renderSafeMessage(msg.text)}
                    </div>
                  </div>
                ))
              )}

              {loading && (
                <div className="flex justify-start">
                  <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-surface-container-low border border-outline-variant text-body-sm text-on-surface-variant inline-flex items-center gap-2">
                    <Icon name="hourglass_top" className="text-[16px] text-primary animate-spin" />
                    <span>Membaca data database...</span>
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="p-3 bg-surface-container-low border-t border-outline-variant flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Tanya data siswa, kuota, ranking..."
                aria-label="Tulis pertanyaan untuk Asisten AI"
                disabled={loading}
                className="flex-1 min-w-0 rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Kirim pertanyaan"
                className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0 hover:opacity-95 disabled:opacity-45 transition-opacity"
              >
                <Icon name="send" className="text-[18px]" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Bottom-Right Chatbot Button (Dashboard Only) */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Tutup Chatbot AI' : 'Buka Chatbot AI PSB'}
        title="Asisten AI PSB (Read-Only)"
        className="fixed bottom-5 right-5 z-40 w-14 h-14 rounded-2xl bg-primary text-on-primary shadow-xl flex items-center justify-center hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface transition-opacity"
      >
        <Icon name={open ? 'close' : 'smart_toy'} className="text-[26px]" />
      </motion.button>
    </div>
  );
}
