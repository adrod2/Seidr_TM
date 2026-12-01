import { displayProtocol, isInsideSystem, systemName, toC4Element, visibleComponents, visibleRelations, type C4Level } from './c4Model.ts';
import { visibleThreatTargets, threatColor, type MappedThreat } from './threatMap.ts';
import type { SRGComponent, SystemRepresentationGraph } from './backend/types.ts';

type ComponentKind = 'frontend' | 'backend' | 'database' | 'external' | 'security';
export interface ArchifyComponent {
  id: string;
  type: ComponentKind;
  label: string;
  sublabel: string;
  tag?: string;
  pos: [number, number];
  size: [number, number];
}
export interface ArchifyBinding {
  id: string;
  kind: 'component' | 'flow' | 'finding';
  targetId: string;
  threatIds: string[];
  color: string;
}
export interface ArchifyModel {
  diagram: {
    schema_version: 1;
    diagram_type: 'architecture';
    meta: { title: string; subtitle: string; output: 'diagram.html'; quality_profile: 'showcase' };
    components: ArchifyComponent[];
    connections: { id: string; from: string; to: string; label?: string; variant?: 'security' }[];
    boundaries: { kind: 'region'; label: string; wraps: string[] }[];
  };
  bindings: ArchifyBinding[];
  flowArrows: { from: string; to: string; threatId: string; color: string }[];
}

const caption = (text: string, max = 48) => {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  return cleaned.length > max ? `${cleaned.slice(0, max - 3)}...` : cleaned;
};

export function buildArchifyModel(srg: SystemRepresentationGraph, level: C4Level, mappings: MappedThreat[], showThreats: boolean): ArchifyModel {
  const components: SRGComponent[] = visibleComponents(srg, level);
  const ids = new Set(components.map(component => component.id));
  const nodeIds = new Map(components.map((component, index) => [component.id, `c${index}`]));
  const relations = visibleRelations(srg, ids);
  const flowIds = new Map(relations.map((edge, index) => [edge.id, `f${index}`]));
  const active = showThreats ? mappings : [];
  const bindings: ArchifyBinding[] = [];
  const flowArrows: ArchifyModel['flowArrows'] = [];
  const nodes: ArchifyComponent[] = components.map((component, index) => {
    const element = toC4Element(component);
    const linked = active.filter(mapping => mapping.componentIds.includes(component.id)).map(mapping => mapping.threat);
    const id = nodeIds.get(component.id)!;
    bindings.push({ id, kind: 'component', targetId: component.id, threatIds: linked.map(threat => threat.id), color: threatColor(linked) });
    return {
      id, type: element.external || element.c4Type === 'Person' ? 'external' : element.c4Type === 'Database' ? 'database'
        : /front|browser|web app|mobile|client|ui\b/i.test(`${element.name} ${element.technology || ''}`) ? 'frontend' : 'backend',
      label: caption(element.name), sublabel: caption(`[${element.c4Type}] ${element.technology || ''}`, 64),
      pos: [80 + (index % 3) * 460, 80 + Math.floor(index / 3) * 240], size: [320, 112],
    };
  });
  const connections: ArchifyModel['diagram']['connections'] = relations.map(edge => {
    const linked = active.filter(mapping => mapping.flowIds.includes(edge.id)).map(mapping => mapping.threat);
    const id = flowIds.get(edge.id)!;
    bindings.push({ id, kind: 'flow', targetId: edge.id, threatIds: linked.map(threat => threat.id), color: threatColor(linked) });
    return { id, from: nodeIds.get(edge.sourceId)!, to: nodeIds.get(edge.targetId)!,
      label: caption([edge.label, displayProtocol(edge.protocol)].filter(Boolean).join(' / '), 56) };
  });
  for (const [index, mapping] of active.entries()) {
    const targets = visibleThreatTargets(mapping, srg, ids);
    const targetFlows = targets.flowIds.filter(target => flowIds.has(target));
    if (!targets.componentIds.length && !targetFlows.length) continue;
    const id = `t${index}`;
    bindings.push({ id, kind: 'finding', targetId: mapping.threat.id, threatIds: [mapping.threat.id], color: threatColor([mapping.threat]) });
    nodes.push({
      id, type: 'security', label: caption(mapping.threat.title),
      sublabel: caption(`${mapping.threat.severity || 'Unrated'} | ${mapping.threat.id}`, 64), tag: 'Modeled threat, not a proven exploit',
      pos: [80 + (index % 3) * 460, 400 + Math.ceil(components.length / 3) * 240 + Math.floor(index / 3) * 240], size: [320, 112],
    });
    for (const [targetIndex, target] of targets.componentIds.entries()) {
      const arrowId = `a${index}_${targetIndex}`;
      connections.push({ id: arrowId, from: id, to: nodeIds.get(target)!, variant: 'security' });
      bindings.push({ id: arrowId, kind: 'finding', targetId: mapping.threat.id, threatIds: [mapping.threat.id], color: threatColor([mapping.threat]) });
    }
    for (const target of targetFlows) {
      flowArrows.push({ from: id, to: flowIds.get(target)!, threatId: mapping.threat.id, color: threatColor([mapping.threat]) });
    }
  }
  const inside = components.filter(component => isInsideSystem(toC4Element(component))).map(component => nodeIds.get(component.id)!);
  return {
    diagram: {
      schema_version: 1, diagram_type: 'architecture',
      meta: { title: caption(systemName(srg)), subtitle: `C4 ${level} | Threat annotations are modeled risks, not proven exploits`, output: 'diagram.html', quality_profile: 'showcase' },
      components: nodes, connections,
      boundaries: inside.length && level !== 'L1' ? [{ kind: 'region', label: caption(`${systemName(srg)} [Software System]`), wraps: inside }] : [],
    },
    bindings, flowArrows,
  };
}
