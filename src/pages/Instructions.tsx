import React from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen, PlusCircle, FileText, Image as ImageIcon, Github, Play, LayoutDashboard, Grid3X3, ShieldAlert,
  GitMerge, CheckSquare, ClipboardCheck, FileCheck, Download, RotateCcw, Lightbulb, type LucideIcon,
} from 'lucide-react';

type Item = { icon: LucideIcon; title: string; body: React.ReactNode };

const QUICK_START = [
  { step: '1', title: 'Sign in once', body: <>Run <code>gh auth login --web</code> with the GitHub account that has Copilot.</> },
  { step: '2', title: 'Start Seidr', body: <>Run <code>pnpm start</code> in the project folder and open the app.</> },
  { step: '3', title: 'Check the status', body: <>The card in the lower-left corner shows your account and a green dot when Copilot is ready.</> },
];

const CREATE_STEPS: Item[] = [
  { icon: PlusCircle, title: 'Name the system', body: <>Click <strong>New Model</strong> and give the system a clear name (include your service code if you use one).</> },
  { icon: FileText, title: 'Describe it', body: <>Explain components, data flows and trust boundaries. Attach documents (PDF, Word, Excel, Markdown, Terraform and more); each input is read and listed in the report.</> },
  { icon: ImageIcon, title: 'Add diagrams', body: <>Upload architecture images or PDFs. Seidr extracts components and data flows. Diagram images need a vision-capable model.</> },
  { icon: Github, title: 'Link repositories (optional)', body: <>Add one or more GitHub repositories. Seidr reads code, metadata and documentation with your <code>gh</code> sign-in. You can also add a reference URL; up to 25 relevant public pages are summarized.</> },
  { icon: Play, title: 'Run the analysis', body: <>Choose <strong>STRIDE</strong>, <strong>PASTA</strong> or <strong>Hybrid TM</strong> (STRIDE + LINDDUN privacy + PASTA business risk) and click <strong>Run Analysis</strong>.</> },
];

const REPORT_TABS: Item[] = [
  { icon: LayoutDashboard, title: 'Findings', body: 'Summary of all findings by severity and component, with the top findings to act on first.' },
  { icon: Grid3X3, title: 'Risk map', body: 'Heat map of business risk (likelihood × impact). Each risk explains its rating rationale, linked findings and the suggested treatment plan.' },
  { icon: ShieldAlert, title: 'Threat Catalog', body: 'Every threat ranked from Critical to Low, with evidence, exploitation path, CVSS score and mitigations. Filter by severity or category.' },
  { icon: GitMerge, title: 'C4 Architecture', body: 'Editable L1/L2/L3 diagram. Red callouts show each threat’s severity, score and name; click one to open it. Use the Threat explorer to locate findings.' },
  { icon: CheckSquare, title: 'Mitigation Plan', body: 'Simple, searchable list of actions grouped by risk, with status, owner and how to verify each one.' },
  { icon: ClipboardCheck, title: 'Evidence & Risk Review', body: 'Pre-filled by Seidr’s analysis. Confirm or change ratings, evidence, owners and decisions, and attach verification proof.' },
  { icon: FileCheck, title: 'Compliance', body: 'Proposed mappings between findings and controls, for review. No mapping does not mean compliant.' },
];

const PDF_SECTIONS = ['Cover page and table of contents', 'Findings summary', 'Strategic decision-making', 'Business-risk details and heat map',
  'C4 architecture diagram', 'Detailed threat findings', 'Architecture reference', 'Compliance mapping', 'Scope and inputs'];

const PRINCIPLES = [
  'A threat is not a risk: business risk depends on likelihood and impact in your context. CVSS measures technical severity only.',
  'Ratings filled in by Seidr are proposals. Add yourself as reviewer to confirm them; accepting or closing a risk needs a confirmed rating.',
  'Unrated never means low, and a completed task is not a verified fix until proof is recorded for the assessed environment.',
  'Your edits are never overwritten when Seidr regenerates missing ratings or treatments.',
  'Approvals are local self-attestations, not an independent audit. Use Administration › Data Management for backups; reports are not backups.',
];

