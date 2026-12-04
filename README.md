# Seidr: AI-Driven Threat Modeling Platform

Seidr is an advanced, AI-powered threat modeling application designed to streamline the process of identifying, analyzing, and mitigating security risks in software architecture. 

By taking natural language descriptions, system diagrams, and repository URLs, Seidr automatically constructs C4 architecture graphs, generates threat catalogs based on standard frameworks (STRIDE, PASTA, MAESTRO) or Hybrid TM, maps compliance gaps, and formulates actionable mitigation plans.

## 🌟 Key Features

- **Multi-Modal Context Ingestion**: Understands your system through text descriptions, architecture diagram uploads (using Vision LLMs), and heuristic repository scans.
- **Multiple Code Repositories**: Use **Add Repository** in New Model > Repositories to include several repositories in one assessment. Blank rows and duplicate URLs are ignored. Up to three repository analyses run concurrently; each successful analysis is labelled in the shared architecture and threat context. Findings and scanned files retain their repository source, while failures appear separately under Inputs Analysed. GitHub URLs support file scanning; other providers supply URL-based context only. Older single-repository reports remain supported.
- **Authenticated GitHub Access**: Check the real GitHub connection in **Administration > Integrations** or **New Model > Repositories**, then browse and add accessible public/private repositories. The local service reuses the active `gh` account on `github.com`; no token reaches the frontend. Repository metadata, documentation and source files all use authenticated, read-only GitHub REST endpoints, including private file content through the Contents API.
- **Redo Threat Model**: Open a completed report and select **Redo Threat Model** to open an editable new assessment with its original description, methodology, repository URLs, reference URL, document text, diagram analyses and original attachments prefilled. Modify/remove/replace inputs or choose another methodology, then run to create a separate model. Repository and website context is fetched again. The original report is never overwritten. Older reports without saved input snapshots can recover only retained text/URLs and show an explicit warning to reattach original files.
- **Two-Dimensional Repository Analysis**: Static code/configuration/dependency review (SAST/SCA) runs alongside metadata and documentation collection. GitHub repository metadata (including topics, description, homepage, license and timestamps), language statistics, latest release notes, README, SECURITY, architecture/design decisions, API documentation and other text docs become separately labelled sources in both C4 and final threat-analysis context. These sources survive empty code findings or a failed code-analysis agent. Long sources use the document digest agent. Documentation is collected independently of the 15-file static-code sample: up to 60 text files, 100,000 characters per file and 600,000 characters total per repository (distributed fairly), with four simultaneous file downloads. Truncation, exclusions, unavailable sources, API limits and incomplete file trees are reported. This does **not** run DAST against a live application. Default-branch text files and the latest release are in scope; external documentation links, wiki/issues, older releases and binary files are not crawled. Attach binary documents using Supporting Documents.
- **Full Supporting-Document Analysis**: Attachments are parsed in the browser: PDF (pdf.js, with vision OCR for scanned pages), Word (.docx via mammoth, best-effort .doc), Excel/ODS (SheetJS, every sheet), images (OCR), and text formats (CSV, Markdown, JSON/YAML, Terraform, logs, etc.). Every input (description, diagrams, documents, website briefing, repository analysis, knowledge base) is sanitised on its own and added to the threat agent's context as a labelled section with a fair size budget. Long documents are condensed by a Document Digest agent, so no single input can crowd out the rest. A suspicious input is excluded instead of aborting the run. The report's **Inputs Analysed** table shows the status of each input and how many characters were used.
- **Reference URL Spider**: Optionally provide a public URL; a server-side crawler fetches up to 25 same-site pages (depth 2, 60 s budget, robots.txt honoured, `security.txt`/security/privacy/trust pages seeded) and a Web Documentation agent turns the security, privacy, and architecture content into a cited briefing appended to the analysis context. Private, loopback, and link-local addresses are blocked on every DNS resolution and redirect (SSRF protection), and crawled pages pass the PII and prompt-injection gates.
- **System Description Summary**: The Assessment Scope & Knowledge Base card summarises the textual system description used for the analysis, with key security highlights.
- **Switchable C4 Threat Maps**: Use **Editable C4 / Archify C4** in C4 Architecture to switch between the existing editable Level 1/2/3 graph and the real [Archify](https://github.com/tt-a1i/archify) architecture renderer. Both use the same draft architecture, level, severity filter and threat explorer; switching retains unsaved edits. Archify's numbered flags inspect all findings on a component or data flow; threat cards and dashed arrows open the exact finding. Flow-only threats point to the actual flow, not a guessed endpoint. Unmapped findings remain visible in the explorer. Archify is a read-only preview; edit/save using the existing controls. The pinned, licensed renderer runs through the local Node service without Copilot inference or remote diagram hosting. The viewer is isolated from browser storage and network access. Rendering errors are explicit, with retry and the editable view still available. Restart `pnpm copilot:server` after upgrading to add the renderer endpoint. Static PDF diagrams are unchanged.
- **Intelligent Threat Catalog**: Identifies vulnerabilities, assigns CVSS scores, and explains exploitation paths based on the provided architecture.
- **Threat Modeling Methods**: Choose STRIDE, PASTA or Hybrid TM. See [Threat modeling methods](#threat-modeling-methods) for a brief guide.
- **Evidence & Risk Review**: Review canonical scenarios, exact source quotes/lines, confidence, confirmed ownership, controls and complete treatment actions. Each action records dependencies, an acceptance test, expected evidence and remaining risk. Closure requires passing retained verification for the assessed environment; acceptance is a separate, owned, expiring decision, never mitigation. Original observations and exact-scenario merge reasons remain in the register. Unverified scenarios receive an explicit verification request.
- **Separate Business and Technical Risk**: New assessments start **Review required**, with unrated business risk. An owner-approved, versioned 5-by-5 likelihood/impact rubric uses Low 1-5, Medium 6-11, High 12-19 and Critical 20-25. Unknown is never low; inherent, current and conditional target ratings remain separate. CVSS and DREAD never feed this matrix. Historical scores and old mitigation notes remain explicitly unverified.
- **Proposed Compliance Mappings**: AI-suggested relationships to required controls (for example NIST SP 800-53) need human review. Organizational business risks and obligations are supplied to analysis independently of policies. Empty mappings do not establish compliance; no control totals or completed integrations are invented.
- **AI Security Copilot**: Context-aware chat sidebar to interrogate the threat model, draft Jira tickets, or ask for specific mitigation code snippets.
- **Global Knowledge Base (RAG)**: Upload organizational policies and standards in the Admin dashboard to inform the AI's compliance and threat evaluations.
- **Multilingual Exports**: Translate technical report narrative into Spanish, German, French and other supported languages. Decision records, exact evidence, owner names and identifiers remain unchanged; the structured quality appendix currently retains its English labels and source wording.
- **Complete, Prioritized Reports**: PDF exports include an executive findings summary, a linked severity-ranked index, a landscape component-level C4 diagram with full component/relationship registers, detailed finding pages, compliance mappings and input coverage. Each finding retains its ID/title, methodology/category, affected component names/IDs, severity, CVSS estimate, evidence, attack path, exploitation-risk assessment, all mitigation actions and treatment status/justification. Hybrid findings also display structured DREAD dimensions and their independently calculated mean; legacy DREAD text remains in the attack path. CVSS measures severity, not exploitation probability. Missing legacy evidence, risk assessments or component detail are explicitly marked, never invented. CSV includes the complete ranked finding fields; JSON preserves the report data. PDF generation waits for the diagram and fonts before opening the browser's **Save as PDF** dialog; disable browser headers/footers for the cleanest result. Translation preserves canonical identifiers, scores, categories, severities and architecture so prioritization and coverage remain intact.

Context budgets account for section headings, source labels, and truncation markers; **Inputs Analysed** counts only source characters retained, not those labels or markers. Document-digest requests share a limit of three simultaneous calls across documents, and each upload batch processes at most three files at once. Image-analysis cache keys hash the complete image (plus the source label for OCR), preventing different images with similar file headers from sharing results.

### Evidence and review limitations

GitHub trees and file reads use one immutable commit SHA; live repository metadata and release information remain collection-time snapshots. Sanitized original extracted text, sampled code and crawled page text are retained locally alongside generated digests, with SHA-256 text hashes, versions and parent-source links. Original attachment bytes have separate recorded hashes. OCR and vision remain generated interpretations. Bounded, deterministic retrieval supplies located primary excerpts beyond digests; retrieval or a matching quote does not prove deployment effectiveness.

In **Evidence & Risk Review**, confirm the environment, version and scope, approve the business rubric, inspect located sources, assign owners and record ratings/actions. Add actual verification output under **Retained sources & verification artifacts**, select it for each passing test, then record an owned decision. Save scope/scenario/treatment changes before a fresh review: they invalidate previous ratings and verification. Semantic diagram edits also invalidate review; position-only changes do not. Stale concurrent saves are rejected and previous revisions are retained. Unsaved review drafts warn before navigation and cannot be exported as saved decisions.

These are **local self-attestations**, not authenticated approvals, independent exploit verification or tamper-proof audit records. The application recommendation is separate from the owner's recorded Go, Conditional go or Hold. Unknowns, incomplete work, unexamined coverage and unresolved conflicts prevent an unqualified Go. Conditional go records owned, expiring **pending gates**, not clearance to launch before they pass. Risk acceptance remains separate from mitigation.

The evidence-led review agent examines each component/flow inventory row, integration authority/data contracts, retries and failure paths, sensitive copies, and primary-source-selected AI/privacy/consequential-decision checks. Its located proposals never automatically become authoritative **Examined** coverage. Confirm applicability, owners, actual controls, regional/environment routes and supporting proof. Conflicts retain both claims and require an owned check, explanation and retained verification artifact to resolve. Actual requirements have application-issued IDs linked to original source quotes; a mapping does not certify legal applicability.

Failed or interrupted runs retain their input snapshots as incomplete records; **Redo Threat Model** starts a fresh run. Missing treatment can be retried without overwriting existing plans. Cancellation stops pending assignments; up to two active calls finish and their results are retained. The next retry handles remaining plans. Generation records identify the configured provider/model and configuration drift; an unspecified Copilot default is not falsely reported as an exact resolved model.

Human merge/keep/split operations require a reviewer and reason, retain original observations and old mappings, and reset affected decisions. Reassessment comparisons show added/changed/unchanged/merged/split/not-re-observed records; absence alone is never resolution. Redo pins the exact parent revision so later edits cannot change the comparison baseline. An ambiguous match can be linked after review; only scenario identity is reused, never old evidence or approvals. Saved revisions can be viewed/downloaded read-only. Provider, deployment/control, policy, incident and production-drift changes can explicitly invalidate review. Redo normally preserves system identity; select **Copy into a genuinely different system** to avoid inheriting lineage.

Use **Administration > Data Management > Private assessment backup & recovery** before upgrading. A validated backup includes models, original files (with byte checksums), complete source contents/lineage, saved revisions, policies and business risks. It **excludes provider-credential/settings tables, account/user records, integration settings and agent caches**, is not encrypted, and must be protected as sensitive data: original contents can themselves include secrets. The limit is 256 MiB; oversized exports fail rather than omit records. Restore validates all records and evidence/workflow relationships before one atomic transaction. Different data under an existing ID cancels the entire restore; use a separate browser profile rather than overwrite existing work. An ordinary report export is not a recovery backup.

New JSON exports use `seidr-assessment-v1`; their published structural schema is `/schemas/assessment-v1.schema.json`. Run `pnpm run schema:assessment` after changing contracts. Runtime checks additionally enforce canonical IDs and source-manifest/lineage completeness. Source text and original attachments are excluded from routine exports; evidence quotes and metadata remain sensitive. Legacy exports are labelled `legacy-unverified-v0`.

### Quality evaluation protocol

The offline evaluation runner makes **no inference calls** and never uploads data:

```powershell
node scripts\evaluate-assessment.mjs private-backup.json TM-ASSESSMENT case.json independent-review.json
```

`case.json` declares the cohort (`web-api`, `multi-repository`, `ai`, `consequential-decision`, `asynchronous`, or `incomplete-conflicting`), authorized source inventory, independently assigned material scenario IDs, required inventory IDs and seeded conflict IDs. For example:

```json
{"id":"tenant-api-v1","cohort":"web-api","authorizedSourceInventory":["approved design v1","repository commit SHA"],"materialScenarioIds":["tenant-isolation"],"requiredInventoryIds":["component:api","integration:read"],"seededConflictIds":["isolation-claim"]}
```

The optional independent-review file follows `independentReviewSchema` in `assessmentEvaluation.ts`: reviewer/independence and input-authorization attestations; expected-scenario-to-risk mappings with supported/unsupported/unclear judgment and reasons; additional claim reviews (including unmatched/false-positive risks); seeded-conflict mappings; incorrect-merge/duplicate IDs; decision agreement and measured owner effort/request/context counts. Missing measurements are `null`, never zero or a passing score. Without independent authorized review and a protocol frozen before the run, semantic/comparative metrics remain unavailable.

Before any live comparison, freeze matched scope, source versions/cutoffs, risk rubric, reference labels and exclusions for both tools. Use the six representative cohorts plus empty-input cases, reserve a held-out set, and use three repeated runs per approved case. Have two independent reviewers score anonymized outputs; retain disagreements and adjudication instead of replacing them with AI judgments. Predeclare sample sizes, decision tasks, acceptance margins, budgets and stopping rules before collecting results. Require every structural/closure-integrity gate, no worse unsupported-claim/incorrect-merge rate, and repeatable improvements in independently reviewed material coverage, decision agreement and owner task completion. Compare confidence with held-out observed outcomes, not with another model's confidence labels. Record missing tool capabilities separately from unequal evidence access.

The runner reports reproducible citations, examined inventory, proposal completeness versus confirmed ownership, proof-backed closure, reviewed semantic support, material recall, conflict recall, merge/duplicate errors and measured owner cost. It deliberately does not convert longer reports or more findings into quality. **Internal synthetic tests are not a commercial benchmark. Matched commercial outputs, approved inputs/budgets and independent review are still required; no superiority over Oplane is claimed.**

## 🛡️ Architecture & Security Pipeline

Seidr is designed with a **local-first** approach for sensitive architecture data.
- **Local Database**: All threat models, context documents, and business risks are stored entirely in your browser using **IndexedDB (via Dexie)**.
- **Original Inputs and Cache**: New assessments also save original form text (before redaction), document/image blobs, extraction results and vision analyses in a separate local input snapshot for reassessment. Protect access to this browser profile; it is not an encrypted vault. Report exports and translations do not include these private snapshots. Agent-result caching is local too, expires for reuse after seven days, and no longer sends results to Supabase. Deleting a report removes its snapshot/attachments; Delete All Models also clears the local agent cache. Old remote caches, if previously configured, are not automatically deleted.
- **Credentials**: GitHub Copilot uses the local Copilot runtime's login; no GitHub token is sent to or stored in the browser. Optional legacy providers still store API keys in IndexedDB (not an encrypted secret store).
- **Copilot Service**: A localhost-only Node.js bridge uses the official `@github/copilot-sdk`. Agent prompts and diagrams are sent through Copilot to the selected model; local-first storage does not mean offline inference. Copilot may retain session history under `COPILOT_HOME` (defaults to your home directory's `.copilot` folder). Coding tools and automatic configuration discovery are disabled for these inference sessions.
- **3-Gate Security Pipeline**: Before input hits the LLM, it passes through:
  1. *Structural Validation*: Prevents payload bloat.
  2. *PII Redaction*: Automatically strips emails and public IP addresses.
  3. *Prompt Injection Shield*: Scans for known jailbreak patterns (`ignore previous instructions`).

## 🛠️ Tech Stack

- **Frontend Framework**: React 19, TypeScript, Vite
- **Styling**: Tailwind CSS, `shadcn/ui` components
- **State & Local Storage**: Dexie.js (IndexedDB)
- **Diagrams & Graphs**: `@xyflow/react` (React Flow), locally bundled Archify architecture renderer (upstream licenses, notices and pinned source in `vendor/archify`)
- **Data Visualization**: Recharts
- **Icons**: Lucide React
- **Backend / Cache**: Local Node.js service and IndexedDB agent-result cache
- **AI Integrations**: 
  - Default: GitHub Copilot via the official Copilot SDK and local Node.js service
  - Optional providers: OpenAI, Google Gemini, Anthropic Claude, or local Ollama

## 🚀 Getting Started

Seidr has two parts that run side by side on your computer:

- **Frontend** (the web app you use in the browser), served by Vite on `http://127.0.0.1:8080`.
- **Local Copilot service** (a small Node.js bridge, i.e. a helper server), on `http://127.0.0.1:3001`. It talks to GitHub Copilot, GitHub repositories, the URL spider and the Archify diagram renderer on your behalf.

### Quick start

You only need **Node.js 22.18+**, the **GitHub CLI** (`gh`) and a GitHub account with a **Copilot plan** (Free, Pro, Pro+, Business or Enterprise).

1. **Enable pnpm** (the package manager, bundled with Node through Corepack):
   ```bash
   corepack enable
   ```
2. **Sign in to GitHub once** with the account that has Copilot:
   ```bash
   gh auth login --web
   ```
   This single sign-in powers both the AI agents (GitHub Copilot) and GitHub repository access.
3. **Get Seidr and install dependencies:**
   ```bash
   git clone https://github.com/ingka-group-digital/Seidr_TM.git
   cd Seidr_TM
   pnpm install
   ```
4. **Start everything with one command**, from the project folder (the `Seidr_TM` folder that contains `package.json`):
   ```bash
   pnpm start
   ```
   The terminal confirms `✓ GitHub Copilot: signed in as <you> via GitHub CLI`. Open **http://127.0.0.1:8080**.

That's it: GitHub Copilot is the default AI provider, so no API keys or settings are required. Press `Ctrl+C` to stop.

**AI engine status:** the card in the lower-left corner of the sidebar shows the live connection to the AI engine:

| Indicator | Meaning |
|-----------|---------|
| 🟢 `<your GitHub login>` · Copilot connected · N models | Signed in and ready |
| 🔴 Not signed in | Run `gh auth login --web`, then switch back to the Seidr window |
| 🔴 Local service offline | The local Copilot service is not running; start Seidr with `pnpm start` |
| 🟡 Checking AI engine… | Connection test in progress |

It refreshes every minute and when you return to the window (without spending Copilot requests). Click it to open the AI settings. For other providers (OpenAI, Gemini, Claude, Ollama) it shows whether a key or endpoint is configured.

### How the Copilot sign-in works

Seidr's local service uses the official Copilot SDK (software development kit), which ships its own Copilot runtime, so **installing the Copilot CLI is not required**. It uses the first sign-in it finds:

| Sign-in | When to use it |
|---------|----------------|
| `gh auth login --web` (**recommended**) | One login for Copilot and repositories |
| `copilot login` (Copilot CLI) | If you already use the Copilot CLI |
| `GH_TOKEN`, `GITHUB_TOKEN` or `COPILOT_GITHUB_TOKEN` environment variable | Automation or headless machines |

No token is copied into Seidr or the browser. If you sign in after starting Seidr, just click **Test Connection** again; no restart is needed. Model availability, organization policies and Copilot usage limits (premium requests) apply.

> **Business / Enterprise users:** your organization admin must allow Copilot CLI/SDK use and the models you want in the organization's Copilot policies, otherwise sign-in succeeds but requests are refused.

### GitHub repository access

Uses the same `gh` login. Check it with `gh auth status` and switch accounts with `gh auth switch --hostname github.com`.

- Private repositories need an account or token authorized for them (classic tokens: `repo` scope; fine-grained tokens: **Metadata: Read** and **Contents: Read**).
- Organizations using SSO (single sign-on) may require you to authorize the token for that organization.
- Seidr only reads; it never writes to repositories or changes your CLI sign-in.

### Optional settings

Copy `.env.example` to `.env` only if you need to change a default (it holds server-side settings only):

| Variable | Default | Purpose |
|----------|---------|---------|
| `SEIDR_COPILOT_PORT` | `3001` | Port of the local Copilot service (the frontend proxy follows it) |
| `COPILOT_HOME` | `~/.copilot` | Folder holding a Copilot CLI login |

**Never put GitHub credentials in a `VITE_` variable**: Vite embeds those into browser files. Optional legacy provider keys (OpenAI, Gemini, Claude, Ollama) are set in **Administration > AI Models** and stored in your browser database.

### Running the parts separately

`pnpm start` runs both parts below. For development you can run them in two terminals instead:

```bash
pnpm copilot:server   # local Copilot service on 127.0.0.1:3001
pnpm dev              # web app on 127.0.0.1:8080
```

Vite proxies (forwards) `/api/copilot`, `/api/crawl`, `/api/github` and `/api/archify` to the local service. Both listen on loopback only (your own machine); do not expose this single-user bridge as a public or multi-user API.

### Optional in-app configuration

1. Go to **Administration** (Settings icon in the sidebar) > **AI Models**.
2. **GitHub Copilot** is selected by default. Click **Test Connection**: it shows the signed-in account and loads the models you can use (it does not spend a request).
3. Pick a model or leave it blank to use Copilot's default (a vision-capable model is chosen automatically for diagram images). Click **Save Configuration**.
4. (Optional) In **Integrations**, click **Check Connection** under GitHub to confirm repository access.
5. (Optional) In **System Context**, upload organizational security policies (PDF, DOCX, CSV) to give the agents more context.

Existing provider settings are preserved on upgrade. Agent caches are separated per provider and model, so switching never reuses another model's results.

### Create your first threat model

1. Click **New Model** in the sidebar and name your system.
2. Add a description and any of: reference URL (**Scan Now** previews what the spider found), architecture diagrams (PNG/JPG), context files and GitHub repositories (several allowed).
3. Choose a methodology (e.g. STRIDE or Hybrid TM) and click **Run Analysis**.
4. Review findings, the C4 diagram (**Editable C4** or **Archify C4** with clickable threat flags) and download the report. Use **Redo Threat Model** to rerun with the same inputs.

### Threat modeling methods

Choose the method that best fits the question you want the assessment to answer:

- **STRIDE** — identifies system and design threats across six categories: Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service and Elevation of Privilege.
- **PASTA** — a risk-focused method that relates technical threats and attack paths to business objectives and impact.
- **Hybrid TM** — Seidr's integrated method, combining STRIDE security threats, LINDDUN privacy threats and PASTA business-risk analysis. It considers business context, data flows, trust boundaries and attack paths; privacy categories are included when relevant to the evidence.

The selected method is shown with the assessment and informs the findings' framework categories.

### Troubleshooting

| Symptom | Fix |
|---------|-----|
| "Not signed in" / 401 on **Test Connection** | Run `gh auth login --web` (or `copilot login`), then click **Test Connection** again |
| Connection test passes but analysis is refused | Check your Copilot plan, organization Copilot policies and usage limits |
| No models listed or chosen model fails on diagrams | Pick a vision-capable model or leave the model blank |
| Frontend shows "service unavailable" | Start Seidr with `pnpm start` (or make sure `pnpm copilot:server` is running) |
| `pnpm start` says dependencies are missing | Run `pnpm install` |
| `ERR_PNPM_NO_IMPORTER_MANIFEST_FOUND` / "no package.json" | Run the command from the project folder that contains `package.json` |
| GitHub repositories not found / 403 | Run `gh auth status`; check account, token scopes and SSO authorization |
| Port 8080 or 3001 already in use | Close the other program or Seidr instance, or change `SEIDR_COPILOT_PORT` |

### Production preview and deployment

`pnpm build` followed by `pnpm preview` serves the built frontend on `http://127.0.0.1:4173` with the same proxy; keep `pnpm copilot:server` running in another terminal.

A static-only deployment (including the existing Vercel configuration) cannot run the Copilot integration. A hosted deployment needs a separately secured backend with per-user authentication and Copilot credentials; do not deploy this local bridge publicly or embed a shared GitHub token in the frontend.
### Tests

```bash
pnpm test           # Bridges, crawler, C4, ingestion, redo, quality contracts and exports
pnpm test:copilot   # Copilot bridge and URL crawler only
pnpm test:archify   # Local Archify renderer, threat mappings and request boundaries
```

The crawler tests run against a local test server. The Copilot tests use a fake SDK client; they cover authentication failures, model selection, vision attachments, structured and text outputs, parallel mitigations, tool restrictions, and browser transport errors without spending Copilot quota.
Input-processing tests cover exact context limits, per-source character counts, shared sanitization/document summaries, bounded digest failure recovery, ordered concurrent jobs, complete-image hashing, and document extraction. GitHub tests cover read-only access, private file transport, access failures and malformed responses. Redo tests preserve original attachments and isolate editable copies; cache tests prevent remote storage of private analysis. Hybrid prompt tests confirm the bundled protocol is loaded only for Hybrid TM.
Report-export tests cover severity ordering, complete multiline CSV fields and mitigation lists, spreadsheet-formula protection, separate DREAD/CVSS scoring, component-level architecture selection, legacy gaps and translation without lost evidence or changed identifiers/scores.
Quality tests cover exact source references, late-line primary retrieval, unknown risk, conservative scenario identity/reconciliation, stale-review invalidation, proof requirements and generated JSON-schema consistency. Mocked tests do not establish AI accuracy or commercial superiority.

## 📁 Project Structure

- `src/components/`: Reusable UI components (shadcn/ui), Layout, and Tab specific components (Admin, Report).
- `src/lib/backend/`: Core logic for the application.
  - `agents.ts`: Specific AI prompts and logic for Diagram Analysis, C4 generation, Threat Modeling, Compliance, and Translation.
  - `llmClient.ts`: Routing logic for connecting to different LLM providers.
  - `copilotClient.ts`: Same-origin browser transport to the local Copilot service.
  - `githubClient.ts`: Validated GitHub connection/repository responses and credential-free browser transport.
  - `orchestrator.ts`: The state machine pipeline that runs the security gates and chains the AI agents together.
  - `documentExtractor.ts`: Browser-side PDF/DOCX/XLSX/text extraction with OCR fallback.
  - `documentContext.ts`: Shared sanitization, document summaries and bounded fallback for uploads and repository sources.
  - `modelInputs.ts`: Analysis input contracts, original attachment snapshots and editable/legacy redo recovery.
  - `repositoryInputs.ts`: Shared repository URL parsing, bounded multi-repository analysis and per-source context.
  - `analysisContext.ts`: Per-input sanitisation, context budgeting and labelled context assembly.
  - `asyncUtils.ts`: Ordered batch processing and shared concurrency limits.
  - `inputUtils.ts`: File reading, input hashing, unreadable-document detection and error messages.
  - `threatModelPrompt.ts` / `hybrid-method.md`: Framework-aware threat prompt and the bundled Hybrid protocol.
  - `securityPipeline.ts`: PII redaction and prompt injection prevention.
- `src/pages/`: Main route views (Dashboard, ModelsList, NewModel, Report, Admin, Instructions).
- `src/lib/db.ts`: Dexie local database schema configuration.
- `src/server/copilotServer.mjs`: Local Copilot SDK bridge with authentication/model checks and inference-only sessions; also serves `/api/crawl` and `/api/github`.
- `src/server/github.mjs`: Read-only GitHub access using local CLI credentials, an endpoint allowlist and bounded responses.
- `src/server/crawler.mjs`: SSRF-safe reference URL spider.
- `src/lib/c4Layout.ts` / `src/lib/c4Model.ts`: C4 auto-layout engine (ELK) and C4 element/Mermaid generation.

## 🤝 Contributing
Maintain a focus on keeping components under 100 lines where possible, utilizing the `shadcn/ui` design system, and ensuring that any new backend API calls respect the local-first caching and security pipeline rules.