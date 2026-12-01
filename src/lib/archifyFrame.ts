import type { ArchifyModel } from './archify.ts';
import { segmentBlocked } from './c4Routes.ts';

type FrameData = Pick<ArchifyModel, 'bindings' | 'flowArrows'> & { dark: boolean };

// Serialized into an opaque-origin frame; keep this runtime independent of host scope.
function installThreatOverlay(data: FrameData, isBlocked: typeof segmentBlocked) {
  const svg = document.querySelector<SVGSVGElement>('.diagram-container > svg');
  if (!svg) {
    parent.postMessage({ type: 'seidr-archify', action: 'error', message: 'Archify returned no architecture diagram.' }, '*');
    return;
  }
  const theme = data.dark ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  new MutationObserver(() => {
    if (document.documentElement.dataset.theme !== theme) document.documentElement.dataset.theme = theme;
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const ns = 'http://www.w3.org/2000/svg';
  const fitText = () => {
    for (const node of svg.querySelectorAll<SVGGraphicsElement>('[data-node-id]')) {
      const rect = node.querySelector('rect');
      if (!rect) continue;
      const available = rect.width.baseVal.value - 36;
      for (const text of node.querySelectorAll<SVGTextElement>('text[data-node-label],text[data-detail]')) {
        const width = text.getComputedTextLength();
        if (width > available) text.style.fontSize = `${parseFloat(getComputedStyle(text).fontSize) * available / width}px`;
      }
    }
  };
  fitText();
  void document.fonts.ready.then(fitText);
  function make<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string>) {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }
  const overlay = make('g', { 'data-seidr-threat-overlay': 'true' });
  svg.append(overlay);
  const marker = make('marker', { id: 'seidr-threat-arrow', viewBox: '0 0 10 10', refX: '9', refY: '5',
    markerWidth: '8', markerHeight: '8', orient: 'auto-start-reverse' });
  marker.append(make('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: 'context-stroke' }));
  const defs = make('defs', {});
  defs.append(marker);
  overlay.append(defs);
  const findNode = (id: string) => svg.querySelector<SVGGraphicsElement>(`[data-node-id="${id}"]`);
  const findEdge = (id: string) => svg.querySelector<SVGGraphicsElement>(`[data-edge-id="${id}"]`);
  function point(element: SVGGraphicsElement, x: number, y: number) {
    const matrix = element.getCTM(), root = svg!.getCTM();
    return matrix && root ? new DOMPoint(x, y).matrixTransform(root.inverse().multiply(matrix)) : new DOMPoint(x, y);
  }
  function box(element: SVGGraphicsElement) {
    const bounds = element.getBBox(), start = point(element, bounds.x, bounds.y), end = point(element, bounds.x + bounds.width, bounds.y + bounds.height);
    return { x: start.x, y: start.y, width: end.x - start.x, height: end.y - start.y };
  }
  function edgeMidpoint(element: SVGGraphicsElement) {
    const path = element instanceof SVGPathElement ? element : element.querySelector('path');
    if (!path) return null;
    const position = path.getPointAtLength(path.getTotalLength() / 2);
    return point(path, position.x, position.y);
  }
  function activate(element: SVGElement, action: string, id: string, label: string) {
    element.setAttribute('role', 'button');
    element.setAttribute('tabindex', '0');
    element.setAttribute('aria-label', label);
    element.style.cursor = 'pointer';
    const open = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      parent.postMessage({ type: 'seidr-archify', action, id }, '*');
    };
    element.addEventListener('click', open, true);
    element.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') open(event);
    }, true);
  }
  for (const binding of data.bindings) {
    const node = findNode(binding.id), edge = findEdge(binding.id), element = node || edge;
    if (!element) continue;
    if (binding.kind === 'finding') {
      activate(element, 'finding', binding.targetId, `Open finding ${binding.targetId}`);
      if (edge) {
        const path = edge instanceof SVGPathElement ? edge : edge.querySelector('path');
        path?.style.setProperty('stroke', binding.color, 'important');
        path?.style.setProperty('stroke-dasharray', '7 5', 'important');
        path?.style.setProperty('stroke-width', '3', 'important');
        path?.style.setProperty('fill', 'none', 'important');
        path?.style.setProperty('marker-end', 'url(#seidr-threat-arrow)', 'important');
        const hit = path?.cloneNode() as SVGPathElement | undefined;
        if (hit && path) {
          hit.removeAttribute('id');
          hit.removeAttribute('class');
          for (const attribute of [...hit.attributes]) if (attribute.name.startsWith('data-')) hit.removeAttribute(attribute.name);
          hit.style.setProperty('stroke', 'transparent', 'important');
          hit.style.setProperty('stroke-width', '18', 'important');
          hit.style.setProperty('fill', 'none', 'important');
          hit.style.setProperty('marker-end', 'none', 'important');
          activate(hit, 'finding', binding.targetId, `Open finding ${binding.targetId}`);
          path.parentNode?.appendChild(hit);
        }
      }
      if (node) {
        const bounds = box(node);
        overlay.append(make('rect', { x: String(bounds.x - 3), y: String(bounds.y - 3),
          width: String(bounds.width + 6), height: String(bounds.height + 6),
          rx: '12', fill: 'none', stroke: binding.color, 'stroke-width': '3', 'pointer-events': 'none' }));
      }
      continue;
    }
    if (!binding.threatIds.length) continue;
    const bounds = node ? box(node) : null, midpoint = edge ? edgeMidpoint(edge) : null;
    if (!bounds && !midpoint) continue;
    const x = bounds ? bounds.x + bounds.width - 68 : midpoint!.x + 8;
    const y = bounds ? bounds.y - 14 : midpoint!.y - 14;
    const flag = make('g', { transform: `translate(${x} ${y})` });
    flag.append(make('rect', { width: '68', height: '28', rx: '7', fill: binding.color, stroke: '#ffffff', 'stroke-width': '1.5' }));
    const text = make('text', { x: '34', y: '18', 'text-anchor': 'middle', fill: '#ffffff',
      'font-size': '12', 'font-weight': '700', 'font-family': 'system-ui, sans-serif' });
    text.textContent = `! ${binding.threatIds.length}`;
    flag.append(text);
    activate(flag, binding.kind, binding.targetId, `Inspect ${binding.threatIds.length} threats on ${binding.kind} ${binding.targetId}`);
    overlay.append(flag);
  }
  for (const arrow of data.flowArrows) {
    const node = findNode(arrow.from), edge = findEdge(arrow.to);
    if (!node || !edge) continue;
    const end = edgeMidpoint(edge);
    if (!end) continue;
    const bounds = box(node);
    const start = { x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 };
    const departure = { x: start.x + 32, y: start.y };
    const obstacles = [...svg.querySelectorAll<SVGGraphicsElement>('[data-node-id]')].map(box);
    const lanes = [end.y, ...obstacles.flatMap(item => [item.y - 24, item.y + item.height + 24])]
      .sort((a, b) => Math.abs(a - end.y) - Math.abs(b - end.y));
    const route = lanes.map(y => [start, departure, { x: departure.x, y }, { x: end.x, y }, end])
      .find(points => points.slice(1).every((target, index) => !isBlocked(points[index], target, obstacles)));
    if (!route) {
      const notice = make('text', { x: String(bounds.x), y: String(bounds.y + bounds.height + 20), fill: arrow.color, 'font-size': '11' });
      notice.textContent = 'Flow route unavailable - open finding';
      activate(notice, 'finding', arrow.threatId, `Open finding ${arrow.threatId}; flow annotation could not be routed`);
      overlay.append(notice);
      continue;
    }
    const d = route.map((position, index) => `${index ? 'L' : 'M'} ${position.x} ${position.y}`).join(' ');
    const path = make('path', { d, fill: 'none', stroke: arrow.color, 'stroke-width': '3',
      'stroke-dasharray': '7 5', 'marker-end': 'url(#seidr-threat-arrow)' });
    activate(path, 'finding', arrow.threatId, `Open finding ${arrow.threatId} affecting this data flow`);
    const hit = make('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': '18' });
    activate(hit, 'finding', arrow.threatId, `Open finding ${arrow.threatId} affecting this data flow`);
    overlay.append(path, hit);
  }
  document.addEventListener('click', event => {
    const anchor = (event.target as Element).closest?.('a');
    if (anchor && !anchor.getAttribute('href')?.startsWith('blob:')) event.preventDefault();
  }, true);
  parent.postMessage({ type: 'seidr-archify', action: 'ready' }, '*');
}

export function createArchifyFrame(html: string, model: ArchifyModel, dark: boolean): string {
  const data = JSON.stringify({ bindings: model.bindings, flowArrows: model.flowArrows, dark }).replace(/</g, '\\u003c');
  const policy = `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'`;
  const head = `<meta http-equiv="Content-Security-Policy" content="${policy}">
<style>body{padding:10px!important}.container{max-width:none!important;display:block!important}.header,.cards,.toolbar,.reader-rail{display:none!important}.diagram-container{margin:0!important;min-height:510px} .diagram-container > svg text[data-node-label]{font-size:15px}.diagram-container > svg text[data-detail=context]{font-size:11px}.diagram-container > svg text[data-detail=fine]{font-size:10px} [data-seidr-threat-overlay] [role=button]:focus{outline:3px solid #38bdf8;outline-offset:3px}</style>`;
  return html.replace('<head>', `<head>${head}`)
    .replace('</body>', `<script>(${installThreatOverlay.toString()})(${data},${segmentBlocked.toString()});</script></body>`);
}
