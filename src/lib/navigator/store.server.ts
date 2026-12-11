// Server-only writes for the Navigator. Visitors are anonymous, so these go through the admin
// client after the caller's input has been validated; the tables have no visitor-facing policies.
import type { LeadInput } from "./config";

export async function saveChatMessage(row: {
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  language: string;
}): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("chat_messages").insert({
    conversation_id: row.conversationId,
    role: row.role,
    content: row.content,
    language: row.language,
  });
  if (error) console.error("chat_messages insert failed:", error.message);
}

export function summarizeTranscript(transcript: LeadInput["transcript"]): string {
  const text = transcript
    .map((m) => `${m.role === "user" ? "Visitor" : "AI"}: ${m.content.replace(/\s+/g, " ").trim()}`)
    .join("\n");
  return text.length > 3000 ? `…${text.slice(-3000)}` : text;
}

export async function saveLead(input: LeadInput): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("mission_leads").insert({
    name: input.name,
    contact: input.contact,
    modules: [...input.modules],
    brief: input.brief,
    language: input.language,
    conversation_id: input.conversationId,
    conversation_summary: summarizeTranscript(input.transcript),
  });
  if (error) {
    console.error("mission_leads insert failed:", error.message);
    throw new Error("Could not save the mission brief");
  }
}
