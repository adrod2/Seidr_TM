import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, RotateCw } from 'lucide-react';
import { buildArchifyModel } from '@/lib/archify';
import { createArchifyFrame } from '@/lib/archifyFrame';
import { computeLayout } from '@/lib/c4Layout';
import type { C4Level } from '@/lib/c4Model';
import type { MappedThreat } from '@/lib/threatMap';
import type { SystemRepresentationGraph } from '@/lib/backend/types';

interface Props {
  srg: SystemRepresentationGraph;
  level: C4Level;
  mappings: MappedThreat[];
  showThreats: boolean;
  onThreatSelect: (id: string) => void;
  onInspect: (target: { kind: 'component' | 'flow'; id: string }) => void;
}

export function ArchifyC4View({ srg, level, mappings, showThreats, onThreatSelect, onInspect }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const handlers = useRef({ mappings, onThreatSelect, onInspect, srg });
  handlers.current = { mappings, onThreatSelect, onInspect, srg };
  const [documentHtml, setDocumentHtml] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const model = JSON.stringify(buildArchifyModel(srg, level, mappings, showThreats));

  useEffect(() => {
    const observer = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    let active = true;
    setLoading(true);
    setDocumentHtml('');
    setError('');
    const render = async () => {
      const current: ReturnType<typeof buildArchifyModel> = JSON.parse(model);
      if (!current.diagram.components.length) { setLoading(false); return; }
      try {
        const boundary = new Set(current.diagram.boundaries.flatMap(item => item.wraps));
        const architecture = current.diagram.components.filter(node => node.type !== 'security');
        const layoutNodes = boundary.size ? architecture.filter(node => boundary.has(node.id)) : architecture;
        const layoutIds = new Set(layoutNodes.map(node => node.id));
        const positions = await computeLayout('layered-right',
          layoutNodes.map(node => ({ id: node.id, width: node.size[0] + 140, height: node.size[1] + 80 })),
          current.diagram.connections.filter(edge => layoutIds.has(edge.from) && layoutIds.has(edge.to))
            .map(edge => ({ source: edge.from, target: edge.to })));
        if (!active) return;
        const minX = Math.min(...Object.values(positions).map(position => position.x));
        const minY = Math.min(...Object.values(positions).map(position => position.y));
        const annotations = current.diagram.components.filter(node => node.type === 'security');
        const outside = boundary.size ? architecture.filter(node => !boundary.has(node.id)) : [];
        const left = annotations.length ? 520 : 80;
        const top = outside.length ? 300 : 80;
        for (const node of layoutNodes) {
          node.pos = [positions[node.id].x - minX + left, positions[node.id].y - minY + top];
        }
        outside.forEach((node, index) => { node.pos = [left + index * 440, 80]; });
        annotations.forEach((node, index) => { node.pos = [80, top + index * 210]; });
        const response = await fetch('/api/archify/render', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Seidr-Client': '1' },
          body: JSON.stringify(current.diagram), signal: AbortSignal.any([abort.signal, AbortSignal.timeout(40_000)]),
        });
        if (!response.headers.get('content-type')?.includes('application/json')) {
          throw new Error('Local Archify renderer is unavailable. Restart the local service with pnpm copilot:server.');
        }
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || `Archify returned HTTP ${response.status}.`);
        if (typeof result.html !== 'string' || !result.html.includes('data-node-id=')) throw new Error('Archify returned an invalid architecture diagram.');
        if (active) setDocumentHtml(createArchifyFrame(result.html, current, dark));
      } catch (failure) {
        if (active) {
          setLoading(false);
          setError(failure instanceof Error ? failure.message : 'Local Archify rendering failed.');
        }
      }
    };
    void render();
    return () => { active = false; abort.abort(); };
  }, [model, retry, dark]);

  useEffect(() => {
    if (!documentHtml) return;
    const timer = window.setTimeout(() => {
      setLoading(false);
      setError('The Archify viewer did not finish loading. Retry or use the editable C4 view.');
    }, 15_000);
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.type !== 'seidr-archify') return;
      const { mappings, onThreatSelect, onInspect, srg } = handlers.current;
      const { action, id } = event.data;
      if (action === 'ready') { clearTimeout(timer); setLoading(false); }
      else if (action === 'error') { clearTimeout(timer); setLoading(false); setError('Archify could not display this architecture. Retry or use the editable C4 view.'); }
      else if (action === 'finding' && mappings.some(mapping => mapping.threat.id === id)) onThreatSelect(id);
      else if (action === 'component' && srg.components.some(component => component.id === id)) onInspect({ kind: 'component', id });
      else if (action === 'flow' && srg.edges.some(edge => edge.id === id)) onInspect({ kind: 'flow', id });
    };
    window.addEventListener('message', receive);
    return () => { clearTimeout(timer); window.removeEventListener('message', receive); };
  }, [documentHtml]);

  return <div className="relative flex-1 min-w-0 min-h-[560px]" aria-label="Archify C4 threat diagram" aria-busy={loading}>
    {documentHtml && !error && <iframe ref={frame} title={`Archify C4 ${level} threat diagram`}
      sandbox="allow-scripts allow-downloads" referrerPolicy="no-referrer" srcDoc={documentHtml}
      className="absolute inset-0 w-full h-full border-0" />}
    {loading && <div role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-card/90 text-sm">
      <Loader2 className="h-4 w-4 animate-spin" /> Rendering locally with Archify...
    </div>}
    {error && <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
      <AlertTriangle className="h-6 w-6 text-amber-500" /><p className="text-sm max-w-lg">{error}</p>
      <button type="button" onClick={() => setRetry(value => value + 1)} className="flex items-center gap-2 text-sm text-primary">
        <RotateCw className="h-4 w-4" /> Retry Archify
      </button>
    </div>}
    {!loading && !error && !documentHtml && <p className="p-8 text-sm text-muted-foreground text-center">No architecture elements recorded at this level.</p>}
  </div>;
}
