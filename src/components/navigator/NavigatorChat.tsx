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
      <span aria-hidden className={`absolute -inset-1 rounded-full border border-accent/70 ${active ? "nav-ring" : "nav-breathe"}`} />
      {active && <span aria-hidden className="nav-ripple absolute -inset-1 rounded-full border border-accent/50" />}
      <img src={avatar.url} alt="" width={96} height={96} className={`size-full rounded-full object-cover ${active ? "nav-talk" : "nav-float"}`} />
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

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open comms"
        className="group fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-full border border-border-strong bg-card/90 py-2 pl-2 pr-4 shadow-2xl backdrop-blur-xl transition-transform hover:scale-[1.03] sm:bottom-6 sm:right-6"
      >
        <span role="tooltip" className="pointer-events-none absolute -top-9 right-0 whitespace-nowrap rounded-md border border-border-strong bg-popover px-2 py-1 font-mono text-[10px] tracking-widest text-popover-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          OPEN COMMS [EN / FR / AR]
        </span>
        <Avatar active={active} size="size-11" />
        <span className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-widest text-foreground">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-70" />
            <span className="relative inline-flex size-2 rounded-full bg-accent" />
          </span>
          <span className="flex flex-col items-start gap-1 leading-none">
            <span>AI // ONLINE</span>
            <span className="flex items-center gap-1.5 text-[10px] font-normal text-muted-foreground">
              <MicIcon className="size-3" /> {s.launcherTalk}
            </span>
          </span>
        </span>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-6">
      <button type="button" aria-label="Close comms backdrop" tabIndex={-1} onClick={close} className="absolute inset-0 cursor-default bg-background/75 backdrop-blur-sm" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="UPGRADRRR AI Navigator"
        className="nav-popup relative flex h-[min(660px,calc(100dvh-1.5rem))] w-full max-w-[960px] flex-col overflow-hidden rounded-3xl border border-border-strong bg-background shadow-2xl md:flex-row"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close comms"
          className="absolute end-3 top-3 z-10 rounded-full p-2 text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
        >
          <XIcon className="size-4" />
        </button>

        <aside
          dir={rtl ? "rtl" : "ltr"}
          className="flex shrink-0 flex-col gap-3 border-b border-border bg-card/50 p-4 md:w-[300px] md:gap-5 md:border-b-0 md:border-e md:p-7"
        >
          <div className="flex items-center gap-3 pe-10 md:flex-col md:gap-5 md:pe-0 md:pt-6 md:text-center">
            <Avatar active={active} size="size-12 md:size-32" />
            <div className="min-w-0">
              <p className="hidden font-mono text-[10px] font-medium tracking-[0.18em] text-muted-foreground md:block">LVL 00 // COMMS TERMINAL</p>
              <h2 className="truncate font-display text-sm font-semibold tracking-tight text-foreground md:mt-2 md:text-xl">Navigator AI</h2>
              <p role="status" aria-live="polite" className="mt-1 flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] text-muted-foreground md:justify-center">
                <Waveform active={active} />
                <span className="truncate">{statusText}</span>
              </p>
            </div>
          </div>

          {voiceReady && (
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                aria-label={call ? "End voice conversation" : "Start voice conversation"}
                onClick={toggleCall}
                className={`flex h-11 items-center justify-center gap-2.5 rounded-full px-4 text-sm font-semibold transition-colors ${
                  call
                    ? "border border-border-strong text-foreground hover:bg-foreground/10"
                    : "bg-accent text-accent-foreground hover:bg-accent/90"
                }`}
              >
                {call ? <PhoneOffIcon className="size-4" /> : <MicIcon className="size-4" />}
                <span className="truncate">{call ? s.callEnd : s.talkCta}</span>
              </button>
              {call ? (
                <ol className="grid grid-cols-3 gap-1.5 md:grid-cols-1">
                  {steps.map((step, i) => (
                    <li
                      key={step.id}
                      aria-current={step.id === phase ? "step" : undefined}
                      className={`flex items-center gap-2 truncate rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        step.id === phase ? "border-accent/60 text-accent" : "border-border text-muted-foreground"
                      }`}
                    >
                      <span className={`size-1.5 shrink-0 rounded-full ${step.id === phase ? "bg-accent" : "bg-muted-foreground/40"}`} />
                      {i + 1} · {step.label}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="hidden text-center text-[13px] leading-relaxed text-muted-foreground md:block">{s.talkSub}</p>
              )}
            </div>
          )}

          {speaker.missingVoice && (
            <p role="status" className="rounded-lg border border-border px-3 py-2 text-xs leading-relaxed text-muted-foreground">
              {s.noVoice}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 md:mt-auto" dir="ltr">
            <div role="radiogroup" aria-label="Language" className="flex items-center gap-0.5 rounded-full border border-border p-0.5">
              {LANG_SETTINGS.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={langSetting === l}
                  onClick={() => setLangSetting(l)}
                  className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium tracking-wider transition-colors ${
                    langSetting === l ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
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
                className={`rounded-full border p-2 transition-colors ${voiceOn ? "border-accent/60 text-accent" : "border-border text-muted-foreground hover:text-foreground"}`}
              >
                {voiceOn ? <Volume2Icon className="size-4" /> : <VolumeXIcon className="size-4" />}
              </button>
            )}
          </div>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Conversation className="min-h-0">
            <ConversationContent className="gap-5 p-4 md:p-7 md:pt-12">
              <Message from="assistant">
                <MessageContent dir={rtl ? "rtl" : "ltr"} className={`${BOT_TEXT} ${rtl ? "text-right" : ""}`}>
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
                      {m.role === "assistant" ? <MessageResponse>{m.text}</MessageResponse> : m.text}
                    </MessageContent>
                    {m.form && (
                      <div dir={rtl ? "rtl" : "ltr"} className="max-w-md">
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

          <div className="px-4 pb-4 md:px-7 md:pb-6" dir={rtl ? "rtl" : "ltr"}>
            <Suggestions key={lang} className="pb-2.5">
              {s.chips.map((chip) => (
                <Suggestion
                  key={chip.label}
                  suggestion={chip.label}
                  disabled={busy}
                  onClick={(text) => send(text, chip.start === true)}
                  className="h-8 border-border bg-transparent px-3.5 text-[13px] font-normal text-muted-foreground hover:border-border-strong hover:bg-foreground/5 hover:text-foreground"
                />
              ))}
            </Suggestions>
            <PromptInput
              onSubmit={(message) => send(message.text)}
              className="[&_[data-slot=input-group]]:rounded-2xl [&_[data-slot=input-group]]:border-border-strong [&_[data-slot=input-group]]:bg-card/60"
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
                  className="rounded-full bg-foreground text-background hover:bg-foreground/90"
                />
              </PromptInputFooter>
            </PromptInput>
          </div>
        </div>
      </section>
    </div>
  );
}

type Phase = "listen" | "think" | "speak";

const BOT_TEXT = "text-[15px] leading-[1.65]";
const USER_BUBBLE =
  "group-[.is-user]:rounded-2xl group-[.is-user]:rounded-ee-md group-[.is-user]:bg-secondary group-[.is-user]:px-4 group-[.is-user]:py-2.5 group-[.is-user]:text-[15px] group-[.is-user]:leading-snug group-[.is-user]:text-secondary-foreground";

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

