import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MicIcon, PhoneOffIcon, SquareIcon, Volume2Icon } from "lucide-react";
import avatar from "@/assets/navigator-cat.jpg.asset.json";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageAction, MessageActions, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputButton, PromptInputFooter, PromptInputSubmit, PromptInputTextarea, PromptInputTools } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { LANGS, STRINGS, type Lang } from "@/lib/navigator/config";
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
          <span aria-hidden className="nav-orbit absolute -inset-[34%] hidden rounded-full border border-accent/70 sm:block" />
          <span aria-hidden className="nav-orbit-rev absolute -inset-[22%] hidden rounded-full border border-indigo sm:block" />
        </>
      )}
      <span aria-hidden className={`absolute -inset-1 rounded-full border ${active ? "nav-ring border-accent" : "nav-breathe border-border-strong"}`} />
      {active && <span aria-hidden className="nav-ripple absolute -inset-1 rounded-full border border-accent/50" />}
      <img src={avatar.url} alt="" width={176} height={176} loading="lazy" className={`relative size-full rounded-full object-cover ${active ? "nav-talk" : "nav-float"}`} />
    </span>
  );
}

const MAX_SILENT_ROUNDS = 3;

export function NavigatorChat() {
  const [lang, setLang] = useState<Lang>("en");
  // Voice conversation: listen, send, speak the reply, listen again, until ended.
  const [call, setCall] = useState(false);
  const callRef = useRef(false);
  callRef.current = call;
  const silentRounds = useRef(0);
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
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

  const toggleCall = () => {
    silentRounds.current = 0;
    if (call) {
      speaker.stop();
      dictation.stop();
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
  const statusText = call ? (steps.find((x) => x.id === phase)?.label ?? s.tagline) : listening ? s.listening : s.tagline;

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

        <div className="flex items-center gap-5 sm:gap-8 sm:py-6 sm:ps-8">
          <Avatar active={active} orbit size="size-20 sm:size-28" />
          <div className="min-w-0">
            <p className="font-display text-lg font-black uppercase leading-none tracking-tight">Navigator AI</p>
            <p role="status" aria-live="polite" className="mt-2.5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              <Waveform active={active} />
              <span className="truncate">{statusText}</span>
            </p>
          </div>
        </div>

        <div className="flex w-full max-w-md flex-col gap-3">
          <div className="flex items-center gap-3">
            {voiceReady && (
              <button
                type="button"
                aria-label={call ? "End voice conversation" : "Start voice conversation"}
                onClick={toggleCall}
                className={`flex h-14 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-2xl px-5 font-display text-xs font-bold uppercase tracking-wider transition-transform hover:scale-[1.02] ${
                  call ? "border border-border-strong bg-background/40 text-foreground backdrop-blur" : "bg-accent text-accent-foreground"
                }`}
              >
                {call ? <PhoneOffIcon className="size-4 shrink-0" /> : <MicIcon className="size-4 shrink-0" />}
                <span className="truncate">{call ? s.callEnd : s.talkCta}</span>
              </button>
            )}
            <div role="radiogroup" aria-label="Language" className="flex h-14 shrink-0 items-center gap-1 rounded-2xl border border-border-strong bg-background/40 p-1.5 backdrop-blur">
              {LANGS.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={lang === l}
                  onClick={() => setLang(l)}
                  className={`h-full rounded-xl px-3.5 font-mono text-[11px] font-semibold tracking-widest transition-colors ${
                    lang === l ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          {call && (
            <ol className="grid grid-cols-3 gap-1.5">
              {steps.map((step, i) => (
                <li
                  key={step.id}
                  aria-current={step.id === phase ? "step" : undefined}
                  className={`flex flex-col gap-1 truncate rounded-xl border px-3 py-2 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                    step.id === phase ? "border-accent/60 bg-accent/10 text-accent" : "border-border text-muted-foreground"
                  }`}
                >
                  <span className="opacity-70">0{i + 1}</span>
                  <span className="truncate">{step.label}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="flex h-[min(620px,82dvh)] min-w-0 flex-col overflow-hidden rounded-[2rem] border border-border-strong bg-card shadow-glow backdrop-blur-xl">
        <Conversation className="min-h-0">
          <ConversationContent className="gap-6 p-5 md:p-8">
            <Message from="assistant">
              <MessageContent className={BOT_TEXT}>
                <BotLabel />
                <MessageResponse>{welcome.text}</MessageResponse>
              </MessageContent>
              {speaker.supported && (
                <MessageActions>
                  <SpeakAction speaking={speaker.speakingId === welcome.id} onSpeak={() => speaker.speak(welcome.id, welcome.text, lang)} onStop={speaker.stop} />
                </MessageActions>
              )}
            </Message>
            {chat.messages.map((m) => (
              <Message key={m.id} from={m.role} className={m.role === "user" ? "max-w-[80%]" : "max-w-[90%]"}>
                <MessageContent className={`${m.role === "assistant" ? BOT_TEXT : USER_BUBBLE} ${m.failed ? "text-destructive" : ""}`}>
                  {m.role === "assistant" && <BotLabel />}
                  {m.role === "assistant" ? <MessageResponse>{m.text}</MessageResponse> : m.text}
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
                {m.role === "assistant" && !m.failed && speaker.supported && (
                  <MessageActions>
                    <SpeakAction speaking={speaker.speakingId === m.id} onSpeak={() => speaker.speak(m.id, m.text, lang)} onStop={speaker.stop} />
                  </MessageActions>
                )}
              </Message>
            ))}
            {chat.status === "submitted" && (
              <Message from="assistant">
                <MessageContent>
                  <Shimmer className="font-mono text-[11px] uppercase tracking-widest">{s.thinking}</Shimmer>
                </MessageContent>
              </Message>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

        <div className="border-t border-border px-4 pb-4 pt-3 md:px-8 md:pb-6">
          <Suggestions key={lang} className="pb-3">
            {s.chips.map((chip) => (
              <Suggestion
                key={chip.label}
                suggestion={chip.label}
                disabled={busy}
                onClick={(text) => send(text, chip.start === true)}
                className={`${PILL} h-8 px-3.5 font-mono text-[11px] font-normal uppercase tracking-wider text-muted-foreground hover:border-accent/60 hover:bg-background/40 hover:text-foreground`}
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
      </div>
    </section>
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
  "group-[.is-user]:rounded-2xl group-[.is-user]:rounded-br-md group-[.is-user]:border group-[.is-user]:border-border group-[.is-user]:bg-secondary group-[.is-user]:px-4 group-[.is-user]:py-2.5 group-[.is-user]:text-[15px] group-[.is-user]:leading-snug group-[.is-user]:text-secondary-foreground";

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