const Section = ({ number, title, children }: { number: string; title: string; children: React.ReactNode }) => (
  <section className="bg-card border border-border/50 rounded-3xl p-6 md:p-8 shadow-sm">
    <h3 className="text-lg font-bold mb-5 flex items-center gap-3">
      <span className="bg-primary/15 text-primary h-8 w-8 rounded-full flex items-center justify-center text-sm">{number}</span>{title}
    </h3>
    {children}
  </section>
);

const ItemCard = ({ icon: Icon, title, body }: Item) => (
  <div className="flex gap-4 rounded-2xl border border-border/50 bg-secondary/10 p-4">
    <div className="bg-primary/10 text-primary p-2.5 rounded-xl h-fit"><Icon className="h-5 w-5" /></div>
    <div><h4 className="font-semibold mb-1">{title}</h4><p className="text-sm text-muted-foreground leading-relaxed">{body}</p></div>
  </div>
);

export const Instructions = () => (
  <div className="max-w-5xl mx-auto space-y-6 pb-12">
    <header className="rounded-3xl border border-border/50 bg-gradient-to-br from-primary/10 to-transparent p-6 md:p-8">
      <h2 className="text-2xl font-bold flex items-center gap-3"><BookOpen className="h-6 w-6 text-primary" /> Getting started with Seidr</h2>
      <p className="text-muted-foreground mt-2 max-w-3xl">
        Seidr builds AI-driven threat models from your system description, diagrams, documents and repositories, then turns the
        findings into business risks with a clear treatment plan. It uses your GitHub Copilot account; no API keys are needed.
      </p>
      <ol className="grid gap-3 md:grid-cols-3 mt-6">
        {QUICK_START.map(({ step, title, body }) => <li key={step} className="rounded-2xl bg-card border border-border/50 p-4">
          <span className="text-xs font-bold text-primary">STEP {step}</span>
          <h4 className="font-semibold mt-1">{title}</h4>
          <p className="text-sm text-muted-foreground mt-1">{body}</p>
        </li>)}
      </ol>
      <Link to="/models/new" className="inline-flex items-center gap-2 mt-6 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-semibold hover:bg-primary/90">
        <PlusCircle className="h-4 w-4" /> Create a threat model
      </Link>
    </header>

    <Section number="1" title="Create a threat model">
      <div className="grid gap-3">{CREATE_STEPS.map(item => <ItemCard key={item.title} {...item} />)}</div>
    </Section>

    <Section number="2" title="Read the report">
      <div className="grid gap-3 md:grid-cols-2">{REPORT_TABS.map(item => <ItemCard key={item.title} {...item} />)}</div>
      <div className="mt-4"><ItemCard icon={RotateCcw} title="Redo Threat Model"
        body="Starts a new assessment with all original inputs, files and repositories pre-filled, so you can change the method or inputs. The original report stays unchanged." /></div>
    </Section>

    <Section number="3" title="Export and share">
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Click <strong>Export Report</strong> to download a PDF, CSV or JSON file. You can translate the report first; identifiers, scores and
            categories stay unchanged. In the print dialog choose <strong>Save as PDF</strong> and turn off browser headers and footers.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed mt-3 flex gap-2"><Download className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
            Detailed evidence, coverage and decision checks stay in the app, under Evidence &amp; Risk Review.</p>
        </div>
        <div className="rounded-2xl border border-border/50 p-4">
          <h4 className="font-semibold mb-2 text-sm">The PDF contains</h4>
          <ol className="text-sm space-y-1">{PDF_SECTIONS.map((name, index) => <li key={name} className="flex gap-3">
            <span className="text-primary font-semibold tabular-nums w-5">{String(index).padStart(2, '0')}</span>{name}</li>)}</ol>
        </div>
      </div>
    </Section>

    <section className="rounded-3xl border border-amber-500/30 bg-amber-500/5 p-6 md:p-8">
      <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Lightbulb className="h-5 w-5 text-amber-500" /> Good to know</h3>
      <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">{PRINCIPLES.map(text => <li key={text}>{text}</li>)}</ul>
    </section>
  </div>
);
