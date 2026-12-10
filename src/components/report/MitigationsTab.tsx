import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Threat } from '@/lib/backend/types';
import { mitigationActions } from '@/lib/reportExport';
import type { ThreatModel } from '@/lib/db';
import { riskMapRows } from '@/lib/riskMap';

export function MitigationPlan({ model, onReview }: { model: ThreatModel; onReview: (riskId: string) => void }) {
  const [query, setQuery] = useState('');
  const rows = useMemo(() => riskMapRows(model).map(row => ({ ...row, searchText: [row.title, ...row.actions.flatMap(action =>
    [action.description, action.owner, action.proposedOwner, action.status]), ...row.suggestions.map(([description]) => description)]
    .join('\n').toLowerCase() })), [model]);
  const search = query.trim().toLowerCase();
  const visible = search ? rows.filter(row => row.searchText.includes(search)) : rows;
  const actions = rows.flatMap(row => row.actions);
  return <div className="flex-1 overflow-y-auto p-6 space-y-5">
    <header>
      <h3 className="text-xl font-bold">Mitigation plan</h3>
      <p className="text-sm text-muted-foreground mt-1">See what needs doing, who owns it, and how to verify it. Use Review and edit to update the recorded plan or submit evidence.</p>
    </header>
    <p className="text-sm font-medium">{actions.filter(action => action.status !== 'Verified').length} not yet verified · {actions.filter(action => action.status === 'Verified').length} recorded as verified</p>
    <label className="block text-sm">Find a risk, action, owner or status
      <input className="block w-full mt-1 p-2 rounded-lg border bg-background" value={query} onChange={event => setQuery(event.target.value)} />
    </label>
    {!visible.length && <p className="text-sm text-muted-foreground">{rows.length ? 'No risks or actions match your search.' : 'No risks are recorded in this assessment yet.'}</p>}
    {visible.map(({ risk, title, current, actions, suggestions }) => <section key={risk.id} className="rounded-xl border p-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <h4 className="font-semibold">{title} <span className="text-sm font-normal text-muted-foreground">· {current.band}</span></h4>
        <button type="button" className="text-sm text-primary underline" onClick={() => onReview(risk.id)}>Review and edit<span className="sr-only"> {title}</span></button>
      </div>
      {risk.treatmentNarrative && <p className="text-sm whitespace-pre-wrap">{risk.treatmentNarrative}</p>}
      {!actions.length && <p className="text-sm text-muted-foreground">No tracked actions yet.</p>}
      {actions.map(action => <details className="rounded-lg border p-3 text-sm" key={action.id}>
        <summary className="cursor-pointer">
          <strong>{action.description}</strong>
          <span className="block mt-1 text-muted-foreground">{action.status} · {action.priority} · {action.owner || (action.proposedOwner ? `Suggested: ${action.proposedOwner}` : 'Owner unassigned')}</span>
        </summary>
        <p className="mt-2"><strong>Acceptance test:</strong> {action.acceptanceTest || 'Not recorded'}</p>
        <p><strong>Expected evidence:</strong> {action.expectedArtifact || 'Not recorded'}</p>
        <p><strong>Recorded verification:</strong> {action.verification.result}</p>
      </details>)}
      {!!suggestions.length && <details className="text-sm">
        <summary className="cursor-pointer">Linked finding suggestions ({suggestions.length})</summary>
        <ul className="list-disc pl-5">{suggestions.map(([description]) => <li key={description}>{description}</li>)}</ul>
      </details>}
    </section>)}
  </div>;
}

export const MitigationsTab = ({ threats = [], modelId }: { threats?: Threat[]; modelId?: string }) => {
  const [query, setQuery] = useState('');
  const filtered = threats.filter(threat => `${threat.id} ${threat.title} ${threat.category}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="flex-1 overflow-y-auto p-6 space-y-5">
    <header className="space-y-2"><h3 className="text-xl font-bold">Historical mitigation notes</h3>
      <p className="text-sm text-muted-foreground">This legacy assessment has no recorded proof-of-closure workflow. Historical Done/Exception statuses are declarations, not verified mitigation or authenticated risk approval. The original notes are retained read-only.</p>
      {modelId && <Link className="text-sm text-primary underline" to={`/models/new?redo=${encodeURIComponent(modelId)}`}>Redo with evidence, accountable owners and verification tests</Link>}
    </header>
    <label className="block text-sm">Filter historical findings<input className="block w-full mt-1 p-2 rounded-lg border bg-background" value={query} onChange={event => setQuery(event.target.value)} /></label>
    {!filtered.length && <p className="text-sm text-muted-foreground">No historical mitigation notes match.</p>}
    {filtered.map((threat, index) => <details className="rounded-xl border border-border p-4" key={`${threat.id}:${index}`}>
      <summary className="font-semibold cursor-pointer">{threat.title} - {threat.status || 'No historical task status'}</summary>
      <p className="text-xs font-mono my-2">{threat.id} | {threat.category}</p>
      <p className="text-sm whitespace-pre-wrap mb-3">{threat.description}</p>
      <h4 className="text-sm font-semibold">Recorded recommendations (not proof of implementation)</h4>
      {mitigationActions(threat).length ? <ul className="list-disc pl-5 text-sm">{mitigationActions(threat).map((action, index) =>
        <li key={index} className="whitespace-pre-wrap my-2">{action}</li>)}</ul> : <p className="text-sm text-muted-foreground">No mitigation was recorded.</p>}
      {threat.justification && <p className="text-sm mt-3 whitespace-pre-wrap">Historical justification (unverified): {threat.justification}</p>}
    </details>)}
    <p className="text-xs text-muted-foreground">Jira synchronization is not implemented. No tickets are created or updated.</p>
  </div>;
};
