<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The Navigator chatbot lives in `src/components/navigator/` and is the only content of the page: `src/routes/index.tsx` renders just that section (`#navigator`, holding the page `h1`), never a floating widget and no other sections; its shared constants, copy and zod schemas live in `src/lib/navigator/config.ts`. Why: one source for languages, chips and validation on client and server.
- AI replies stream from the server route `src/routes/api/chat-navigator.ts` as newline-delimited JSON events (`NavigatorEvent`); this stack has no edge functions. Why: the widget needs a raw streamed response.
- Visitors are anonymous: `mission_leads` and `chat_messages` have no visitor policies and are written only through `src/lib/navigator/store.server.ts` after zod validation. Why: nobody outside the team may read leads or chats.
- Voice input/output uses browser speech APIs only, touched inside effects and event handlers. Why: zero cost and SSR-safe.
- The site uses one dark palette defined on `:root` in `src/styles.css` (no light theme). Why: matches the UPGRADRRR brand.
- Voice conversation mode is a loop in `NavigatorChat.tsx` (listen → send → speak → listen) driven by one effect on call/busy/speaking/listening state; it ends itself after `MAX_SILENT_ROUNDS` silent rounds. Why: hands-free talking without a paid voice model, and no endless mic loop.
- The Navigator is a two-column section: an intro column (title, talk button) and one chat card whose header holds the avatar, live status and language radios; a voice call replaces the card body with a call stage (avatar, steps, captions, interrupt and end). Lime is reserved for talk buttons and live status. Why: the owner wants it simple, at the level of the main site, and obviously a talking AI.
- The visitor picks the reply language from `LANGS` in `config.ts`; nothing detects language from text, and the server prompt always names the selected language. Why: the owner removed auto-detection.
- Palette, fonts and card shapes mirror the live upgradrrr site's tokens in `src/styles.css`. Why: the chat must look native when moved into that site.
- Fonts are loaded once in `__root.tsx` and named only through the `--font-sans`, `--font-display` and `--font-mono` tokens. Why: one place to change typography.
