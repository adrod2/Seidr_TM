export interface CopilotModel {
  id: string;
  name: string;
  vision: boolean;
}

export interface CopilotStatus {
  account: { login: string | null; source: string | null };
  models: CopilotModel[];
}

const START_HINT = 'Start Seidr with "pnpm start" (or run "pnpm copilot:server" alongside "pnpm dev").';

async function requestCopilot(path: string, body?: object) {
  let response: Response;
  try {
    response = await fetch(`/api/copilot/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(210_000),
    });
  } catch (error) {
    throw new Error(`Cannot reach the local Copilot service. ${START_HINT} ${
      error instanceof Error ? error.message : 'Connection failed.'
    }`);
  }
  const data = await response.json().catch(() => {
    throw new Error(`Copilot service is unavailable. ${START_HINT}`);
  });
  if (!response.ok) throw new Error(data.error || `Copilot service returned HTTP ${response.status}.`);
  return data;
}

export const getCopilotStatus = async (): Promise<CopilotStatus> => {
  const data = await requestCopilot('status');
  if (!Array.isArray(data.models)) throw new Error('Invalid Copilot service model list.');
  return { account: { login: data.account?.login ?? null, source: data.account?.source ?? null }, models: data.models };
};

export const getCopilotModels = async (): Promise<CopilotModel[]> => (await getCopilotStatus()).models;

export const generateWithCopilot = async (
  systemPrompt: string,
  userPrompt: string,
  format: 'json' | 'text',
  model?: string,
  image?: string,
): Promise<string> => {
  const data = await requestCopilot('generate', { systemPrompt, userPrompt, format, model, image });
  if (typeof data.content !== 'string' || !data.content.trim()) {
    throw new Error('Copilot returned an empty or invalid response.');
  }
  return data.content;
};
