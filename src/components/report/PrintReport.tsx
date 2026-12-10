import React from 'react';
import { SeidrLogo } from '../SeidrLogo';
import { DREAD_DIMENSIONS, SEVERITIES, dreadMean, reportArchitecture, reportFindings, reportOverview,
  reportStrings, scoreLabel, severityKey, validScore, type ExportReport } from '@/lib/reportExport';
import './PrintReport.css';
import { IMPACT_LEVELS, LIKELIHOOD_LEVELS, assessmentSummary, isProposedRating, qualitySchema, rateRisk,
  type RiskRating } from '@/lib/backend/assessmentQuality';
import { assessmentReadiness, recordedDecisionLabel } from '@/lib/backend/assessmentWorkflow';
import { riskMapMatrix, riskMapRows } from '@/lib/riskMap';

const bandKey = (band: string) => band.toLowerCase().replace(/\s+/g, '-');
const riskAnchor = (id: string) => `risk-${id.replace(/[^A-Za-z0-9_-]/g, '-')}`;

const SectionHeading = ({ id, number, title }: { id: string; number: string; title: string }) => (
  <h2 className="report-section-heading" id={id}><span>{number}</span>{title}</h2>
);

const Field = ({ label, value, missing }: { label: string; value?: string; missing: string }) => (
  <div className="report-field"><h4>{label}</h4><p className="report-text">{value?.trim() ? value : missing}</p></div>
);

const Band = ({ band, score }: { band: string; score?: number | null }) => (
  <span className="report-band" data-band={bandKey(band)}>{band}{score != null && ` · ${score}/25`}</span>
);

const Severity = ({ severity, label }: { severity: string; label: string }) => (
  <span className="report-severity" data-severity={severityKey(severity)}>{label}</span>
);

