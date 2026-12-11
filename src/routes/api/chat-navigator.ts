import { createFileRoute } from "@tanstack/react-router";
import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { chatRequestSchema, type BriefPrefill, type NavigatorEvent } from "@/lib/navigator/config";
import { buildSystemPrompt } from "@/lib/navigator/prompt.server";
import { saveChatMessage } from "@/lib/navigator/store.server";

const nullableString = { type: ["string", "null"] };

function parsePrefill(raw: string): BriefPrefill {
  const out: BriefPrefill = {};
  try {
    const v: unknown = JSON.parse(raw);
    if (v && typeof v === "object") {
      const r = v as Record<string, unknown>;
      if (typeof r["name"] === "string") out.name = r["name"];
      if (typeof r["contact"] === "string") out.contact = r["contact"];
      if (typeof r["brief"] === "string") out.brief = r["brief"];
      if (Array.isArray(r["modules"])) out.modules = r["modules"].filter((m): m is string => typeof m === "string");
    }
  } catch {
    // ignore malformed tool arguments: the card just opens empty
  }
  return out;
}

export const Route = createFileRoute("/api/chat-navigator")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = chatRequestSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
        const { conversationId, lang, messages } = parsed.data;
        const last = messages[messages.length - 1];
        if (!last || last.role !== "user") return Response.json({ error: "Invalid request" }, { status: 400 });

        await saveChatMessage({ conversationId, role: "user", content: last.content, language: lang });

        const encoder = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
          async start(controller) {
            const send = (e: NavigatorEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
            let reply = "";
            let formShown = false;
            try {
              const stream = await streamResponse(
                {
                  model: "openai/gpt-6-astra",
                  instructions: buildSystemPrompt(lang),
                  input: messages.map((m) => ({ role: m.role, content: m.content })),
                  reasoning: { effort: "low" },
                  tools: [
                    {
                      type: "function",
                      name: "open_mission_brief",
                      description:
                        "Show the TRANSMIT MISSION BRIEF card in the chat so the visitor can send their name, contact, needed modules and project brief.",
                      strict: true,
                      parameters: {
                        type: "object",
                        additionalProperties: false,
                        required: ["name", "contact", "modules", "brief"],
                        properties: {
                          name: nullableString,
                          contact: nullableString,
                          brief: nullableString,
                          modules: {
                            type: "array",
                            items: {
                              type: "string",
                              enum: ["MOD-01 // APPS", "MOD-02 // WEBSITES", "MOD-03 // GRAPHIC DESIGN", "MOD-04 // DIGITAL MARKETING"],
                            },
                          },
                        },
                      },
                    },
                  ],
                },
                { signal: request.signal },
              );
              for await (const event of stream) {
                if (event.type === "response.output_text.delta") {
                  reply += event.delta;
                  send({ t: "delta", v: event.delta });
                } else if (event.type === "response.output_item.done" && event.item.type === "function_call") {
                  if (event.item.name === "open_mission_brief" && !formShown) {
                    formShown = true;
                    send({ t: "form", v: parsePrefill(event.item.arguments) });
                  }
                }
              }
            } catch (error) {
              if (!request.signal.aborted) {
                if (error instanceof GatewayError) {
                  console.error("Navigator gateway error:", error.code, error.httpStatus, error.message, error.ids);
                  send({ t: "error", v: error.code });
                } else {
                  console.error("Navigator error:", error);
                  send({ t: "error", v: "unknown" });
                }
              }
            }
            const saved = [reply.trim(), formShown ? "[Mission brief card shown]" : ""].filter(Boolean).join("\n");
            if (saved) await saveChatMessage({ conversationId, role: "assistant", content: saved, language: lang });
            try {
              controller.close();
            } catch {
              // the visitor already disconnected
            }
          },
        });

        return new Response(body, {
          headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
        });
      },
    },
  },
});
