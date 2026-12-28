// Review clone: local synthetic AI fixture only; remote provider disabled.
const GATEWAY = "http://127.0.0.1:8787/v1/chat/completions";

export type AIMessage = { role: "system" | "user" | "assistant"; content: string };

export async function callAI(opts: {
  messages: AIMessage[];
  model?: string;
  tools?: any[];
  tool_choice?: any;
  temperature?: number;
}): Promise<any> {
  if (process.env.SAGE_LOCAL_AI_ENABLED !== "1") throw new Error("Local synthetic AI fixture is disabled");
  const key = process.env.SAGE_LOCAL_AI_API_KEY;
  if (!key) throw new Error("SAGE_LOCAL_AI_API_KEY not configured");
  const res = await fetch(GATEWAY, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: opts.model ?? "google/gemini-3-flash-preview",
      messages: opts.messages,
      ...(opts.tools ? { tools: opts.tools, tool_choice: opts.tool_choice } : {}),
      ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
    }),
  });
  if (!res.ok) {
    if (res.status === 429) throw new Error("AI rate limit reached. Please try again in a moment.");
    if (res.status === 402) throw new Error("AI credits exhausted. The local fixture declined the request.");
    console.error("Local AI fixture error", res.status);
    throw new Error(`AI gateway error: ${res.status}`);
  }
  return res.json();
}

export async function callAIText(messages: AIMessage[], model?: string): Promise<string> {
  const data = await callAI({ messages, model });
  return data.choices?.[0]?.message?.content ?? "";
}

export async function callAITool<T = any>(opts: {
  messages: AIMessage[];
  name: string;
  description: string;
  parameters: any;
  model?: string;
}): Promise<T | null> {
  const data = await callAI({
    messages: opts.messages,
    model: opts.model,
    tools: [
      {
        type: "function",
        function: {
          name: opts.name,
          description: opts.description,
          parameters: opts.parameters,
        },
      },
    ],
    tool_choice: { type: "function", function: { name: opts.name } },
  });
  const call = data.choices?.[0]?.message?.tool_calls?.[0];
  if (!call?.function?.arguments) return null;
  try {
    return JSON.parse(call.function.arguments) as T;
  } catch {
    return null;
  }
}
