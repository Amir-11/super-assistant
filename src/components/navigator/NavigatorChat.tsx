import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUpRightIcon, ChevronsRightIcon, ClockIcon, HandIcon, LayersIcon, MicIcon, PhoneOffIcon, RocketIcon, SquareIcon, TrophyIcon, Volume2Icon } from "lucide-react";
import avatar from "@/assets/navigator-cat.jpg.asset.json";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputButton, PromptInputFooter, PromptInputSubmit, PromptInputTextarea, PromptInputTools } from "@/components/ai-elements/prompt-input";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { LANGS, STRINGS, stripForSpeech, type Lang } from "@/lib/navigator/config";
import { MissionBriefCard } from "./MissionBriefCard";
import { useNavigatorChat } from "./use-navigator-chat";
import { useDictation, useSpeaker } from "./use-voice";

type Phase = "listen" | "think" | "speak";

const MAX_SILENT_ROUNDS = 3;
const CHIP_ICONS = [LayersIcon, TrophyIcon, RocketIcon, ClockIcon];
const METER = Array.from({ length: 27 }, (_, i) => i);
const PILL = "rounded-full border border-border-strong bg-background/40 backdrop-blur";
const BOT_BUBBLE = "rounded-2xl rounded-tl-md border border-border bg-background/50 px-4 py-3 text-[15px] leading-[1.65]";
const USER_BUBBLE =
  "group-[.is-user]:rounded-2xl group-[.is-user]:rounded-br-md group-[.is-user]:border group-[.is-user]:border-primary/40 group-[.is-user]:bg-primary/25 group-[.is-user]:px-4 group-[.is-user]:py-2.5 group-[.is-user]:text-[15px] group-[.is-user]:leading-snug group-[.is-user]:text-foreground";

