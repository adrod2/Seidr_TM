import type { ThreatModel } from './db';
import { rateRisk } from './backend/assessmentQuality.ts';
import { mitigationActions } from './reportExport.ts';

export function riskMapRows({ quality, threats }: Pick<ThreatModel, 'quality' | 'threats'>) {
  const findings = new Map(threats.map(threat => [threat.id, threat]));
  const observationsByRisk = new Map<string, NonNullable<typeof quality>['observations']>();
  for (const observation of quality?.observations ?? []) {
    const linked = observationsByRisk.get(observation.riskId) ?? [];
    linked.push(observation);
    observationsByRisk.set(observation.riskId, linked);
  }
  return (quality?.risks ?? []).map(risk => {
    const finding = findings.get(risk.id);
    const observations = observationsByRisk.get(risk.id) ?? [];
    const suggestions = new Map<string, Set<string>>();
    for (const source of [...(finding ? [finding] : []), ...observations.map(item => item.finding)]) {
      for (const action of mitigationActions(source)) {
        const titles = suggestions.get(action) ?? new Set<string>();
        titles.add(source.title);
        suggestions.set(action, titles);
      }
    }
    const actions = risk.actions.filter(action => action.description.trim());
    return {
      risk, finding, observations, actions,
      title: finding?.title || risk.scenario.asset || observations[0]?.finding.title || risk.id,
      current: rateRisk(risk.current),
      suggestions: [...suggestions].filter(([description]) => !actions.some(action => action.description.trim() === description)),
    };
  }).sort((a, b) => (b.current.score ?? -1) - (a.current.score ?? -1));
}

export function riskMapMatrix(rows: ReturnType<typeof riskMapRows>) {
  const levels = [1, 2, 3, 4, 5];
  return [...levels].reverse().map(likelihood => ({
    likelihood,
    cells: levels.map(impact => ({
      impact,
      band: rateRisk({ likelihood, impact, rationale: '', reviewer: '' }).band,
      count: rows.filter(({ risk, current }) =>
        current.score !== null && risk.current.likelihood === likelihood && risk.current.impact === impact).length,
    })),
  }));
}
