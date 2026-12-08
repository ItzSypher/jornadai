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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Journey planner architecture
- Store optional address and employee roster fields in the simulation payload with schema defaults for older records; reuse the nominal roster in the screen and PDF without changing clock arithmetic.
- Look up postal addresses from the browser with validated ViaCEP responses and editable fallback fields; send only the postal code to the address provider.
- Keep journey math, compliance checks, public forms, PDF generation and administration in separate modules, so legal changes do not alter time arithmetic.
- Compute in integer clock minutes and handle overnight shifts and cyclic weekly rests; salary and reduced night-hour calculations require a separate validated implementation.
- Require server-validated consent before privileged insertion of public simulation leads; never expose private simulations to anonymous clients.
- Authorize administration through the protected user_roles table on every server operation; new accounts never receive admin privileges automatically.
- Super administrators inherit administrator access through has_role and cannot be demoted through the ordinary user editor; this protects the owner's access.
- Keep protected-role detection in a tested browser-safe permissions module and enforce it after server authorization; UI labels never grant privileges.
- Gate public planning and lead creation with the persisted manual access flag, not campaign dates; the admin panel remains accessible while public use is blocked.
- Collective agreements are documentary records, not automatically matched or approved from CNAE alone; public results retain legal-validation pending status.

- Generate print PDFs with flowing table pagination, analysis before a landscape nominal roster, and white backgrounds; this keeps results readable without fixed-position overlaps.
- Build PDF adjustment rows from the same employee cycle used on screen, grouping only identical working clocks per employee; this keeps reports concise without losing daily edits or rotation assignments.
- Expand the saved roster cycle into every calendar week of the PDF emission month before detailed schedules, anchoring cycle week one to the Monday week containing day one; this makes monthly dates and repeated rotations deterministic on regeneration.
- Generate weekly rotation as a repeating cycle of complete employee assignments and check actual cycle boundaries separately; this preserves coverage and exposes rest risks hidden by a single week.
- Keep the presentation at the index route and the usable planner at /planejador; distinct leaf metadata preserves direct access and discoverability.
- Store operating modes in the simulation payload with a legacy default and resolve business windows separately from employee clock arithmetic; 24-hour opening is not a 24-hour employee shift or guaranteed hourly coverage.
- Prepare public PDF blobs after consent, then expose one user-initiated action that delivers the ready file and opens Wallace Moura's personalized WhatsApp conversation; this preserves mobile activation and avoids duplicate leads.
- Decide per-email trial access in the tested browser-safe trial module and enforce it on the server before inserting a lead; the early form check is advisory only and returns just a status, never customer records.
- Derive sitemap URLs from required staticData.sitemap route decisions through src/lib/sitemap.ts; exclude administration subtrees and omit lastmod without page-specific timestamps, so discovery tracks public routes without exposing private surfaces.