function Waveform({ active }: { active: boolean }) {
  return (
    <span aria-hidden className={`flex h-3.5 items-end gap-0.5 ${active ? "" : "opacity-30"}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={`w-0.5 rounded-full bg-accent ${active ? "nav-wave" : "h-1"}`} style={{ animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}

/** The cat: floats when idle, with rings that show whether it listens, thinks or speaks. */
function Avatar({ size, phase, orbit = false }: { size: string; phase?: Phase | undefined; orbit?: boolean }) {
  return (
    <span className={`relative inline-flex shrink-0 rounded-full ${size}`}>
      {orbit && (
        <>
          <span aria-hidden className="nav-orbit absolute -inset-[30%] rounded-full border border-accent/50" />
          <span aria-hidden className="nav-orbit-rev absolute -inset-[20%] rounded-full border border-indigo" />
        </>
      )}
      <span aria-hidden className={`absolute -inset-1 rounded-full border ${phase ? "nav-ring border-accent" : "nav-breathe border-border-strong"}`} />
      {phase === "listen" && (
        <>
          <span aria-hidden className="nav-ripple absolute -inset-1 rounded-full border border-accent/60" />
          <span aria-hidden className="nav-ripple absolute -inset-1 rounded-full border border-accent/40" style={{ animationDelay: "0.9s" }} />
        </>
      )}
      {phase === "think" && <span aria-hidden className="absolute -inset-2.5 rounded-full border-2 border-transparent border-t-accent motion-safe:animate-spin" />}
      <img src={avatar.url} alt="" width={176} height={176} loading="lazy" className={`relative size-full rounded-full object-cover ${phase === "speak" ? "nav-talk" : "nav-float"}`} />
    </span>
  );
}

function SpeakButton({ speaking, label, onSpeak, onStop }: { speaking: boolean; label: string; onSpeak: () => void; onStop: () => void }) {
  return (
    <button
      type="button"
      aria-label={speaking ? "Stop speaking" : "Read aloud"}
      onClick={speaking ? onStop : onSpeak}
      className={`flex h-7 w-fit items-center gap-1.5 rounded-full px-2.5 font-mono text-[10px] uppercase tracking-widest transition-colors ${
        speaking ? "bg-accent/10 text-accent" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
      }`}
    >
      {speaking ? <SquareIcon className="size-3" /> : <Volume2Icon className="size-3.5" />}
      {speaking ? <Waveform active /> : label}
    </button>
  );
}

/** Starts a call when the lime handle is dragged to the end of the track (Enter or Space for keyboards). */
function SlideToTalk({ label, ariaLabel, onDone }: { label: string; ariaLabel: string; onDone: () => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ offset: number; max: number; x: number } | null>(null);
  const [x, setX] = useState(0);
  const [max, setMax] = useState(1);
  const [dragging, setDragging] = useState(false);
  const end = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    setX(0);
    if (d.x >= d.max * 0.85) onDone();
  };
  return (
    <div ref={trackRef} className="relative h-14 select-none overflow-hidden rounded-2xl border border-accent/40 bg-accent/10 p-1">
      <span aria-hidden className="absolute inset-y-0 left-0 bg-accent/25" style={{ width: x + 32 }} />
      <span
        aria-hidden
        className="absolute inset-0 flex items-center justify-center gap-2 pl-12 font-display text-xs font-bold uppercase tracking-wider text-accent"
        style={{ opacity: 1 - Math.min(1, (x / max) * 1.4) }}
      >
        <span className="truncate">{label}</span>
        <ChevronsRightIcon className="nav-slide-hint size-4 shrink-0" />
      </span>
      <button
        type="button"
        aria-label={ariaLabel}
        onPointerDown={(e) => {
          const track = trackRef.current;
          if (!track) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const limit = Math.max(1, track.clientWidth - e.currentTarget.offsetWidth - 8);
          drag.current = { offset: e.clientX, max: limit, x: 0 };
          setMax(limit);
          setDragging(true);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          d.x = Math.min(d.max, Math.max(0, e.clientX - d.offset));
          setX(d.x);
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onDone();
          }
        }}
        className={`relative flex h-full w-14 cursor-grab touch-none items-center justify-center rounded-xl bg-accent text-accent-foreground active:cursor-grabbing ${dragging ? "" : "transition-transform duration-300"}`}
        style={{ transform: `translateX(${x}px)` }}
      >
        <MicIcon className="size-5" />
      </button>
    </div>
  );
}

export function NavigatorChat() {
  const [lang, setLang] = useState<Lang>("en");
  // Voice conversation: listen, send, speak the reply, listen again, until ended.
  const [call, setCall] = useState(false);
  const callRef = useRef(false);
  callRef.current = call;
  const silentRounds = useRef(0);
  const [seconds, setSeconds] = useState(0);
  const [input, setInput] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);
  const chat = useNavigatorChat();
  const speaker = useSpeaker();

  const s = STRINGS[lang];
  const busy = chat.status === "submitted" || chat.status === "streaming";

  const send = useCallback(
    (text: string, forceForm = false) => {
      const content = text.trim();
      if (!content || busy) return;
      setInput("");
      void chat.send(content, {
        lang,
        forceForm,
        fallbackText: forceForm ? STRINGS[lang].formIntro : STRINGS[lang].chatError,
        onDone: (m) => {
          if (callRef.current) speaker.speak(m.id, m.text, lang);
        },
      });
    },
    [busy, chat, lang, speaker],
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

  useEffect(() => {
    if (!call) return;
    setSeconds(0);
    const timer = window.setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [call]);

  const toggleCall = () => {
    silentRounds.current = 0;
    if (call) {
      speaker.stop();
      dictation.stop();
    } else {
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    setCall(!call);
  };

  const active = speaking || listening;
  const welcome = useMemo(() => ({ id: `welcome-${lang}`, text: s.welcome }), [lang, s.welcome]);
  const voiceReady = speaker.supported && dictation.supported;
  const phase: Phase = listening ? "listen" : busy ? "think" : speaking ? "speak" : "listen";
  const steps: { id: Phase; label: string }[] = [
    { id: "listen", label: s.stepListen },
    { id: "think", label: s.stepThink },
    { id: "speak", label: s.stepSpeak },
  ];
  const phaseLabel = steps.find((x) => x.id === phase)?.label ?? s.tagline;
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const statusText = call ? `${phaseLabel} · ${clock}` : listening ? s.listening : speaking ? s.stepSpeak : s.tagline;

  // What the call stage shows as live captions: the visitor's words, then the reply.
  const last = chat.messages[chat.messages.length - 1];
  const lastUser = chat.messages.filter((m) => m.role === "user").pop();
  const botLine = last?.role === "assistant" ? stripForSpeech(last.text) : "";
  const caption =
    phase === "listen"
      ? { who: s.you, text: input || s.hintListen, dim: !input }
      : phase === "think" && !botLine
        ? { who: s.you, text: lastUser?.text ?? "", dim: false }
        : { who: "Navigator", text: botLine, dim: false };

  const empty = chat.messages.length === 0 && !busy;
  const talkLabel = call ? "End voice conversation" : "Start voice conversation";

  return (
    <section
      id="navigator"
      aria-label="UPGRADRRR AI Navigator"
      className="relative mx-auto grid w-full max-w-7xl scroll-mt-6 gap-10 px-4 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14"
    >
      <div className="flex flex-col items-start gap-6">
        <p className={`${PILL} px-4 py-1.5 font-mono text-[11px] uppercase tracking-widest text-accent`}>● {s.tagline}</p>
        <h2 className="font-display text-4xl font-black uppercase leading-[0.92] tracking-tighter sm:text-6xl">
          {s.titleA} <span className="bg-brand bg-clip-text text-transparent">{s.titleB}</span>
        </h2>
        <p className="max-w-md text-base text-muted-foreground sm:text-lg">{s.talkSub}</p>
        {voiceReady && (
          <div className="flex w-full max-w-sm flex-col gap-3">
            {call ? (
              <button
                type="button"
                aria-label={talkLabel}
                onClick={toggleCall}
                className="flex h-14 items-center justify-center gap-2.5 rounded-2xl border border-border-strong bg-background/40 px-6 font-display text-xs font-bold uppercase tracking-wider text-foreground backdrop-blur transition-transform hover:scale-[1.02]"
              >
                <PhoneOffIcon className="size-4 shrink-0" />
                <span className="truncate">{s.callEnd}</span>
              </button>
            ) : (
              <SlideToTalk label={s.talkCta} ariaLabel={talkLabel} onDone={toggleCall} />
            )}
            <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              {steps.map((step) => step.label).join("  →  ")}
            </p>
          </div>
        )}
      </div>

      <div ref={cardRef} className="flex h-[min(680px,88dvh)] min-w-0 scroll-my-4 flex-col overflow-hidden rounded-[2rem] border border-border-strong bg-card shadow-glow backdrop-blur-xl">
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3 md:px-6">
          <Avatar size="size-10" phase={active || call ? phase : undefined} />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-black uppercase leading-none tracking-tight">Navigator AI</p>
            <p role="status" aria-live="polite" className="mt-1.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              <Waveform active={active} />
              <span className="truncate">{statusText}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label="Language" className="flex h-9 items-center gap-0.5 rounded-xl border border-border bg-background/40 p-1">
              {LANGS.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={lang === l}
                  onClick={() => setLang(l)}
                  className={`h-full rounded-lg px-2.5 font-mono text-[11px] font-semibold tracking-widest transition-colors ${
                    lang === l ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </header>

        {call ? (
          <div className="nav-msg flex min-h-0 flex-1 flex-col items-center justify-between gap-4 overflow-y-auto bg-[radial-gradient(60%_45%_at_50%_32%,color-mix(in_oklab,var(--primary)_24%,transparent),transparent)] px-5 py-5 text-center md:px-8">
            <ol className="grid w-full max-w-md grid-cols-3 gap-1.5">
              {steps.map((step, i) => (
                <li
                  key={step.id}
                  aria-current={step.id === phase ? "step" : undefined}
                  className={`flex items-center justify-center gap-1.5 rounded-full border px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                    step.id === phase ? "border-accent/60 bg-accent/10 text-accent" : "border-border text-muted-foreground"
                  }`}
                >
                  <span className="opacity-60">0{i + 1}</span>
                  <span className="truncate">{step.label}</span>
                </li>
              ))}
            </ol>

            <div className="flex flex-col items-center gap-5 pt-3">
              <Avatar size="size-24 sm:size-32" phase={phase} />
              <p className="font-display text-xl font-black uppercase leading-none tracking-tight sm:text-2xl">{phaseLabel}</p>
              <div aria-hidden className="flex h-8 items-center gap-[3px]" style={{ ["--amp" as string]: phase === "speak" ? 1 : 0.45 }}>
                {METER.map((i) => (
                  <span
                    key={i}
                    className={`h-full w-[3px] rounded-full ${phase === "think" ? "scale-y-[0.15] bg-muted-foreground/50" : `nav-eq ${phase === "listen" ? "bg-accent" : "bg-foreground/80"}`}`}
                    style={{ animationDuration: `${0.5 + ((i * 37) % 7) * 0.09}s`, animationDelay: `-${(i * 0.13) % 0.9}s` }}
                  />
                ))}
              </div>
            </div>

            <div className="flex min-h-[5.25rem] w-full max-w-md flex-col gap-1.5 rounded-2xl border border-border bg-background/50 px-4 py-3 text-left">
              <span className="font-mono text-[10px] uppercase tracking-widest text-accent">{caption.who}</span>
              <p className={`line-clamp-3 text-[15px] leading-snug ${caption.dim ? "text-muted-foreground" : "text-foreground"}`}>{caption.text}</p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!speaking}
                onClick={speaker.stop}
                className="flex h-12 items-center gap-2 rounded-full border border-border-strong bg-background/40 px-5 font-display text-[11px] font-bold uppercase tracking-wider transition-colors hover:bg-secondary disabled:opacity-40 disabled:hover:bg-background/40"
              >
                <HandIcon className="size-4 shrink-0" />
                {s.interrupt}
              </button>
              <button
                type="button"
                onClick={toggleCall}
                className="flex h-12 items-center gap-2 rounded-full bg-destructive px-6 font-display text-[11px] font-bold uppercase tracking-wider text-destructive-foreground transition-transform hover:scale-[1.03]"
              >
                <PhoneOffIcon className="size-4 shrink-0" />
                {s.callEnd}
              </button>
            </div>
          </div>
        ) : (
          <>
            <Conversation className="min-h-0">
              <ConversationContent className="min-h-full gap-5 p-4 md:p-6">
                {empty ? (
                  <div className="nav-msg my-auto flex flex-col items-center gap-5 py-4 text-center">
                    <div className="p-3 sm:p-6 [@media(max-height:720px)]:hidden">
                      <Avatar size="size-20 sm:size-24" phase={speaking ? "speak" : undefined} orbit />
                    </div>
                    <div className="max-w-md text-[15px] leading-[1.65] text-muted-foreground">
                      <MessageResponse>{welcome.text}</MessageResponse>
                    </div>
                    {speaker.supported && (
                      <SpeakButton label={s.hear} speaking={speaker.speakingId === welcome.id} onSpeak={() => speaker.speak(welcome.id, welcome.text, lang)} onStop={speaker.stop} />
                    )}
                    <div className="grid w-full max-w-lg grid-cols-2 gap-2">
                      {s.chips.map((chip, i) => {
                        const Icon = CHIP_ICONS[i] ?? LayersIcon;
                        return (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => send(chip.label, chip.start === true)}
                            className="group/chip flex min-w-0 items-center justify-center gap-3 rounded-2xl border border-border bg-background/40 px-2.5 py-3 sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:p-3 sm:text-left transition-colors hover:border-border-strong hover:bg-secondary/60"
                          >
                            <span className="hidden size-9 items-center justify-center rounded-xl bg-secondary text-foreground sm:flex">
                              <Icon className="size-4" />
                            </span>
                            <span className="truncate text-[13px] font-medium sm:text-sm">{chip.label}</span>
                            <ArrowUpRightIcon className="hidden size-4 text-muted-foreground sm:block transition-colors group-hover/chip:text-accent" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <>
                    <BotRow>
                      <MessageContent className={BOT_BUBBLE}>
                        <MessageResponse>{welcome.text}</MessageResponse>
                      </MessageContent>
                    </BotRow>
                    {chat.messages.map((m) =>
                      m.role === "user" ? (
                        <Message key={m.id} from="user" className="nav-msg max-w-[82%]">
                          <MessageContent className={USER_BUBBLE}>{m.text}</MessageContent>
                        </Message>
                      ) : (
                        <BotRow key={m.id}>
                          <MessageContent className={`${BOT_BUBBLE} ${m.failed ? "text-destructive" : ""}`}>
                            <MessageResponse>{m.text}</MessageResponse>
                          </MessageContent>
                          {m.form && (
                            <div className="w-full max-w-md">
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
                          {!m.failed && speaker.supported && chat.status !== "streaming" && (
                            <SpeakButton label={s.hear} speaking={speaker.speakingId === m.id} onSpeak={() => speaker.speak(m.id, m.text, lang)} onStop={speaker.stop} />
                          )}
                        </BotRow>
                      ),
                    )}
                    {chat.status === "submitted" && (
                      <div role="status" aria-label={s.thinking} className="nav-msg flex items-start gap-2.5">
                        <BotFace />
                        <span className="flex h-11 items-center gap-1.5 rounded-2xl rounded-tl-md border border-border bg-background/50 px-4">
                          {[0, 1, 2].map((i) => (
                            <span key={i} className="nav-dot size-1.5 rounded-full bg-foreground" style={{ animationDelay: `${i * 0.16}s` }} />
                          ))}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </ConversationContent>
              <ConversationScrollButton />
            </Conversation>

            <div className="border-t border-border px-4 pb-4 pt-3 md:px-6 md:pb-5">
              {!empty && (
                <Suggestions key={lang} className="pb-3">
                  {s.chips.map((chip) => (
                    <Suggestion
                      key={chip.label}
                      suggestion={chip.label}
                      disabled={busy}
                      onClick={(text) => send(text, chip.start === true)}
                      className={`${PILL} h-8 px-3.5 text-xs font-medium text-muted-foreground hover:border-accent/60 hover:bg-background/40 hover:text-foreground`}
                    />
                  ))}
                </Suggestions>
              )}
              <PromptInput
                onSubmit={(message) => send(message.text)}
                className="[&_[data-slot=input-group]]:rounded-2xl [&_[data-slot=input-group]]:border-border-strong [&_[data-slot=input-group]]:bg-background/60"
              >
                <PromptInputTextarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={listening ? s.listening : s.placeholder}
                  className="max-h-28 min-h-11 text-[15px]"
                />
                <PromptInputFooter className="justify-between">
                  <PromptInputTools>
                    {dictation.supported && (
                      <PromptInputButton
                        aria-label={listening ? "Stop listening" : "Speak your message"}
                        aria-pressed={listening}
                        disabled={busy}
                        onClick={() => (listening ? dictation.stop() : dictation.start(lang))}
                        className={listening ? "text-accent" : ""}
                      >
                        <MicIcon className="size-4" />
                        {listening && <Waveform active />}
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
          </>
        )}
      </div>
    </section>
  );
}

function BotFace() {
  return <img src={avatar.url} alt="" width={56} height={56} loading="lazy" className="mt-0.5 size-7 shrink-0 rounded-full border border-border-strong object-cover" />;
}

function BotRow({ children }: { children: ReactNode }) {
  return (
    <Message from="assistant" className="nav-msg max-w-[92%] flex-row items-start gap-2.5">
      <BotFace />
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </Message>
  );
}
