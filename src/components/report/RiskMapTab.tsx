import { useMemo, useState } from 'react';
import type { ThreatModel } from '@/lib/db';
import { IMPACT_LEVELS, LIKELIHOOD_LEVELS, isProposedRating, rateRisk } from '@/lib/backend/assessmentQuality';
import { riskMapMatrix, riskMapRows } from '@/lib/riskMap';

const bandColor: Record<string, string> = {
  Low: 'bg-emerald-500/15', Medium: 'bg-amber-500/20', High: 'bg-orange-500/25', Critical: 'bg-red-500/30',
};

export function RiskMapTab({ model, onReview, onThreatSelect }: {
  model: ThreatModel; onReview: (riskId: string) => void; onThreatSelect: (threatId: string) => void;
}) {
  const [filter, setFilter] = useState('');
  const rows = useMemo(() => riskMapRows(model), [model]);
  const matrix = useMemo(() => riskMapMatrix(rows), [rows]);
  const unrated = rows.filter(row => row.current.score === null).length;
  const visible = rows.filter(({ risk, current }) => !filter || (filter === 'unrated'
    ? current.score === null : filter === `${risk.current.likelihood}:${risk.current.impact}`));

  return <div className="flex-1 overflow-y-auto p-6 space-y-6">
    <header>
      <h3 className="text-xl font-bold">Risk map</h3>
      <p className="mt-1 text-sm text-muted-foreground">A threat describes what could go wrong. Business risk depends on how likely the scenario is and what its consequences would be in this assessment. CVSS measures technical severity and is not used to place risks on this map.</p>
    </header>
    {!rows.length ? <p className="rounded-xl border p-4 text-sm">{model.quality
      ? 'No business-risk scenarios have been recorded for this assessment. This does not establish that the system is safe.'
      : 'This legacy report has no business-risk register. Redo the threat model to build one; historical threat scores are not business-risk ratings.'}</p> : <>
      <div className="max-w-3xl overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-center text-sm">
          <caption className="text-left font-semibold mb-2">Current risk: likelihood × business impact</caption>
          <thead><tr><th scope="col" className="text-left">Likelihood / Impact</th>
            {IMPACT_LEVELS.map((label, index) => <th scope="col" key={label} title={label}>{index + 1} {label.split(':')[0]}</th>)}
          </tr></thead>
          <tbody>{matrix.map(({ likelihood, cells }) => <tr key={likelihood}>
            <th scope="row" className="text-left" title={LIKELIHOOD_LEVELS[likelihood - 1]}>{likelihood} {LIKELIHOOD_LEVELS[likelihood - 1].split(':')[0]}</th>
            {cells.map(({ impact, band, count }) => {
              const cell = `${likelihood}:${impact}`;
              return <td key={impact} className={`rounded-lg ${bandColor[band]}`}>
                <button type="button" className="w-full p-2 disabled:opacity-70 aria-pressed:ring-2 aria-pressed:ring-primary rounded-lg"
                  aria-label={`Likelihood ${likelihood}, impact ${impact}, ${band}: ${count} risks`} aria-pressed={filter === cell}
                  disabled={!count} onClick={() => setFilter(filter === cell ? '' : cell)}>
                  <strong className="block">{count}</strong><span className="text-xs">{band}</span>
                </button>
              </td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <button type="button" disabled={!unrated} aria-pressed={filter === 'unrated'} onClick={() => setFilter(filter === 'unrated' ? '' : 'unrated')}
          className="rounded-lg border px-3 py-1 disabled:opacity-70 aria-pressed:border-primary">Not rated: {unrated}</button>
        {filter && <button type="button" onClick={() => setFilter('')} className="text-primary underline">Show all risks</button>}
        <span className="self-center text-muted-foreground">Unrated risks are listed below, not counted as low.</span>
      </div>
      <section className="space-y-3">
        <h4 className="font-bold">Risk rationale and suggested treatments ({visible.length})</h4>
        {visible.map(({ risk, title, finding, current, observations, actions, suggestions }) => <article key={risk.id} className="rounded-xl border p-4 space-y-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <h5 className="font-semibold">{title}</h5>
            <span className={`rounded px-2 py-1 ${bandColor[current.band] || 'bg-muted'}`}>{current.band}{current.score !== null && ` · ${current.score}/25`}</span>
          </div>
          <p>Likelihood: {risk.current.likelihood ?? 'Unknown'} / 5 · Impact: {risk.current.impact ?? 'Unknown'} / 5 · Evidence: {risk.evidenceStatus}</p>
          <p>Decision: {risk.disposition} · Owner: {risk.owner || 'Unassigned'}</p>
          {isProposedRating(risk.current) && <p className="text-xs text-muted-foreground">Rating proposed by Seidr analysis; confirm or adjust it in Evidence &amp; Risk Review.</p>}
          <p className="whitespace-pre-wrap"><strong>Rating rationale:</strong> {risk.current.rationale || 'No rating rationale recorded. Review likelihood and impact before relying on this rating.'}</p>
          <dl className="grid gap-1">
            {([
              ['Actor', risk.scenario.actor], ['Preconditions', risk.scenario.preconditions], ['Event', risk.scenario.action],
              ['Asset', risk.scenario.asset], ['Business consequence', risk.scenario.consequence],
            ] as const).map(([label, value]) => <div key={label}><dt className="inline font-medium">{label}: </dt><dd className="inline">{value || 'Not recorded'}</dd></div>)}
          </dl>
          {observations.length > 0 && <details>
            <summary className="cursor-pointer font-medium">{observations.length} linked observations</summary>
            <ul className="list-disc pl-5">{observations.map(item => <li key={item.id}>{item.finding.title} ({item.origin}; {item.category})</li>)}</ul>
            {model.quality?.reconciliation.filter(item => item.riskId === risk.id).map((item, index) =>
              <p key={index}>{item.decision}: {item.reason}</p>)}
          </details>}
          <div>
            <h6 className="font-semibold">Treatment plan</h6>
            {risk.treatmentNarrative && <p className="whitespace-pre-wrap">{risk.treatmentNarrative}</p>}
            {!!actions.length && <ul className="list-disc pl-5">{actions.map(action => <li key={action.id}>{action.description} ({action.status})</li>)}</ul>}
            {!!suggestions.length && <><p className="mt-2 text-muted-foreground">Linked finding suggestions (not tracked actions):</p>
              <ul className="list-disc pl-5">{suggestions.map(([description, sources]) => <li key={description}>{description} <span className="text-muted-foreground">— {Array.from(sources).join('; ')}</span></li>)}</ul></>}
            {!actions.length && !suggestions.length && !risk.treatmentNarrative && <p>No treatment recorded. Define one in Evidence &amp; Risk Review.</p>}
            {risk.target.likelihood !== null && risk.target.impact !== null && <p className="mt-2 text-muted-foreground">Conditional target (not current): {rateRisk(risk.target).band} · {rateRisk(risk.target).score}/25</p>}
          </div>
          <div className="flex flex-wrap gap-4 text-primary">
            <button type="button" onClick={() => onReview(risk.id)} className="underline">Review risk</button>
            {finding && <button type="button" onClick={() => onThreatSelect(finding.id)} className="underline">Open finding</button>}
          </div>
        </article>)}
      </section>
    </>}
  </div>;
}
