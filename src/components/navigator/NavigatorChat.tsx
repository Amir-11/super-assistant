import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MicIcon, PhoneOffIcon, SquareIcon, Volume2Icon, VolumeXIcon, XIcon } from "lucide-react";
import avatar from "@/assets/ai-avatar.png.asset.json";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageAction, MessageActions, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputButton, PromptInputFooter, PromptInputSubmit, PromptInputTextarea, PromptInputTools } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { LANG_SETTINGS, STRINGS, detectLang, isArabic, type Lang, type LangSetting } from "@/lib/navigator/config";
import { MissionBriefCard } from "./MissionBriefCard";
import { useNavigatorChat } from "./use-navigator-chat";
import { useDictation, useSpeaker } from "./use-voice";

function Waveform({ active }: { active: boolean }) {
  return (
    <span aria-hidden className={`flex h-4 items-end gap-0.5 ${active ? "" : "opacity-30"}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={`w-0.5 rounded-full bg-accent ${active ? "nav-wave" : "h-1"}`} style={{ animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}

function Avatar({ active, size }: { active: boolean; size: string }) {
  return (
    <span className={`relative inline-flex shrink-0 rounded-full ${size}`}>
      <span aria-hidden className={`absolute -inset-1 rounded-full border-2 border-accent ${active ? "nav-ring" : "nav-breathe"}`} />
      {active && <span aria-hidden className="nav-ripple absolute -inset-1 rounded-full border border-accent" />}
      <img src={avatar.url} alt="" width={96} height={96} className={`size-full rounded-full object-cover ${active ? "nav-talk" : "nav-float"}`} />
    </span>
  );
}

const MAX_SILENT_ROUNDS = 3;

export function NavigatorChat() {
  const [open, setOpen] = useState(false);
  // Opens by itself on larger screens; phones keep the launcher so the page stays visible.
  useEffect(() => {
    if (window.matchMedia("(min-width: 640px)").matches) setOpen(true);
  }, []);
  const [langSetting, setLangSetting] = useState<LangSetting>("auto");
  const [autoLang, setAutoLang] = useState<Lang>("en");
  const [voiceOn, setVoiceOn] = useState(false);
  // Voice conversation: listen, send, speak the reply, listen again, until ended.
  const [call, setCall] = useState(false);
  const callRef = useRef(false);
  callRef.current = call;
  const silentRounds = useRef(0);
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chat = useNavigatorChat();
  const speaker = useSpeaker();

  const lang: Lang = langSetting === "auto" ? autoLang : langSetting;
  const s = STRINGS[lang];
  const busy = chat.status === "submitted" || chat.status === "streaming";
  const voiceRef = useRef(voiceOn);
  voiceRef.current = voiceOn;

  const send = useCallback(
    (text: string, forceForm = false) => {
      const content = text.trim();
      if (!content || busy) return;
      const detected = detectLang(content);
      const replyLang: Lang = langSetting === "auto" ? detected : langSetting;
      if (langSetting === "auto") setAutoLang(detected);
      setInput("");
      void chat.send(content, {
        lang: langSetting,
        forceForm,
        fallbackText: forceForm ? STRINGS[replyLang].formIntro : STRINGS[replyLang].chatError,
        onDone: (m) => {
          if (voiceRef.current || callRef.current) speaker.speak(m.id, m.text, langSetting === "auto" ? detectLang(m.text) : langSetting);
        },
      });
      textareaRef.current?.focus();
    },
    [busy, chat, langSetting, speaker],
  );

  const dictation = useDictation({
    onText: setInput,
    onFinal: (text) => {
      silentRounds.current = 0;
      send(text);
    },
    // Three silent rounds in a row end a voice conversation instead of listening forever.
    onSilence: () => {
      if (callRef.current && ++silentRounds.current >= MAX_SILENT_ROUNDS) setCall(false);
    },
  });

  const { listening, start: startListening } = dictation;
  const speaking = speaker.speakingId !== null;
  useEffect(() => {
    if (call && !busy && !speaking && !listening) startListening(lang);
  }, [call, busy, speaking, listening, lang, startListening]);

  const toggleCall = () => {
    silentRounds.current = 0;
    if (call) {
      speaker.stop();
      dictation.stop();
    }
    setCall(!call);
  };

  useEffect(() => {
    if (open) textareaRef.current?.focus();
  }, [open, chat.status]);

  const close = () => {
    setOpen(false);
    setCall(false);
    speaker.stop();
    dictation.stop();
  };

  const active = speaker.speakingId !== null || dictation.listening;
  const rtl = lang === "ar";
  const messageLang = useCallback((text: string): Lang => (langSetting === "auto" ? detectLang(text) : langSetting), [langSetting]);
  const welcome = useMemo(() => ({ id: `welcome-${lang}`, text: s.welcome }), [lang, s.welcome]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open comms"
        className="group hud-panel fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-full py-2 pl-2 pr-4 transition-transform hover:scale-[1.03] sm:bottom-6 sm:right-6"
      >
        <span role="tooltip" className="pointer-events-none absolute -top-9 right-0 whitespace-nowrap rounded-md border border-border-strong bg-popover px-2 py-1 font-mono text-[10px] tracking-widest text-popover-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          OPEN COMMS [EN / FR / AR]
        </span>
        <Avatar active={active} size="size-11" />
        <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-widest text-foreground">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-70" />
            <span className="relative inline-flex size-2 rounded-full bg-accent" />
          </span>
          <span className="flex flex-col items-start gap-0.5 leading-none">
            <span>AI // ONLINE</span>
            <span className="flex items-center gap-1.5 text-[10px] text-accent">
              <MicIcon className="size-3" /> {s.launcherTalk}
            </span>
          </span>
        </span>
      </button>
    );
  }

  return (
    <section
      aria-label="UPGRADRRR AI Navigator"
      className="hud-panel fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] max-h-[680px] flex-col overflow-hidden rounded-t-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[640px] sm:w-[380px] sm:rounded-2xl"
    >
      <header className="border-b border-border bg-background/60 px-3 pb-2 pt-2.5">
        <div className="flex items-center justify-between font-mono text-[10px] tracking-widest text-muted-foreground">
          <span>LVL 00 // COMMS TERMINAL</span>
          <button type="button" onClick={close} aria-label="Close comms" className="-mr-1 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground">
            <XIcon className="size-4" />
          </button>
        </div>
        <div className="mt-1 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <Avatar active={active} size="size-10" />
          <div className="min-w-0">
            <h2 className="truncate font-mono text-xs font-semibold tracking-wider text-foreground">UPGRADRRR AI // NAVIGATOR</h2>
            <div className="mt-1 flex items-center gap-2 font-mono text-[10px] tracking-widest text-accent">
              <Waveform active={active} />
              {dictation.listening ? s.listening : call ? s.callActive : "ONLINE"}
            </div>
          </div>
          {speaker.supported && (
            <button
              type="button"
              aria-pressed={voiceOn}
              aria-label={voiceOn ? "Turn voice off" : "Turn voice on"}
              onClick={() => {
                if (voiceOn) speaker.stop();
                setVoiceOn(!voiceOn);
              }}
              className={`rounded-lg border p-2 transition-colors ${voiceOn ? "border-accent bg-accent/15 text-accent" : "border-border-strong text-muted-foreground hover:text-foreground"}`}
            >
              {voiceOn ? <Volume2Icon className="size-4" /> : <VolumeXIcon className="size-4" />}
            </button>
          )}
        </div>
        <div role="radiogroup" aria-label="Language" className="mt-2.5 grid grid-cols-4 gap-1 rounded-lg border border-border bg-background/50 p-1">
          {LANG_SETTINGS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={langSetting === l}
              onClick={() => setLangSetting(l)}
              className={`rounded-md py-1 font-mono text-[10px] font-semibold tracking-widest transition-colors ${
                langSetting === l ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      {speaker.supported && dictation.supported && (
        <VoiceStage
          call={call}
          phase={dictation.listening ? "listen" : busy ? "think" : speaking ? "speak" : "listen"}
          strings={s}
          rtl={rtl}
          onToggle={toggleCall}
        />
      )}

      <Conversation className="min-h-0">
        <ConversationContent className="gap-5 p-3">
          <Message from="assistant">
            <MessageContent dir={rtl ? "rtl" : "ltr"} className={rtl ? "text-right" : ""}>
              <MessageResponse>{welcome.text}</MessageResponse>
            </MessageContent>
            {speaker.supported && (
              <MessageActions>
                <SpeakAction speaking={speaker.speakingId === welcome.id} onSpeak={() => speaker.speak(welcome.id, welcome.text, lang)} onStop={speaker.stop} />
              </MessageActions>
            )}
          </Message>
          {chat.messages.map((m) => {
            const ar = isArabic(m.text) || (rtl && m.role === "assistant");
            return (
              <Message key={m.id} from={m.role}>
                <MessageContent
                  dir={ar ? "rtl" : "ltr"}
                  className={`${ar ? "text-right" : ""} group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground ${m.failed ? "text-destructive" : ""}`}
                >
                  {m.role === "assistant" ? <MessageResponse>{m.text}</MessageResponse> : m.text}
                </MessageContent>
                {m.form && (
                  <div dir={rtl ? "rtl" : "ltr"}>
                    <MissionBriefCard
                      lang={lang}
                      prefill={m.form}
                      done={m.formDone === true}
                      conversationId={chat.conversationId()}
                      getTranscript={chat.transcript}
                      onDone={() => chat.patch(m.id, { formDone: true })}
                    />
                  </div>
                )}
                {m.role === "assistant" && !m.failed && speaker.supported && (
                  <MessageActions>
                    <SpeakAction speaking={speaker.speakingId === m.id} onSpeak={() => speaker.speak(m.id, m.text, messageLang(m.text))} onStop={speaker.stop} />
                  </MessageActions>
                )}
              </Message>
            );
          })}
          {chat.status === "submitted" && (
            <Message from="assistant">
              <MessageContent dir={rtl ? "rtl" : "ltr"}>
                <Shimmer className="font-mono text-xs">{s.thinking}</Shimmer>
              </MessageContent>
            </Message>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="border-t border-border bg-background/60 p-3" dir={rtl ? "rtl" : "ltr"}>
        <Suggestions key={lang} className="pb-2.5">
          {s.chips.map((chip) => (
            <Suggestion
              key={chip.label}
              suggestion={chip.label}
              disabled={busy}
              onClick={(text) => send(text, chip.start === true)}
              className="h-7 border-border-strong bg-transparent px-3 font-mono text-[11px] text-foreground hover:border-accent hover:bg-accent/10 hover:text-accent"
            />
          ))}
        </Suggestions>
        <PromptInput onSubmit={(message) => send(message.text)} className="[&_[data-slot=input-group]]:border-border-strong [&_[data-slot=input-group]]:bg-background/60">
          <PromptInputTextarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={dictation.listening ? s.listening : s.placeholder}
            dir={rtl || isArabic(input) ? "rtl" : "ltr"}
            className="max-h-28 min-h-11 text-sm"
          />
          <PromptInputFooter className="justify-between">
            <PromptInputTools>
              {dictation.supported && (
                <PromptInputButton
                  aria-label={dictation.listening ? "Stop listening" : "Speak your message"}
                  aria-pressed={dictation.listening}
                  disabled={busy}
                  onClick={() => (dictation.listening ? dictation.stop() : dictation.start(lang))}
                  className={dictation.listening ? "bg-accent/15 text-accent" : ""}
                >
                  <MicIcon className="size-4" />
                  {dictation.listening && <Waveform active />}
                </PromptInputButton>
              )}
            </PromptInputTools>
            <PromptInputSubmit
              status={chat.status}
              onStop={chat.stop}
              disabled={!busy && !input.trim()}
              className="bg-accent text-accent-foreground hover:bg-accent/90"
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </section>
  );
}

function SpeakAction({ speaking, onSpeak, onStop }: { speaking: boolean; onSpeak: () => void; onStop: () => void }) {
  return (
    <MessageAction
      label={speaking ? "Stop speaking" : "Read aloud"}
      onClick={speaking ? onStop : onSpeak}
      className={`size-7 ${speaking ? "text-accent" : "text-muted-foreground hover:text-foreground"}`}
    >
      {speaking ? <SquareIcon className="size-3.5" /> : <Volume2Icon className="size-3.5" />}
    </MessageAction>
  );
}

type Phase = "listen" | "think" | "speak";

function VoiceStage({
  call,
  phase,
  strings: s,
  rtl,
  onToggle,
}: {
  call: boolean;
  phase: Phase;
  strings: (typeof STRINGS)[Lang];
  rtl: boolean;
  onToggle: () => void;
}) {
  if (!call) {
    return (
      <div className="border-b border-border px-3 py-2.5" dir={rtl ? "rtl" : "ltr"}>
        <button
          type="button"
          aria-label="Start voice conversation"
          onClick={onToggle}
          className="nav-cta group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-accent/70 bg-accent/10 px-3 py-2.5 text-start transition-colors hover:bg-accent/20"
        >
          <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <span aria-hidden className="nav-ripple absolute inset-0 rounded-full border border-accent" />
            <MicIcon className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-mono text-xs font-semibold tracking-widest text-accent">{s.talkCta}</span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{s.talkSub}</span>
          </span>
          <Waveform active />
        </button>
      </div>
    );
  }

  const steps: { id: Phase; label: string }[] = [
    { id: "listen", label: s.stepListen },
    { id: "think", label: s.stepThink },
    { id: "speak", label: s.stepSpeak },
  ];
  return (
    <div className="border-b border-border bg-accent/5 px-3 py-3" dir={rtl ? "rtl" : "ltr"} role="status" aria-live="polite">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4">
        <Avatar active={phase !== "think"} size="size-16" />
        <div className="min-w-0">
          <p className="truncate font-mono text-[10px] tracking-widest text-muted-foreground">{s.callActive}</p>
          <p className="mt-1 flex items-center gap-2 font-mono text-sm font-semibold tracking-wider text-accent">
            <Waveform active={phase !== "think"} />
            <span className="truncate">{steps.find((x) => x.id === phase)?.label}</span>
          </p>
        </div>
        <button
          type="button"
          aria-label="End voice conversation"
          title={s.callEnd}
          onClick={onToggle}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive text-destructive-foreground transition-transform hover:scale-105"
        >
          <PhoneOffIcon className="size-4" />
        </button>
      </div>
      <ol className="mt-3 grid grid-cols-3 gap-1.5">
        {steps.map((step, i) => (
          <li
            key={step.id}
            aria-current={step.id === phase ? "step" : undefined}
            className={`truncate rounded-md border px-2 py-1 text-center font-mono text-[10px] font-semibold tracking-wider transition-colors ${
              step.id === phase ? "border-accent bg-accent text-accent-foreground" : "border-border-strong text-muted-foreground"
            }`}
          >
            {i + 1} · {step.label}
          </li>
        ))}
      </ol>
    </div>
  );
}
