// Client-safe constants and helpers shared by the Navigator widget and its server code.
import { z } from "zod";

/** Languages the visitor can pick; there is no automatic detection. */
export const LANGS = ["en", "fr"] as const;
export type Lang = (typeof LANGS)[number];

export const MODULES = ["MOD-01 // APPS", "MOD-02 // WEBSITES", "MOD-03 // GRAPHIC DESIGN", "MOD-04 // DIGITAL MARKETING"] as const;

export const SPEECH_LOCALE: Record<Lang, string> = { en: "en-US", fr: "fr-FR" };

export type VoiceInfo = { name: string; lang: string; localService: boolean };

/** Index of the most natural-sounding installed voice for a language, or -1 when none speaks it. */
export function pickVoiceIndex(voices: readonly VoiceInfo[], lang: Lang): number {
  const locale = SPEECH_LOCALE[lang].toLowerCase();
  let best = -1;
  let bestScore = -Infinity;
  voices.forEach((v, i) => {
    const code = v.lang.toLowerCase().replace("_", "-");
    if (!code.startsWith(lang)) return;
    let score = 0;
    if (/natural|neural/i.test(v.name)) score += 6;
    if (/premium|enhanced/i.test(v.name)) score += 5;
    if (/google/i.test(v.name)) score += 4;
    if (/online|siri/i.test(v.name)) score += 3;
    if (!v.localService) score += 1;
    if (code === locale) score += 1;
    if (/espeak|compact|pico|festival/i.test(v.name)) score -= 6;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

/** Removes markdown symbols and emojis so read-aloud speech sounds natural. */
export function stripForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_~#|]+/g, "")
    .replace(/\/\//g, ", ")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}✓✦▶]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Text as it should be read aloud in a language: markdown removed, the brand name written the way
 * it is pronounced (voices otherwise spell UPGRADRRR letter by letter), module codes expanded and
 * shouted capitals lowered so they are read as words.
 */
export function toSpeakable(text: string, lang: Lang): string {
  let out = stripForSpeech(text);
  const brand = { en: "Upgrader", fr: "Eupgrédeur" }[lang];
  out = out.replace(/upgradr+/gi, brand);
  out = out.replace(/MOD-0*(\d+)/gi, "Module $1");
  out = out.replace(/\b[A-ZÀ-Ý]{3,}\b/g, (w) => w.charAt(0) + w.slice(1).toLowerCase());
  return out.replace(/\s+,/g, ",").replace(/(,\s*){2,}/g, ", ").replace(/\s+/g, " ").trim();
}

/** Splits speech into short sentences: browsers cut off or stall on one long utterance. */
export function splitForSpeech(text: string, max = 180): string[] {
  const sentences = text.match(/[^.!?\n]+[.!?]*/g) ?? [];
  const chunks: string[] = [];
  for (const raw of sentences) {
    let rest = raw.trim();
    while (rest.length > max) {
      const cut = rest.lastIndexOf(" ", max);
      const at = cut > 40 ? cut : max;
      chunks.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) chunks.push(rest);
  }
  return chunks;
}

export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(4000),
});

export const chatRequestSchema = z.object({
  conversationId: z.string().uuid(),
  lang: z.enum(LANGS),
  messages: z.array(chatMessageSchema).min(1).max(60),
});

export const leadSchema = z.object({
  name: z.string().trim().min(1).max(100),
  contact: z.string().trim().min(3).max(200),
  modules: z.array(z.enum(MODULES)).min(1).max(MODULES.length),
  brief: z.string().trim().min(5).max(2000),
  language: z.enum(LANGS),
  conversationId: z.string().uuid(),
  transcript: z.array(chatMessageSchema).max(60),
});
export type LeadInput = z.infer<typeof leadSchema>;

export type BriefPrefill = { name?: string; contact?: string; modules?: string[]; brief?: string };

/** One line of the stream the chat route sends to the widget. */
export type NavigatorEvent =
  | { t: "delta"; v: string }
  | { t: "form"; v: BriefPrefill }
  | { t: "error"; v: string };

type Strings = {
  chips: { label: string; start?: boolean }[];
  welcome: string;
  placeholder: string;
  thinking: string;
  listening: string;
  callEnd: string;
  tagline: string;
  titleA: string;
  titleB: string;
  talkCta: string;
  talkSub: string;
  stepListen: string;
  stepThink: string;
  stepSpeak: string;
  hintListen: string;
  interrupt: string;
  you: string;
  hear: string;
  formIntro: string;
  formTitle: string;
  name: string;
  contact: string;
  modules: string;
  brief: string;
  transmit: string;
  transmitting: string;
  done: string;
  formError: string;
  chatError: string;
};

export const STRINGS: Record<Lang, Strings> = {
  en: {
    chips: [{ label: "Explore Modules" }, { label: "View Missions" }, { label: "Start a Project", start: true }, { label: "Pricing & Timeline" }],
    welcome: "Comms online. I'm the UPGRADRRR Navigator, a talking AI — slide the talk button to speak with me, or just type. Ask about our modules, our cleared missions, or start your project.",
    placeholder: "Type your message…",
    thinking: "Navigator is thinking…",
    listening: "Listening…",
    callEnd: "End call",
    tagline: "Talking AI · Online",
    titleA: "Talk to",
    titleB: "our AI",
    talkCta: "Slide to talk",
    talkSub: "Ask about our modules and missions, or start your project. I listen and answer out loud, in English or French.",
    stepListen: "Listening",
    stepThink: "Thinking",
    stepSpeak: "Speaking",
    hintListen: "Go ahead, I'm listening…",
    interrupt: "Interrupt",
    you: "You",
    hear: "Hear it",
    formIntro: "Mission logged. Fill in your brief below and we'll take it from there.",
    formTitle: "TRANSMIT MISSION BRIEF",
    name: "Name",
    contact: "Email or WhatsApp",
    modules: "Needed module(s)",
    brief: "Project brief",
    transmit: "Transmit brief",
    transmitting: "Transmitting…",
    done: "✓ MISSION TRANSMITTED — WE REPLY WITHIN 24H",
    formError: "Transmission failed. Check the fields and try again.",
    chatError: "Signal lost. Please try again in a moment.",
  },
  fr: {
    chips: [{ label: "Nos Modules" }, { label: "Nos Missions" }, { label: "Lancer un Projet", start: true }, { label: "Tarifs & Délais" }],
    welcome: "Comms en ligne. Je suis le Navigator d'UPGRADRRR, une IA qui parle — glissez le bouton vocal pour me parler, ou écrivez. Modules, missions, ou lancez votre projet.",
    placeholder: "Écrivez votre message…",
    thinking: "Le Navigator réfléchit…",
    listening: "Écoute en cours…",
    callEnd: "Raccrocher",
    tagline: "IA parlante · En ligne",
    titleA: "Parlez à",
    titleB: "notre IA",
    talkCta: "Glissez pour parler",
    talkSub: "Posez vos questions sur nos modules et missions, ou lancez votre projet. J'écoute et je réponds à voix haute, en français ou en anglais.",
    stepListen: "Écoute",
    stepThink: "Réflexion",
    stepSpeak: "Parole",
    hintListen: "Allez-y, je vous écoute…",
    interrupt: "Interrompre",
    you: "Vous",
    hear: "Écouter",
    formIntro: "Mission enregistrée. Remplissez votre brief ci-dessous et on s'occupe du reste.",
    formTitle: "TRANSMETTRE LE BRIEF",
    name: "Nom",
    contact: "Email ou WhatsApp",
    modules: "Module(s) souhaité(s)",
    brief: "Brief du projet",
    transmit: "Transmettre le brief",
    transmitting: "Transmission…",
    done: "✓ MISSION TRANSMISE — RÉPONSE SOUS 24H",
    formError: "Échec de la transmission. Vérifiez les champs et réessayez.",
    chatError: "Signal perdu. Réessayez dans un instant.",
  },
};
