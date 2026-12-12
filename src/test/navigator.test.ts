import { describe, expect, it } from "vitest";
import { LANGS, chatRequestSchema, leadSchema, pickVoiceIndex, splitForSpeech, stripForSpeech, toSpeakable } from "@/lib/navigator/config";
import { summarizeTranscript } from "@/lib/navigator/store.server";

describe("navigator languages", () => {
  const request = { conversationId: "3b0e2c56-7d0f-4a55-9c53-0a2f4b6f9d11", messages: [{ role: "user", content: "Hi" }] };
  it("offers French and English only, with no automatic detection", () => {
    expect([...LANGS].sort()).toEqual(["en", "fr"]);
    expect(chatRequestSchema.safeParse({ ...request, lang: "fr" }).success).toBe(true);
    expect(chatRequestSchema.safeParse({ ...request, lang: "auto" }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ ...request, lang: "ar" }).success).toBe(false);
  });
});

describe("stripForSpeech", () => {
  it("removes markdown symbols and emojis before reading aloud", () => {
    expect(stripForSpeech("**Mission logged** 🚀 see [our site](https://x.y) and `MOD-01`\n- item")).toBe(
      "Mission logged see our site and MOD-01 item",
    );
  });
});

describe("mission lead rules", () => {
  const base = {
    name: "Amira",
    contact: "amira@example.com",
    modules: ["MOD-02 // WEBSITES"],
    brief: "A new website for my clinic",
    language: "fr",
    conversationId: "3b0e2c56-7d0f-4a55-9c53-0a2f4b6f9d11",
    transcript: [],
  };
  it("accepts a complete brief", () => {
    expect(leadSchema.safeParse(base).success).toBe(true);
  });
  it("requires name, contact, at least one module and a brief", () => {
    expect(leadSchema.safeParse({ ...base, name: " " }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, contact: "" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, modules: [] }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, brief: "" }).success).toBe(false);
  });
  it("summarises the conversation for the saved lead", () => {
    expect(
      summarizeTranscript([
        { role: "user", content: "I need an app" },
        { role: "assistant", content: "Mission logged" },
      ]),
    ).toBe("Visitor: I need an app\nAI: Mission logged");
  });
});

describe("voice choice", () => {
  const voices = [
    { name: "eSpeak English", lang: "en-US", localService: true },
    { name: "Microsoft David", lang: "en-US", localService: true },
    { name: "Google US English", lang: "en-US", localService: false },
    { name: "Microsoft Aria Online (Natural)", lang: "en-US", localService: false },
    { name: "Google français", lang: "fr-FR", localService: false },
  ];
  it("prefers the most natural voice for the language", () => {
    expect(pickVoiceIndex(voices, "en")).toBe(3);
    expect(pickVoiceIndex(voices, "fr")).toBe(4);
  });
  it("reports when no voice speaks the language", () => {
    expect(pickVoiceIndex(voices.slice(0, 4), "fr")).toBe(-1);
  });
});

describe("spoken text", () => {
  it("says the brand as a word in each language instead of spelling it", () => {
    expect(toSpeakable("Bienvenue chez UPGRADRRR !", "fr")).toBe("Bienvenue chez Eupgrédeur !");
    expect(toSpeakable("Welcome to UPGRADRRR.", "en")).toBe("Welcome to Upgrader.");
  });
  it("reads module codes and capitals as words", () => {
    expect(toSpeakable("**MOD-02 // WEBSITES** is ready", "en")).toBe("Module 2, Websites is ready");
    expect(toSpeakable("MOD-01 // APPS", "fr")).toBe("Module 1, Apps");
  });
  it("splits long replies into short sentences", () => {
    expect(splitForSpeech("First one. Second one! Third?")).toEqual(["First one.", "Second one!", "Third?"]);
    expect(splitForSpeech("word ".repeat(100)).every((c) => c.length <= 180)).toBe(true);
  });
});
