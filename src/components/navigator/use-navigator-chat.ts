import { useCallback, useRef, useState } from "react";
import type { BriefPrefill, LangSetting, NavigatorEvent } from "@/lib/navigator/config";

export type ChatStatus = "ready" | "submitted" | "streaming" | "error";
export type NavMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  form?: BriefPrefill;
  formDone?: boolean;
  failed?: boolean;
};

type SendOptions = { lang: LangSetting; forceForm?: boolean; fallbackText: string; onDone?: (m: NavMessage) => void };

export function useNavigatorChat() {
  const [messages, setMessages] = useState<NavMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("ready");
  const messagesRef = useRef<NavMessage[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const conversationRef = useRef<string | null>(null);

  const commit = useCallback((next: NavMessage[]) => {
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const patch = useCallback(
    (id: string, change: Partial<NavMessage>) => {
      commit(messagesRef.current.map((m) => (m.id === id ? { ...m, ...change } : m)));
    },
    [commit],
  );

  const conversationId = useCallback(() => {
    conversationRef.current ??= crypto.randomUUID();
    return conversationRef.current;
  }, []);

  const transcript = useCallback(
    () =>
      messagesRef.current
        .filter((m) => m.text.trim() && !m.failed)
        .map((m) => ({ role: m.role, content: m.text.slice(0, 4000) }))
        .slice(-60),
    [],
  );

  const send = useCallback(
    async (text: string, opts: SendOptions) => {
      const content = text.trim();
      if (!content || abortRef.current) return;
      const userMsg: NavMessage = { id: crypto.randomUUID(), role: "user", text: content };
      const botId = crypto.randomUUID();
      commit([...messagesRef.current, userMsg]);
      const history = transcript();
      setStatus("submitted");
      const abort = new AbortController();
      abortRef.current = abort;
      let reply = "";
      let form: BriefPrefill | undefined = opts.forceForm ? {} : undefined;
      let failed = false;
      const render = () => {
        const bot: NavMessage = { id: botId, role: "assistant", text: reply, ...(failed ? { failed } : {}) };
        const rest = messagesRef.current.filter((m) => m.id !== botId);
        commit([...rest, bot]);
      };
      try {
        const res = await fetch("/api/chat-navigator", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ conversationId: conversationId(), lang: opts.lang, messages: history }),
          signal: abort.signal,
        });
        if (!res.ok || !res.body) throw new Error(`Chat request failed [${res.status}]`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const handle = (line: string) => {
          if (!line.trim()) return;
          const event = JSON.parse(line) as NavigatorEvent;
          if (event.t === "delta") {
            reply += event.v;
            setStatus("streaming");
            render();
          } else if (event.t === "form") {
            form = { ...form, ...event.v };
          } else {
            failed = true;
          }
        };
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          lines.forEach(handle);
        }
        handle(buffer);
      } catch (error) {
        if (!abort.signal.aborted) {
          console.error(error);
          failed = true;
        }
      }
      abortRef.current = null;
      if (failed && !reply) {
        reply = opts.fallbackText;
      } else {
        failed = false;
      }
      if (!reply && form) reply = opts.fallbackText;
      if (reply) {
        const bot: NavMessage = {
          id: botId,
          role: "assistant",
          text: reply,
          ...(form && !failed ? { form } : {}),
          ...(failed ? { failed } : {}),
        };
        commit([...messagesRef.current.filter((m) => m.id !== botId), bot]);
        if (!failed) opts.onDone?.(bot);
      }
      setStatus(failed ? "error" : "ready");
    },
    [commit, conversationId, transcript],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { messages, status, send, stop, patch, transcript, conversationId };
}
