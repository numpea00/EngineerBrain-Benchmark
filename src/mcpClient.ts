import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

export type SearchHit = {
  id: string;
  title?: string;
  score?: number;
  type?: string;
};

export type EbMcpSession = {
  baseUrl: string;
  client: Client;
  close: () => Promise<void>;
  callSearch: (args: {
    type?: string;
    text: string;
    domain?: string;
    limit: number;
  }) => Promise<SearchHit[]>;
  brainStatus: () => Promise<{ searchBackend?: string; catalogTotal?: number }>;
};

const TOOL_BY_TYPE: Record<string, string> = {
  skill: 'search_skill',
  rule: 'search_rule',
  blueprint: 'search_blueprint',
  checklist: 'search_checklist',
  architecture: 'search_architecture',
  example: 'search_example',
  template: 'search_template',
};

function mcpUrl(baseUrl: string): URL {
  const trimmed = baseUrl.replace(/\/$/, '');
  return new URL(`${trimmed}/mcp`);
}

function parseHits(result: {
  content?: Array<{ type: string; text?: string }>;
  structuredContent?: unknown;
  isError?: boolean;
}): SearchHit[] {
  if (result.isError) {
    const msg = result.content?.map((c) => c.text).filter(Boolean).join('\n') ?? 'tool error';
    throw new Error(msg);
  }

  const structured = result.structuredContent as
    | { hits?: SearchHit[]; total?: number }
    | undefined;
  if (structured?.hits && Array.isArray(structured.hits)) {
    return structured.hits;
  }

  const text = result.content?.find((c) => c.type === 'text')?.text;
  if (!text) return [];
  const parsed = JSON.parse(text) as { hits?: SearchHit[] };
  return parsed.hits ?? [];
}

export async function connectEbMcp(
  baseUrl: string,
  token: string,
): Promise<EbMcpSession> {
  const client = new Client({
    name: 'engineerbrain-http-bench',
    version: '1.0.0',
  });

  const transport = new StreamableHTTPClientTransport(mcpUrl(baseUrl), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  await client.connect(transport);

  return {
    baseUrl,
    client,
    async close() {
      try {
        await transport.terminateSession?.();
      } catch {
        /* ignore */
      }
      await client.close();
    },
    async callSearch({ type, text, domain, limit }) {
      const tool = TOOL_BY_TYPE[type ?? 'skill'] ?? 'search_skill';
      const args: Record<string, unknown> = { text, limit };
      if (domain) args.domain = domain;
      const result = await client.callTool({ name: tool, arguments: args });
      return parseHits(result as Parameters<typeof parseHits>[0]);
    },
    async brainStatus() {
      const result = await client.callTool({
        name: 'brain_status',
        arguments: {},
      });
      const fromPayload = (payload: {
        readiness?: { searchBackend?: string };
        catalog?: { total?: number };
        searchBackend?: string;
      }) => ({
        searchBackend:
          payload.readiness?.searchBackend ?? payload.searchBackend,
        catalogTotal: payload.catalog?.total,
      });

      const structured = (result as { structuredContent?: unknown })
        .structuredContent as Parameters<typeof fromPayload>[0] | undefined;
      if (structured) return fromPayload(structured);

      const text = (result as { content?: Array<{ text?: string }> }).content?.find(
        (c) => c.text,
      )?.text;
      if (!text) return {};
      return fromPayload(JSON.parse(text) as Parameters<typeof fromPayload>[0]);
    },
  };
}

export async function healthCheck(baseUrl: string): Promise<boolean> {
  const url = `${baseUrl.replace(/\/$/, '')}/health`;
  const res = await fetch(url);
  return res.ok;
}
