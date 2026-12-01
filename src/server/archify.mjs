import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const execute = promisify(execFile);
const renderer = fileURLToPath(new URL('../../vendor/archify/renderers/architecture/render-architecture.mjs', import.meta.url));
const point = z.tuple([z.number().min(0).max(1_000_000), z.number().min(0).max(1_000_000)]);
const id = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,80}$/);
const label = z.string().min(1).max(500);
const diagramSchema = z.object({
  schema_version: z.literal(1),
  diagram_type: z.literal('architecture'),
  meta: z.object({ title: label, subtitle: z.string().max(500).optional(), output: z.literal('diagram.html'),
    quality_profile: z.literal('showcase').optional() }).strict(),
  components: z.array(z.object({
    id, type: z.enum(['frontend', 'backend', 'database', 'cloud', 'security', 'messagebus', 'external']),
    label, sublabel: z.string().max(500).optional(), tag: z.string().max(500).optional(),
    pos: point, size: z.tuple([z.number().min(80).max(2000), z.number().min(40).max(2000)]),
  }).strict()).min(1).max(500),
  connections: z.array(z.object({
    id, from: id, to: id, label: z.string().max(500).optional(),
    variant: z.enum(['default', 'emphasis', 'dashed', 'security']).optional(),
  }).strict()).max(2000),
  boundaries: z.array(z.object({ kind: z.literal('region'), label, wraps: z.array(id).min(1).max(500) }).strict()).max(1),
}).strict();

export class ArchifyError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function renderArchify(value) {
  const parsed = diagramSchema.safeParse(value);
  if (!parsed.success) throw new ArchifyError(400, 'Invalid Archify diagram. Only bounded local architecture data is accepted.');
  const diagram = parsed.data;
  const ids = new Set(diagram.components.map(component => component.id));
  if (ids.size !== diagram.components.length || new Set(diagram.connections.map(edge => edge.id)).size !== diagram.connections.length
      || diagram.connections.some(edge => !ids.has(edge.from) || !ids.has(edge.to))
      || diagram.boundaries.some(boundary => boundary.wraps.some(target => !ids.has(target)))) {
    throw new ArchifyError(400, 'Archify diagram contains duplicate IDs or missing architecture targets.');
  }
  const directory = await mkdtemp(join(tmpdir(), 'seidr-archify-'));
  try {
    const input = join(directory, 'diagram.json'), output = join(directory, 'diagram.html');
    await writeFile(input, JSON.stringify(diagram), 'utf8');
    await execute(process.execPath, [renderer, input, output], {
      cwd: directory, timeout: 30_000, maxBuffer: 256 * 1024, windowsHide: true,
      env: { ...process.env, ARCHIFY_QUALITY_PROFILE: '', ARCHIFY_REPO_ROOT: '' },
    });
    return await readFile(output, 'utf8');
  } catch (error) {
    console.error('Local Archify rendering failed:', error);
    throw new ArchifyError(502, 'Archify could not render this diagram. Switch to the editable C4 view or retry.');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