export const PrintReport = ({ modelData, diagramSvg = '' }: { modelData: ExportReport; diagramSvg?: string }) => {
  if (!modelData) return null;
  const t = reportStrings(modelData);
  const findings = reportFindings(modelData);
  const architecture = reportArchitecture(modelData.srg);
  const overview = reportOverview(modelData);
  const componentNames = new Map(architecture.elements.map(c => [c.id, c.name]));
  const counts = Object.fromEntries([...SEVERITIES, 'Unrated'].map(severity => [
    severity.toLowerCase(), findings.filter(({ threat }) => severityKey(threat.severity) === severity.toLowerCase()).length,
  ]));
  const meta = modelData.assessmentMeta;
  const repositories = meta?.repositoryUrls ?? (meta?.repositoryUrl ? [meta.repositoryUrl] : []);
  const date = new Date(modelData.date);
  const dateLabel = Number.isNaN(date.getTime()) ? t.notRecorded : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const quality = modelData.quality ? qualitySchema.parse(modelData.quality) : undefined;
  const readiness = quality ? assessmentReadiness(quality) : undefined;
  const summary = quality ? assessmentSummary(quality) : undefined;
  const risks = riskMapRows({ quality, threats: modelData.threats });
  const matrix = riskMapMatrix(risks);
  const riskIds = new Set(risks.map(({ risk }) => risk.id));
  const riskById = new Map(quality?.risks.map(risk => [risk.id, risk]));
  const bandCounts = ['Critical', 'High', 'Medium', 'Low', 'Not rated'].map(band =>
    [band, risks.filter(({ current }) => current.band === band).length] as const);
  const priorities = risks.filter(({ risk, current }) => risk.disposition === 'Blocker'
    || (risk.disposition !== 'Closed with evidence' && ['Critical', 'High'].includes(current.band)));
  const proposed = risks.filter(({ risk }) => isProposedRating(risk.current)).length;
  const affected = new Set(findings.filter(f => f.threat.componentId?.trim()).map(f => f.component)).size;

  const sections = [
    { id: 'report-summary', title: t.findingsSummary },
    { id: 'report-strategy', title: t.strategicDecisions },
    { id: 'report-risks', title: t.technicalRisks },
    { id: 'report-architecture', title: t.architecture },
    { id: 'report-findings', title: t.identifiedThreats },
    ...(architecture.elements.length ? [{ id: 'report-register', title: t.architectureRegister }] : []),
    { id: 'report-compliance', title: t.complianceGaps },
    { id: 'report-scope', title: t.scope },
  ].map((section, index) => ({ ...section, number: String(index + 1).padStart(2, '0') }));
  const number = (id: string) => sections.find(section => section.id === id)!.number;

  const ratingRow = (label: string, rating: RiskRating) => {
    const rated = rateRisk(rating);
    return <tr key={label}><td>{label}</td><td><Band band={rated.band} score={rated.score} /></td>
      <td>{rating.likelihood ?? '—'} / {rating.impact ?? '—'}</td>
      <td>{isProposedRating(rating) ? 'Seidr proposal (unconfirmed)' : rating.reviewer || t.notRecorded}</td></tr>;
  };

  return (
    <article className="seidr-report" aria-label={t.reportTitle}>
      <header className="report-cover">
        <div className="report-brand"><SeidrLogo className="report-logo" /><span>SEIDR</span><small>{t.reportSubtitle}</small></div>
        <h1>{t.reportTitle}</h1>
        <p className="report-system-name">{modelData.name}</p>
        <dl className="report-metadata">
          <div><dt>{t.modelId}</dt><dd>{modelData.id}</dd></div>
          <div><dt>{t.dateGenerated}</dt><dd>{dateLabel}</dd></div>
          <div><dt>{t.framework}</dt><dd>{modelData.framework || t.notRecorded}</dd></div>
          <div><dt>{quality ? 'Current business risk' : 'Historical score (unverified)'}</dt><dd>{summary ? summary.label
            : Number.isFinite(modelData.riskScore) ? `${modelData.riskScore} / 100 (legacy, not validated business risk)` : t.notRecorded}</dd></div>
        </dl>
        <nav className="report-toc" aria-label={t.contents}>
          <h2>{t.contents}</h2>
          <ol>{sections.map(section => <li key={section.id}>
            <a href={`#${section.id}`}><span className="report-toc-number">{section.number}</span><span className="report-toc-title">{section.title}</span></a>
            {section.id === 'report-findings' && !!findings.length && <ol className="report-toc-sub">
              {findings.map(({ threat, priority, anchor }) => <li key={anchor}><a href={`#${anchor}`}>
                <span className="report-toc-number">{number('report-findings')}.{priority}</span>
                <span className="report-toc-title">{threat.title}</span>
                <Severity severity={threat.severity} label={t[severityKey(threat.severity)]} />
              </a></li>)}
            </ol>}
          </li>)}</ol>
        </nav>
      </header>

      <section className="report-section">
        <SectionHeading id="report-summary" number={number('report-summary')} title={t.findingsSummary} />
        <h3>{t.threatFindings}</h3>
        <div className="report-metrics">
          <div><strong>{findings.length}</strong><span>{t.totalFindings}</span></div>
          {SEVERITIES.map(severity => <div key={severity} data-severity={severityKey(severity)}>
            <strong>{counts[severity.toLowerCase()]}</strong><span>{t[severityKey(severity)]}</span>
          </div>)}
        </div>
        <p className="report-caption">{t.affectedComponents}: <strong>{affected}</strong>{counts.unrated > 0 && <> · {t.unrated}: <strong>{counts.unrated}</strong></>}</p>
        {quality && <>
          <h3>{t.businessRisks}</h3>
          <div className="report-metrics">
            {bandCounts.map(([band, count]) => <div key={band} data-band={bandKey(band)}><strong>{count}</strong><span>{band}</span></div>)}
          </div>
          {proposed > 0 && <p className="report-caption">{proposed} of {risks.length} ratings are Seidr proposals awaiting reviewer confirmation.</p>}
        </>}
        <h3>{t.systemOverview}</h3>
        <p className="report-text">{overview || t.noDescription}</p>
        <p className="report-callout">{t.riskNote}</p>
      </section>

      <section className="report-section">
        <SectionHeading id="report-strategy" number={number('report-strategy')} title={t.strategicDecisions} />
        {!quality ? <p className="report-callout">{t.noBusinessRisks}</p> : <>
          <dl className="report-kpis">
            <div><dt>Decision status</dt><dd>{recordedDecisionLabel(quality)}</dd></div>
            <div><dt>Recommendation</dt><dd>{readiness!.recommendation}</dd></div>
            <div><dt>Blockers</dt><dd>{summary!.blockers}</dd></div>
            <div><dt>Unrated risks</dt><dd>{summary!.unrated}</dd></div>
            <div><dt>Accepted risks</dt><dd>{summary!.accepted}</dd></div>
            <div><dt>Closed with evidence</dt><dd>{summary!.closed}</dd></div>
          </dl>
          <h3>{t.priorityRisks}</h3>
          {!priorities.length ? <p>No Critical, High or blocking business risks are recorded.</p> : <table className="report-table-priorities">
            <thead><tr><th>Risk</th><th>Business risk</th><th>Decision</th><th>Owner</th><th>Business consequence</th></tr></thead>
            <tbody>{priorities.map(({ risk, title, current }) => <tr key={risk.id}>
              <td><a href={`#${riskAnchor(risk.id)}`}><strong>{title}</strong></a></td>
              <td><Band band={current.band} score={current.score} /></td>
              <td>{risk.disposition}</td>
              <td>{risk.owner || 'Unassigned'}</td>
              <td>{risk.scenario.consequence || t.notRecorded}</td>
            </tr>)}</tbody>
          </table>}
          <h3>Owner decision</h3>
          <table className="report-table-facts"><tbody>
            <tr><th>Decision</th><td>{quality.releaseDecision.state}{quality.releaseDecision.owner && ` — ${quality.releaseDecision.owner}`}{quality.releaseDecision.at && `, ${quality.releaseDecision.at}`}</td></tr>
            <tr><th>Rationale</th><td className="report-text">{quality.releaseDecision.rationale || t.notRecorded}</td></tr>
            {(quality.releaseDecision.expiresAt || quality.releaseDecision.reviewTrigger) && <tr><th>Expiry / review trigger</th>
              <td>{quality.releaseDecision.expiresAt || t.notRecorded} / {quality.releaseDecision.reviewTrigger || t.notRecorded}</td></tr>}
            {!!quality.releaseDecision.conditions.length && <tr><th>Conditions</th><td><ol>{quality.releaseDecision.conditions.map((condition, index) =>
              <li key={index}>{condition.requirement} <small>Owner: {condition.owner || 'Unassigned'}</small></li>)}</ol></td></tr>}
          </tbody></table>
          <h3>Assessment context</h3>
          <table className="report-table-facts"><tbody>
            <tr><th>Scope</th><td className="report-text">{quality.scope || t.notRecorded}</td></tr>
            <tr><th>Environment / version</th><td>{quality.environment || t.notRecorded} / {quality.systemVersion || t.notRecorded}</td></tr>
            <tr><th>Evidence cutoff</th><td>{quality.evidenceCutoff || t.notRecorded}</td></tr>
            <tr><th>Risk rubric</th><td>{quality.rubric.version}; approved by {quality.rubric.approvedBy || 'Unconfirmed'}</td></tr>
            <tr><th>Scenarios / observations</th><td>{quality.risks.length} unique risk scenarios from {quality.observations.length} observations</td></tr>
          </tbody></table>
          <p className="report-caption">Owner and reviewer entries are local self-attestations, not authenticated signatures or an independent audit.</p>
        </>}
      </section>

      <section className="report-section">
        <SectionHeading id="report-risks" number={number('report-risks')} title={t.technicalRisks} />
        <p className="report-caption">{t.businessRiskMethod}</p>
        {!risks.length ? <p className="report-callout">{t.noBusinessRisks}</p> : <>
          <table className="report-heatmap" aria-label={t.riskHeatmap}>
            <caption>{t.riskHeatmap}</caption>
            <thead><tr><th>Likelihood ↓ / Impact →</th>{IMPACT_LEVELS.map((label, index) => <th key={label}>{index + 1} · {label.split(':')[0]}</th>)}</tr></thead>
            <tbody>{matrix.map(({ likelihood, cells }) => <tr key={likelihood}>
              <th>{likelihood} · {LIKELIHOOD_LEVELS[likelihood - 1].split(':')[0]}</th>
              {cells.map(({ impact, band, count }) => <td key={impact} data-band={bandKey(band)}>{count || ''}</td>)}
            </tr>)}</tbody>
          </table>
          {bandCounts[4][1] > 0 && <p className="report-caption">{bandCounts[4][1]} risks are not rated and are not shown on the heat map.</p>}
          {risks.map(({ risk, title, current, observations, actions, suggestions }) => <article key={risk.id} className="report-risk-card" id={riskAnchor(risk.id)}>
            <header><h3>{title}</h3><Band band={current.band} score={current.score} /></header>
            <dl className="report-risk-facts">
              <div><dt>Likelihood</dt><dd>{risk.current.likelihood ?? '—'} / 5</dd></div>
              <div><dt>Impact</dt><dd>{risk.current.impact ?? '—'} / 5</dd></div>
              <div><dt>Decision</dt><dd>{risk.disposition}</dd></div>
              <div><dt>Owner</dt><dd>{risk.owner || 'Unassigned'}</dd></div>
              <div><dt>Evidence</dt><dd>{risk.evidenceStatus}</dd></div>
              <div><dt>Linked findings</dt><dd>{observations.length + 1}</dd></div>
            </dl>
            <table className="report-table-facts"><tbody>
              {([['Threat actor', risk.scenario.actor], ['Preconditions', risk.scenario.preconditions], ['Event', risk.scenario.action],
                ['Asset', risk.scenario.asset], ['Business consequence', risk.scenario.consequence]] as const).map(([label, value]) =>
                <tr key={label}><th>{label}</th><td className="report-text">{value || t.notRecorded}</td></tr>)}
            </tbody></table>
            <Field label={isProposedRating(risk.current) ? 'Rating rationale (Seidr proposal, awaiting confirmation)' : 'Rating rationale'}
              value={risk.current.rationale} missing={t.notRecorded} />
            <div className="report-mitigation">
              <h4>Treatment plan</h4>
              {risk.treatmentNarrative && <p className="report-text">{risk.treatmentNarrative}</p>}
              {!!actions.length && <table className="report-table-actions">
                <thead><tr><th>Action</th><th>Owner</th><th>Status</th><th>Acceptance test</th></tr></thead>
                <tbody>{actions.map(action => <tr key={action.id}>
                  <td>{action.description}<small>{action.priority}{action.milestone && ` · ${action.milestone}`}</small></td>
                  <td>{action.owner || (action.proposedOwner ? `${action.proposedOwner} (suggested)` : 'Unassigned')}</td>
                  <td>{action.status}</td>
                  <td>{action.acceptanceTest || t.notRecorded}</td>
                </tr>)}</tbody>
              </table>}
              {!!suggestions.length && <><h4>Additional mitigations from linked findings</h4>
                <ul>{suggestions.map(([description]) => <li key={description}>{description}</li>)}</ul></>}
              {!risk.treatmentNarrative && !actions.length && !suggestions.length && <p>{t.noMitigation}</p>}
            </div>
          </article>)}
        </>}
      </section>

      <section className="report-architecture">
        <SectionHeading id="report-architecture" number={number('report-architecture')} title={t.architecture} />
        <p className="report-caption">{architecture.hasComponentDetail ? t.architectureNote : t.legacyArchitectureNote}</p>
        {diagramSvg ? (
          <figure>
            {/* Only strict-mode Mermaid output generated from escaped C4 labels is inserted. */}
            <div className="report-diagram" role="img" aria-label={t.architecture} dangerouslySetInnerHTML={{ __html: diagramSvg }} />
            <figcaption>{modelData.name} | {modelData.id}</figcaption>
          </figure>
        ) : <p className="report-callout">{architecture.elements.length ? t.diagramNotPrepared : t.noArchitecture}</p>}
      </section>

      <section className="report-section">
        <SectionHeading id="report-findings" number={number('report-findings')} title={t.identifiedThreats} />
        {!findings.length ? <p>{t.noThreats}</p> : <>
          <h3>{t.priorityFindings}</h3>
          <p className="report-caption">{t.priorityNote}</p>
          <table className="report-priority-table">
            <thead><tr><th>{t.priority}</th><th>{t.title}</th><th>{t.severity}</th><th>{t.cvss}</th><th>{t.component}</th></tr></thead>
            <tbody>{findings.map(({ threat, priority, anchor, component }) => (
              <tr key={anchor}>
                <td><a href={`#${anchor}`} className="report-priority">{number('report-findings')}.{priority}</a></td>
                <td><a href={`#${anchor}`}><strong>{threat.title}</strong></a><small>{threat.category || t.notRecorded}</small></td>
                <td><Severity severity={threat.severity} label={t[severityKey(threat.severity)]} /></td>
                <td className="report-score">{scoreLabel(threat.cvssScore, t.notRecorded)}</td>
                <td>{component}</td>
              </tr>
            ))}</tbody>
          </table>
        </>}
        {findings.map(({ threat, priority, anchor, component, mitigations }) => {
          const risk = riskById.get(threat.id);
          const currentRisk = risk && rateRisk(risk.current);
          return <article className="report-finding" id={anchor} key={anchor}>
            <header className="report-finding-header" data-severity={severityKey(threat.severity)}>
              <p>{t.priority} {number('report-findings')}.{priority} <span className="report-finding-id">{threat.id}</span></p>
              <h3>{threat.title}</h3>
              <Severity severity={threat.severity} label={t[severityKey(threat.severity)]} />
              <span className="report-cvss">{t.cvss}: <strong>{scoreLabel(threat.cvssScore, t.notRecorded)}</strong> / 10</span>
              {currentRisk && <span className="report-cvss">Business risk: <Band band={currentRisk.band} score={currentRisk.score} /></span>}
            </header>
            <dl className="report-finding-metadata">
              <div><dt>{t.framework}</dt><dd>{modelData.framework || t.notRecorded}</dd></div>
              <div><dt>{t.category}</dt><dd>{threat.category || t.notRecorded}</dd></div>
              <div><dt>{t.component}</dt><dd>{component}</dd></div>
              {!!threat.affectedFlowIds?.length && <div><dt>{t.affectedFlows}</dt><dd>{threat.affectedFlowIds.join(', ')}</dd></div>}
              <div><dt>{t.treatmentStatus}</dt><dd>{risk?.disposition || threat.status || t.notRecorded}</dd></div>
              {threat.cvssVector && <div><dt>CVSS vector</dt><dd>{threat.cvssVersion ? `${threat.cvssVersion} ` : ''}{threat.cvssVector}</dd></div>}
            </dl>
            <Field label={t.description} value={threat.description} missing={t.notRecorded} />
            <Field label={t.evidence} value={threat.evidence} missing={t.notRecorded} />
            {!!risk?.references.length && <div className="report-field"><h4>Located source evidence</h4>
              {risk.references.map((reference, index) => {
                const source = modelData.evidenceManifest?.find(item => item.id === reference.sourceId);
                return <blockquote key={index} className="report-quote"><p className="report-text">{reference.quote}</p>
                  <small>{source?.name || reference.sourceId}, lines {reference.startLine}–{reference.endLine}{source?.derived ? ' (AI-generated digest, not primary evidence)' : ''}</small></blockquote>;
              })}
            </div>}
            <Field label={t.exploitationPath} value={threat.reasoning} missing={t.notRecorded} />
            <div className="report-risk"><Field label={t.exploitationRisk} value={threat.exploitationRisk} missing={t.missingRisk} /></div>
            {(threat.dread || /\bDREAD\b/i.test(threat.reasoning || '')) && <div className="report-field">
              <h4>{t.dread}</h4>
              <p className="report-caption">{t.dreadNote}</p>
              {threat.dread && <dl className="report-dread">
                {DREAD_DIMENSIONS.map(key => <div key={key}><dt>{t[key]}</dt><dd>{validScore(threat.dread[key], 1) ? threat.dread[key] : t.notRecorded}</dd></div>)}
                <div><dt>{t.dreadMean}</dt><dd>{scoreLabel(dreadMean(threat), t.notRecorded)} / 10</dd></div>
              </dl>}
            </div>}
            <div className="report-mitigation">
              <h4>{t.suggestedMitigation}</h4>
              {mitigations.length ? <ol>{mitigations.map((action, index) => <li className="report-text" key={index}>{action}</li>)}</ol> : <p>{t.noMitigation}</p>}
            </div>
            {threat.justification && <Field label={t.justification} value={threat.justification} missing={t.notRecorded} />}
            {risk && <div className="report-field">
              <h4>Business risk rating</h4>
              <table className="report-table-ratings">
                <thead><tr><th>Rating</th><th>Band</th><th>Likelihood / impact</th><th>Reviewer</th></tr></thead>
                <tbody>{ratingRow('Inherent', risk.inherent)}{ratingRow('Current', risk.current)}{ratingRow('Target (after treatment)', risk.target)}</tbody>
              </table>
              <p className="report-caption">Evidence: {risk.evidenceStatus} · Confidence: {risk.confidence.level}{risk.confidence.reason && ` — ${risk.confidence.reason}`}
                {riskIds.has(risk.id) && <> · <a href={`#${riskAnchor(risk.id)}`}>Treatment plan in section {number('report-risks')}</a></>}</p>
              {risk.missingEvidence.some(request => !request.resolved) && <><h4>Open verification questions</h4>
                <ul>{risk.missingEvidence.filter(request => !request.resolved).map((request, index) =>
                  <li key={index}>{request.question}{request.verification && <small>How to verify: {request.verification}</small>}</li>)}</ul></>}
            </div>}
          </article>;
        })}
      </section>

      {architecture.elements.length > 0 && <section className="report-section">
        <SectionHeading id="report-register" number={number('report-register')} title={t.architectureRegister} />
        <h3>{t.componentRegister}</h3>
        <table>
          <thead><tr><th>{t.component}</th><th>{t.technology}</th><th>{t.description}</th></tr></thead>
          <tbody>{architecture.elements.map(c => <tr key={c.id}>
            <td><strong>{c.name}</strong><small>{c.id}</small></td>
            <td>{c.c4Type}{c.technology && <small>{c.technology}</small>}</td>
            <td className="report-text">{c.description || t.notRecorded}</td>
          </tr>)}</tbody>
        </table>
        {architecture.relations.length > 0 && <>
          <h3>{t.relationshipRegister}</h3>
          <table>
            <thead><tr><th>{t.component}</th><th>{t.relationship}</th></tr></thead>
            <tbody>{architecture.relations.map((r, index) => <tr key={`${r.id}-${index}`}>
              <td>{componentNames.get(r.sourceId) || r.sourceId} &rarr; {componentNames.get(r.targetId) || r.targetId}</td>
              <td>{r.label || t.notRecorded}{r.protocol && <small>{r.protocol}</small>}</td>
            </tr>)}</tbody>
          </table>
        </>}
        {!!modelData.srg?.trustBoundaries?.length && <Field label={t.trustBoundaries} value={modelData.srg.trustBoundaries.join('\n')} missing={t.notRecorded} />}
      </section>}

      <section className="report-section">
        <SectionHeading id="report-compliance" number={number('report-compliance')} title={t.complianceGaps} />
        {!modelData.complianceGaps?.length ? <p>{t.noGaps}</p> : (
          <table><thead><tr><th>{t.controlId}</th><th>{t.title}</th><th>{t.status}</th><th>{t.details}</th></tr></thead>
            <tbody>{modelData.complianceGaps.map((gap, index) => <tr key={`${gap.controlId}-${index}`}>
              <td>{gap.controlId}</td><td>{gap.title}</td><td>{gap.status}</td><td className="report-text">{gap.description}</td>
            </tr>)}</tbody>
          </table>
        )}
      </section>

      <section className="report-section">
        <SectionHeading id="report-scope" number={number('report-scope')} title={t.scope} />
        <p className="report-caption">{t.scopeNote}</p>
        {(repositories.length > 0 || meta?.sourceUrl || !!meta?.localDocuments?.length || !!meta?.globalDocuments?.length) &&
          <table className="report-table-facts"><tbody>
            {repositories.length > 0 && <tr><th>Repositories</th><td className="report-text">{repositories.join('\n')}</td></tr>}
            {meta?.sourceUrl && <tr><th>Reference URL</th><td>{meta.sourceUrl}</td></tr>}
            {!!meta?.localDocuments?.length && <tr><th>Assessment documents</th><td className="report-text">{meta.localDocuments.join('\n')}</td></tr>}
            {!!meta?.globalDocuments?.length && <tr><th>Organization context</th><td className="report-text">{meta.globalDocuments.join('\n')}</td></tr>}
          </tbody></table>}
        {meta?.inputs?.length ? <table>
          <thead><tr><th>{t.source}</th><th>{t.inputKind}</th><th>{t.status}</th><th>{t.retained}</th></tr></thead>
          <tbody>{meta.inputs.map((input, index) => <tr key={index}>
            <td>{input.name}{input.note && <small className="report-text">{input.note}</small>}</td>
            <td>{input.kind}{input.method && <small>{input.method}</small>}</td>
            <td>{input.status}</td><td>{input.chars} / {input.sourceChars ?? t.notRecorded}</td>
          </tr>)}</tbody>
        </table> : <p>{t.noInputs}</p>}
        {quality && <>
          <h3>{t.aboutAssessment}</h3>
          <table className="report-table-facts"><tbody>
            <tr><th>AI engine</th><td>{quality.generation.provider}; {quality.generation.model || 'default model'}</td></tr>
            <tr><th>Analysis run</th><td>{quality.run.state}{quality.run.error && ` — ${quality.run.error}`}</td></tr>
            <tr><th>Revision</th><td>{quality.revision}{quality.parentAssessmentId && ` (redo of ${quality.parentAssessmentId})`}</td></tr>
            {quality.stageIssues.length > 0 && <tr><th>Known limitations</th><td className="report-text">{quality.stageIssues.join('\n')}</td></tr>}
          </tbody></table>
          <p className="report-caption">{t.qualityLanguageNote}</p>
        </>}
      </section>
      <footer className="report-footer">{t.generatedBy} | {modelData.id} | {dateLabel}</footer>
    </article>
  );
};
