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

  const voiceReady = speaker.supported && dictation.supported;

  return (
    <>
      {open && (
        <section
          aria-label="UPGRADRRR AI Navigator"
          className="nav-popup fixed inset-x-2 bottom-22 z-50 flex max-h-[calc(100dvh-6.5rem)] flex-col rounded-[1.75rem] p-px sm:inset-x-auto sm:right-6 sm:h-[640px] sm:w-[400px]"
        >
          <span aria-hidden className="absolute -bottom-1.5 right-7 size-3.5 rotate-45 rounded-[3px] bg-accent" />
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[calc(1.75rem-1px)] bg-background/95 backdrop-blur-xl">
            <header className="nav-hero relative px-4 pb-3 pt-3">
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                <Avatar active={active} size="size-14" />
                <div className="min-w-0">
                  <p className="truncate font-mono text-[9px] tracking-[0.2em] text-muted-foreground">LVL 00 // COMMS TERMINAL</p>
                  <h2 className="truncate font-display text-sm font-bold tracking-tight text-foreground">
                    Navigator <span className="text-accent">AI</span>
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-accent">
                    <Waveform active={active} />
                    <span className="truncate">{dictation.listening ? s.listening : call ? s.callActive : s.tagline}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1 self-start">
                  {speaker.supported && (
                    <button
                      type="button"
                      aria-pressed={voiceOn}
                      aria-label={voiceOn ? "Turn voice off" : "Turn voice on"}
                      onClick={() => {
                        if (voiceOn) speaker.stop();
                        setVoiceOn(!voiceOn);
                      }}
                      className={`rounded-full p-2 transition-colors ${voiceOn ? "bg-accent text-accent-foreground" : "bg-foreground/10 text-foreground hover:bg-foreground/20"}`}
                    >
                      {voiceOn ? <Volume2Icon className="size-4" /> : <VolumeXIcon className="size-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close comms"
                    className="rounded-full bg-foreground/10 p-2 text-foreground transition-colors hover:bg-foreground/20"
                  >
                    <XIcon className="size-4" />
                  </button>
                </div>
              </div>
              <div role="radiogroup" aria-label="Language" className="mt-3 flex items-center gap-1.5">
                {LANG_SETTINGS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    role="radio"
                    aria-checked={langSetting === l}
                    onClick={() => setLangSetting(l)}
                    className={`rounded-full border px-3 py-1 font-mono text-[10px] font-semibold tracking-widest transition-colors ${
                      langSetting === l
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border-strong bg-background/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
            </header>

            {voiceReady && (
              <VoiceStage
                call={call}
                phase={dictation.listening ? "listen" : busy ? "think" : speaking ? "speak" : "listen"}
                strings={s}
                rtl={rtl}
                onToggle={toggleCall}
              />
            )}

            <Conversation className="min-h-0">
              <ConversationContent className="gap-4 p-4">
                <Message from="assistant">
                  <MessageContent dir={rtl ? "rtl" : "ltr"} className={`${BOT_BUBBLE} ${rtl ? "text-right" : ""}`}>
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
                        className={`${ar ? "text-right" : ""} ${m.role === "assistant" ? BOT_BUBBLE : USER_BUBBLE} ${m.failed ? "text-destructive" : ""}`}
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
                    <MessageContent dir={rtl ? "rtl" : "ltr"} className={BOT_BUBBLE}>
                      <Shimmer className="font-mono text-xs">{s.thinking}</Shimmer>
                    </MessageContent>
                  </Message>
                )}
              </ConversationContent>
              <ConversationScrollButton />
            </Conversation>

            <div className="px-3 pb-3 pt-1" dir={rtl ? "rtl" : "ltr"}>
              <Suggestions key={lang} className="pb-2">
                {s.chips.map((chip) => (
                  <Suggestion
                    key={chip.label}
                    suggestion={chip.label}
                    disabled={busy}
                    onClick={(text) => send(text, chip.start === true)}
                    className="h-7 border-primary/60 bg-primary/15 px-3 font-mono text-[11px] text-foreground hover:border-accent hover:bg-accent/10 hover:text-accent"
                  />
                ))}
              </Suggestions>
              <PromptInput
                onSubmit={(message) => send(message.text)}
                className="[&_[data-slot=input-group]]:rounded-2xl [&_[data-slot=input-group]]:border-border-strong [&_[data-slot=input-group]]:bg-card/70"
              >
                <PromptInputTextarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={dictation.listening ? s.listening : s.placeholder}
                  dir={rtl || isArabic(input) ? "rtl" : "ltr"}
                  className="max-h-24 min-h-10 text-sm"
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
                    className="rounded-full bg-accent text-accent-foreground hover:bg-accent/90"
                  />
                </PromptInputFooter>
              </PromptInput>
            </div>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={open ? close : () => setOpen(true)}
        aria-label={open ? "Minimise comms" : "Open comms"}
        aria-expanded={open}
        className={`group fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-full transition-transform hover:scale-[1.04] sm:bottom-6 sm:right-6 ${open ? "p-1" : "hud-panel py-2 pl-2 pr-4"}`}
      >
        {!open && (
          <span role="tooltip" className="pointer-events-none absolute -top-9 right-0 whitespace-nowrap rounded-md border border-border-strong bg-popover px-2 py-1 font-mono text-[10px] tracking-widest text-popover-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            OPEN COMMS [EN / FR / AR]
          </span>
        )}
        <Avatar active={active} size={open ? "size-12" : "size-11"} />
        {!open && (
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
        )}
      </button>
    </>
  );
}

const BOT_BUBBLE = "rounded-2xl rounded-ss-sm border border-border bg-card/60 px-3.5 py-2.5";
const USER_BUBBLE =
  "group-[.is-user]:rounded-2xl group-[.is-user]:rounded-ee-sm group-[.is-user]:bg-primary group-[.is-user]:px-3.5 group-[.is-user]:py-2.5 group-[.is-user]:text-primary-foreground";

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
      <div className="px-3 pb-1 pt-3" dir={rtl ? "rtl" : "ltr"}>
        <button
          type="button"
          aria-label="Start voice conversation"
          onClick={onToggle}
          className="nav-cta group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-full border border-accent/70 bg-accent/10 py-1.5 ps-1.5 pe-4 text-start shadow-glow transition-colors hover:bg-accent/20"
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
    <div className="mx-3 mt-3 rounded-2xl border border-accent/50 bg-accent/5 p-3 shadow-glow" dir={rtl ? "rtl" : "ltr"} role="status" aria-live="polite">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4">
        <Avatar active={phase !== "think"} size="size-12" />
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
