import { createServerFn } from "@tanstack/react-start";
import { leadSchema } from "./config";
import { saveLead } from "./store.server";

export const submitMissionLead = createServerFn({ method: "POST" })
  .inputValidator((d) => leadSchema.parse(d))
  .handler(async ({ data }) => {
    await saveLead(data);
    return { ok: true as const };
  });
