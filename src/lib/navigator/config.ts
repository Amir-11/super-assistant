// Client-safe constants and helpers shared by the Navigator widget and its server code.
import { z } from "zod";

export const LANG_SETTINGS = ["auto", "en", "fr", "ar"] as const;
export type LangSetting = (typeof LANG_SETTINGS)[number];
export type Lang = Exclude<LangSetting, "auto">;

export const MODULES = ["MOD-01 // APPS", "MOD-02 // WEBSITES", "MOD-03 // GRAPHIC DESIGN", "MOD-04 // DIGITAL MARKETING"] as const;

export const SPEECH_LOCALE: Record<Lang, string> = { en: "en-US", fr: "fr-FR", ar: "ar-SA" };

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const FRENCH_WORDS =
  /(^|[^\p{L}])(bonjour|salut|merci|je|j'ai|nous|vous|notre|votre|vos|nos|est|avec|pour|une|des|les|quel|quelle|quels|projet|tarifs?|délais?|lancer|besoin|voudrais|comment|combien|pouvez|s'il)([^\p{L}]|$)/iu;

export function isArabic(text: string): boolean {
  return ARABIC.test(text);
}

/** Best guess of the language a piece of text is written in. */
export function detectLang(text: string): Lang {
  if (isArabic(text)) return "ar";
  if (/[éèêàùçôîûœ]/i.test(text) || FRENCH_WORDS.test(text)) return "fr";
  return "en";
}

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

const AR_SPOKEN: [RegExp, string][] = [
  [/GRAPHIC DESIGN/gi, "التصميم الجرافيكي"],
  [/DIGITAL MARKETING/gi, "التسويق الرقمي"],
  [/WEBSITES/gi, "المواقع"],
  [/APPS/g, "التطبيقات"],
  [/Navigator/gi, "نافيغيتور"],
];

/**
 * Text as it should be read aloud in a language: markdown removed, the brand name written the way
 * it is pronounced (voices otherwise spell UPGRADRRR letter by letter), module codes expanded and
 * shouted capitals lowered so they are read as words.
 */
export function toSpeakable(text: string, lang: Lang): string {
  let out = stripForSpeech(text);
  const brand = { en: "Upgrader", fr: "Eupgrédeur", ar: "أبغريدر" }[lang];
  out = out.replace(/upgradr+/gi, brand);
  out = out.replace(/MOD-0*(\d+)/gi, lang === "ar" ? "الوحدة $1" : "Module $1");
  if (lang === "ar") {
    for (const [pattern, spoken] of AR_SPOKEN) out = out.replace(pattern, spoken);
  }
  out = out.replace(/\b[A-ZÀ-Ý]{3,}\b/g, (w) => w.charAt(0) + w.slice(1).toLowerCase());
  return out.replace(/\s+,/g, ",").replace(/(,\s*){2,}/g, ", ").replace(/\s+/g, " ").trim();
}

/** Splits speech into short sentences: browsers cut off or stall on one long utterance. */
export function splitForSpeech(text: string, max = 180): string[] {
  const sentences = text.match(/[^.!?؟۔\n]+[.!?؟۔]*/g) ?? [];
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
  lang: z.enum(LANG_SETTINGS),
  messages: z.array(chatMessageSchema).min(1).max(60),
});

export const leadSchema = z.object({
  name: z.string().trim().min(1).max(100),
  contact: z.string().trim().min(3).max(200),
  modules: z.array(z.enum(MODULES)).min(1).max(MODULES.length),
  brief: z.string().trim().min(5).max(2000),
  language: z.enum(["en", "fr", "ar"]),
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
  callStart: string;
  callEnd: string;
  callActive: string;
  launcherTalk: string;
  tagline: string;
  noVoice: string;
  talkCta: string;
  talkSub: string;
  stepListen: string;
  stepThink: string;
  stepSpeak: string;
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
    welcome: "Comms online. I'm the UPGRADRRR Navigator, a talking AI — tap the talk button to speak with me, or just type. Ask about our modules, our cleared missions, or start your project.",
    placeholder: "Type your message…",
    thinking: "Navigator is thinking…",
    listening: "Listening…",
    callStart: "Start voice conversation",
    callEnd: "End voice conversation",
    callActive: "VOICE LINK ACTIVE",
    launcherTalk: "TALK TO ME",
    tagline: "TALKING AI · ONLINE",
    noVoice: "This device has no Arabic voice installed, so Arabic replies are shown as text only.",
    talkCta: "Tap to talk with me",
    talkSub: "I listen and answer out loud — EN / FR / AR",
    stepListen: "Listening",
    stepThink: "Thinking",
    stepSpeak: "Speaking",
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
    welcome: "Comms en ligne. Je suis le Navigator d'UPGRADRRR, une IA qui parle — appuyez sur le bouton vocal pour me parler, ou écrivez. Modules, missions, ou lancez votre projet.",
    placeholder: "Écrivez votre message…",
    thinking: "Le Navigator réfléchit…",
    listening: "Écoute en cours…",
    callStart: "Démarrer la conversation vocale",
    callEnd: "Terminer la conversation vocale",
    callActive: "LIAISON VOCALE ACTIVE",
    launcherTalk: "PARLEZ-MOI",
    tagline: "IA PARLANTE · EN LIGNE",
    noVoice: "Cet appareil n'a pas de voix arabe installée : les réponses en arabe s'affichent en texte uniquement.",
    talkCta: "Appuyez pour me parler",
    talkSub: "J'écoute et je réponds à voix haute — EN / FR / AR",
    stepListen: "Écoute",
    stepThink: "Réflexion",
    stepSpeak: "Parole",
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
  ar: {
    chips: [{ label: "استكشف الخدمات" }, { label: "مشاريعنا السابقة" }, { label: "ابدأ مشروعك", start: true }, { label: "الأسعار والمدة" }],
    welcome: "الاتصال جاهز. أنا Navigator من UPGRADRRR، ذكاء اصطناعي يتكلم — اضغط على زر التحدث لتكلمني أو اكتب. اسألني عن خدماتنا ومشاريعنا، أو ابدأ مشروعك.",
    placeholder: "اكتب رسالتك…",
    thinking: "المساعد يفكر…",
    listening: "جارٍ الاستماع…",
    callStart: "ابدأ محادثة صوتية",
    callEnd: "إنهاء المحادثة الصوتية",
    callActive: "الاتصال الصوتي نشط",
    launcherTalk: "تحدث معي",
    tagline: "ذكاء يتكلم · متصل",
    noVoice: "لا يوجد صوت عربي مثبت على هذا الجهاز، لذلك تظهر الردود العربية كنص فقط.",
    talkCta: "اضغط لتتحدث معي",
    talkSub: "أستمع وأجيب بصوت مسموع — EN / FR / AR",
    stepListen: "أستمع",
    stepThink: "أفكر",
    stepSpeak: "أتكلم",
    formIntro: "تم تسجيل المهمة. املأ ملخص مشروعك في الأسفل وسنتكفل بالباقي.",
    formTitle: "إرسال ملخص المهمة",
    name: "الاسم",
    contact: "البريد الإلكتروني أو واتساب",
    modules: "الخدمات المطلوبة",
    brief: "ملخص المشروع",
    transmit: "إرسال الملخص",
    transmitting: "جارٍ الإرسال…",
    done: "✓ تم إرسال المهمة — نرد خلال 24 ساعة",
    formError: "فشل الإرسال. تحقق من الحقول وحاول مجدداً.",
    chatError: "انقطع الاتصال. حاول مجدداً بعد لحظة.",
  },
};
