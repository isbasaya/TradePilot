import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/db";
import { aiInteractions } from "@/db/schema";
import { executeNlQueryTool, NL_QUERY_TOOLS } from "./tools";

const MODEL = "claude-sonnet-4-6";
const MAX_TOOL_ITERATIONS = 5;
const CONFIDENCE_LEVELS = ["high", "medium", "low"] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

export interface NlQueryResult {
  answer: string;
  confidence: Confidence;
  citations: string[];
}

export class NlQueryNotConfiguredError extends Error {}

interface ToolCallLogEntry {
  tool: string;
  input: unknown;
  output: unknown;
}

export async function runNlQuery(question: string, userId: string | null): Promise<NlQueryResult> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new NlQueryNotConfiguredError("ANTHROPIC_API_KEY is not configured.");
  }

  const client = new Anthropic();
  const citations = new Set<string>();
  const toolCallsLog: ToolCallLogEntry[] = [];

  const messages: Anthropic.MessageParam[] = [{ role: "user", content: question }];

  let finalText = "";

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 600,
      system:
        "You answer questions about South African trade and tariffs for importers, exporters, and " +
        "manufacturers, using only the provided tools — never answer from general knowledge or invent figures. " +
        "Tools cover a curated Phase 1 dataset (20 HS6 product codes); if a tool returns no_data, say plainly " +
        "that the data isn't available rather than guessing. Call as many tools as needed to answer fully, then " +
        'reply with strict JSON only (no other text): {"answer": string, "confidence": "high"|"medium"|"low"}. ' +
        "Use \"low\" confidence if you had to fall back on partial or no_data results.",
      tools: NL_QUERY_TOOLS,
      messages,
    });

    messages.push({ role: "assistant", content: response.content });

    const toolUseBlocks = response.content.filter(
      (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
    );

    if (response.stop_reason !== "tool_use" || toolUseBlocks.length === 0) {
      const textBlock = response.content.find((block) => block.type === "text");
      finalText = textBlock && textBlock.type === "text" ? textBlock.text : "";
      break;
    }

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const toolUse of toolUseBlocks) {
      const input = (toolUse.input ?? {}) as Record<string, unknown>;
      const { output, citation } = await executeNlQueryTool(toolUse.name, input);
      if (citation) citations.add(citation);
      toolCallsLog.push({ tool: toolUse.name, input, output });

      toolResults.push({
        type: "tool_result",
        tool_use_id: toolUse.id,
        content: JSON.stringify(output),
      });
    }
    messages.push({ role: "user", content: toolResults });
  }

  const parsed = parseFinalAnswer(finalText);

  await db.insert(aiInteractions).values({
    userId,
    type: "nl_query",
    prompt: question,
    toolCallsJson: toolCallsLog,
    response: parsed.answer,
  });

  return { ...parsed, citations: [...citations] };
}

function parseFinalAnswer(text: string): { answer: string; confidence: Confidence } {
  try {
    const parsed = JSON.parse(text) as { answer?: unknown; confidence?: unknown };
    if (typeof parsed.answer === "string") {
      return {
        answer: parsed.answer,
        confidence: CONFIDENCE_LEVELS.includes(parsed.confidence as Confidence)
          ? (parsed.confidence as Confidence)
          : "low",
      };
    }
  } catch {
    // fall through to raw-text fallback below
  }
  return { answer: text || "Sorry, I couldn't produce an answer.", confidence: "low" };
}
