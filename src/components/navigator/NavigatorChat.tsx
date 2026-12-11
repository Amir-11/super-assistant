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

function Avatar({ active, size, orbit = false }: { active: boolean; size: string; orbit?: boolean }) {
  return (
    <span className={`relative inline-flex shrink-0 rounded-full ${size}`}>
      {orbit && (
        <>
          <span aria-hidden className="nav-orbit absolute -inset-[34%] hidden rounded-full border border-accent/70 md:block" />
          <span aria-hidden className="nav-orbit-rev absolute -inset-[22%] hidden rounded-full border border-indigo md:block" />
        </>
      )}
      <span aria-hidden className={`absolute -inset-1 rounded-full border ${active ? "nav-ring border-accent" : "nav-breathe border-border-strong"}`} />
      {active && <span aria-hidden className="nav-ripple absolute -inset-1 rounded-full border border-accent/50" />}
      <img src={avatar.url} alt="" width={176} height={176} className={`relative size-full rounded-full object-cover ${active ? "nav-talk" : "nav-float"}`} />
    </span>
  );
}

const SEGMENTS = Array.from({ length: 18 }, (_, i) => i);

function Meter({ active }: { active: boolean }) {
  return (
    <span aria-hidden className="flex gap-[3px]">
      {SEGMENTS.map((i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-[2px] ${active ? "nav-seg bg-accent" : i < 12 ? "bg-accent/45" : "bg-foreground/10"}`}
          style={active ? { animationDelay: `${(i % 6) * 0.11}s` } : {}}
        />
      ))}
    </span>
  );
}

const MAX_SILENT_ROUNDS = 3;

export function NavigatorChat() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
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

  useEffect(() => {
    if (!open) setCall(false);
  }, [open]);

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

  const voiceReady = speaker.supported && dictation.supported;
  const phase: Phase = dictation.listening ? "listen" : busy ? "think" : speaking ? "speak" : "listen";
  const steps: { id: Phase; label: string }[] = [
    { id: "listen", label: s.stepListen },
    { id: "think", label: s.stepThink },
    { id: "speak", label: s.stepSpeak },
  ];
  const statusText = call ? (steps.find((x) => x.id === phase)?.label ?? s.callActive) : dictation.listening ? s.listening : s.tagline;

  // Arabic letters must stay joined, so wide tracking and capitals apply to Latin text only.
  const caps = rtl ? "" : "uppercase tracking-widest";

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open comms"
        className="group fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-2xl border border-border-strong bg-background/70 py-2 pl-2 pr-5 shadow-glow backdrop-blur-xl transition-transform hover:-translate-y-0.5 sm:bottom-6 sm:right-6"
      >
        <Avatar active={active} size="size-12" />
        <span className="flex flex-col items-start gap-1 leading-none">
          <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-accent">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-70" />
              <span className="relative inline-flex size-1.5 rounded-full bg-accent" />
            </span>
            AI // ONLINE
          </span>
          <span className={`font-display text-sm font-bold text-foreground ${rtl ? "" : "uppercase tracking-wide"}`}>{s.launcherTalk}</span>
        </span>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-6">
      <button type="button" aria-label="Close comms backdrop" tabIndex={-1} onClick={close} className="absolute inset-0 cursor-default bg-background/80 backdrop-blur-md" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="UPGRADRRR AI Navigator"
        className="nav-popup relative flex h-[min(720px,calc(100dvh-1.5rem))] w-full max-w-[1080px] flex-col overflow-hidden rounded-[2rem] border border-border-strong bg-background shadow-glow"
      >
        <header dir="ltr" className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 md:px-6">
          <span className="font-display text-sm font-black tracking-tight md:text-base">
            UPGRADR<span className="text-accent">RR</span>
          </span>
          <span className={`${PILL} hidden items-center gap-2 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-accent sm:flex`}>
            <span className="size-1.5 rounded-full bg-accent" /> Comms terminal
          </span>
          <div role="radiogroup" aria-label="Language" className="ms-auto flex items-center gap-0.5 rounded-xl border border-border p-0.5">
            {LANG_SETTINGS.map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={langSetting === l}
                onClick={() => setLangSetting(l)}
                className={`rounded-[0.6rem] px-2.5 py-1 font-mono text-[10px] font-semibold tracking-widest transition-colors ${
                  langSetting === l ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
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
              className={`rounded-xl border p-2 transition-colors ${voiceOn ? "border-accent/60 text-accent" : "border-border text-muted-foreground hover:text-foreground"}`}
            >
              {voiceOn ? <Volume2Icon className="size-4" /> : <VolumeXIcon className="size-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={close}
            aria-label="Close comms"
            className="rounded-xl border border-border p-2 text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
          >
            <XIcon className="size-4" />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <aside
            dir={rtl ? "rtl" : "ltr"}
            className="relative flex shrink-0 flex-col gap-3 overflow-hidden border-b border-border p-4 md:w-[340px] md:gap-4 md:overflow-y-auto md:border-b-0 md:border-e md:p-6"
          >
            <div aria-hidden className="nav-floor pointer-events-none absolute inset-x-[-40%] bottom-0 hidden h-56 md:block" />
            <span aria-hidden className="text-outline pointer-events-none absolute end-4 top-2 hidden font-display text-8xl font-black leading-none md:block">
              AI
            </span>

            <div className="relative flex items-center gap-3 md:flex-col md:items-start md:gap-4">
              <div className="md:grid md:w-full md:place-items-center md:py-[clamp(1rem,5dvh,3rem)]">
                <Avatar active={active} orbit size="size-14 md:size-[clamp(6.5rem,21dvh,11rem)]" />
              </div>
              <div className="min-w-0 md:w-full">
                <p className={`hidden font-mono text-[10px] text-accent md:block ${caps}`}>{s.tagline}</p>
                <h2 className="truncate font-display text-base font-black uppercase leading-none tracking-tight text-foreground md:mt-2 md:text-[1.7rem]">
                  Navigator AI
                </h2>
                <p role="status" aria-live="polite" className={`mt-1.5 flex items-center gap-2 font-mono text-[11px] text-muted-foreground md:mt-3 ${caps}`}>
                  <Waveform active={active} />
                  <span className="truncate">{statusText}</span>
                </p>
              </div>
            </div>

            {voiceReady && (
              <div className="relative flex flex-col gap-3 md:mt-auto">
                <div className="hidden flex-col gap-1.5 md:flex" dir="ltr">
                  <div className="flex justify-between font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    <span>Voice link</span>
                    <span className={call ? "text-accent" : ""}>{call ? "Live" : "Ready"}</span>
                  </div>
                  <Meter active={active} />
                </div>
                <button
                  type="button"
                  aria-label={call ? "End voice conversation" : "Start voice conversation"}
                  onClick={toggleCall}
                  className={`flex h-12 items-center justify-center gap-2.5 rounded-2xl px-4 font-display text-xs font-bold transition-transform hover:scale-[1.02] ${rtl ? "" : "uppercase tracking-wider"} ${
                    call ? "border border-border-strong bg-background/40 text-foreground backdrop-blur" : "bg-accent text-accent-foreground"
                  }`}
                >
                  {call ? <PhoneOffIcon className="size-4" /> : <MicIcon className="size-4" />}
                  <span className="truncate">{call ? s.callEnd : s.talkCta}</span>
                </button>
                {call ? (
                  <ol className="grid grid-cols-3 gap-1.5">
                    {steps.map((step, i) => (
                      <li
                        key={step.id}
                        aria-current={step.id === phase ? "step" : undefined}
                        className={`flex flex-col gap-1 truncate rounded-xl border px-2.5 py-2 font-mono text-[10px] transition-colors ${rtl ? "" : "uppercase tracking-wider"} ${
                          step.id === phase ? "border-accent/60 bg-accent/10 text-accent" : "border-border text-muted-foreground"
                        }`}
                      >
                        <span className="opacity-70">0{i + 1}</span>
                        <span className="truncate">{step.label}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="hidden text-[13px] leading-relaxed text-muted-foreground md:block">{s.talkSub}</p>
                )}
              </div>
            )}

            {speaker.missingVoice && (
              <p role="status" className="relative rounded-xl border border-border bg-background/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                {s.noVoice}
              </p>
            )}
          </aside>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-card">
            <Conversation className="min-h-0">
              <ConversationContent className="gap-6 p-4 md:p-8">
                <Message from="assistant">
                  <MessageContent dir={rtl ? "rtl" : "ltr"} className={`${BOT_TEXT} ${rtl ? "text-right" : ""}`}>
                    <BotLabel />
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
                    <Message key={m.id} from={m.role} className={m.role === "user" ? "max-w-[80%]" : "max-w-[90%]"}>
                      <MessageContent
                        dir={ar ? "rtl" : "ltr"}
                        className={`${ar ? "text-right" : ""} ${m.role === "assistant" ? BOT_TEXT : USER_BUBBLE} ${m.failed ? "text-destructive" : ""}`}
                      >
                        {m.role === "assistant" && <BotLabel />}
                        {m.role === "assistant" ? <MessageResponse>{m.text}</MessageResponse> : m.text}
                      </MessageContent>
                      {m.form && (
                        <div dir={rtl ? "rtl" : "ltr"} className="w-full max-w-md">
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
                      <Shimmer className={`font-mono text-[11px] ${caps}`}>{s.thinking}</Shimmer>
                    </MessageContent>
                  </Message>
                )}
              </ConversationContent>
              <ConversationScrollButton />
            </Conversation>

            <div className="border-t border-border px-4 pb-4 pt-3 md:px-8 md:pb-6" dir={rtl ? "rtl" : "ltr"}>
              <Suggestions key={lang} className="pb-3">
                {s.chips.map((chip) => (
                  <Suggestion
                    key={chip.label}
                    suggestion={chip.label}
                    disabled={busy}
                    onClick={(text) => send(text, chip.start === true)}
                    className={`${PILL} h-8 px-3.5 font-mono text-[11px] font-normal text-muted-foreground hover:border-accent/60 hover:bg-background/40 hover:text-foreground ${rtl ? "" : "uppercase tracking-wider"}`}
                  />
                ))}
              </Suggestions>
              <PromptInput
                onSubmit={(message) => send(message.text)}
                className="[&_[data-slot=input-group]]:rounded-2xl [&_[data-slot=input-group]]:border-border-strong [&_[data-slot=input-group]]:bg-background/60"
              >
                <PromptInputTextarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={dictation.listening ? s.listening : s.placeholder}
                  dir={rtl || isArabic(input) ? "rtl" : "ltr"}
                  className="max-h-28 min-h-11 text-[15px]"
                />
                <PromptInputFooter className="justify-between">
                  <PromptInputTools>
                    {dictation.supported && (
                      <PromptInputButton
                        aria-label={dictation.listening ? "Stop listening" : "Speak your message"}
                        aria-pressed={dictation.listening}
                        disabled={busy}
                        onClick={() => (dictation.listening ? dictation.stop() : dictation.start(lang))}
                        className={dictation.listening ? "text-accent" : ""}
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
                    className="rounded-xl bg-brand text-primary-foreground hover:opacity-90"
                  />
                </PromptInputFooter>
              </PromptInput>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function BotLabel() {
  return (
    <span dir="ltr" className="mb-1.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-accent">
      <span className="size-1 rounded-full bg-accent" /> Navigator
    </span>
  );
}

type Phase = "listen" | "think" | "speak";

const BOT_TEXT = "text-[15px] leading-[1.65]";
const PILL = "rounded-full border border-border-strong bg-background/40 backdrop-blur";
const USER_BUBBLE =
  "group-[.is-user]:rounded-2xl group-[.is-user]:rounded-ee-md group-[.is-user]:border group-[.is-user]:border-border group-[.is-user]:bg-secondary group-[.is-user]:px-4 group-[.is-user]:py-2.5 group-[.is-user]:text-[15px] group-[.is-user]:leading-snug group-[.is-user]:text-secondary-foreground";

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

