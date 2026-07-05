import Anthropic from "@anthropic-ai/sdk";
import type { watchlistItems } from "@/db/schema";
import type { TariffChangeDiff, TradeVolumeDiff } from "./diff";

export type WatcherDiff =
  | { kind: "tariff_change"; data: TariffChangeDiff }
  | { kind: "trade_volume_change"; data: TradeVolumeDiff };

export interface AlertDraft {
  headline: string;
  body: string;
  severity: "info" | "warning" | "critical";
}

const MODEL = "claude-sonnet-4-6";
const SEVERITIES = ["info", "warning", "critical"];

// Drafts plain-language alert copy from a detected diff. Falls back to a
// deterministic template if ANTHROPIC_API_KEY isn't configured or the call
// fails, so the watcher never silently produces no alert for a real change.
export async function draftAlert(
  item: typeof watchlistItems.$inferSelect,
  diff: WatcherDiff,
): Promise<AlertDraft> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return templateFallback(diff);
  }

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 300,
      system:
        "You draft short, plain-language trade alerts for South African importers, exporters, " +
        "and manufacturers. Given underlying numeric data about a detected change, respond with " +
        'strict JSON only: {"headline": string (<=100 chars), "body": string (2-4 sentences), ' +
        '"severity": "info"|"warning"|"critical"}. Cite the exact numbers given. Never invent data ' +
        "not present in the input.",
      messages: [
        {
          role: "user",
          content: `Detected change (${diff.kind}): ${JSON.stringify(diff.data)}`,
        },
      ],
    });

    const text = response.content.find((block) => block.type === "text")?.text ?? "";
    const parsed = JSON.parse(text) as Partial<AlertDraft>;
    if (!parsed.headline || !parsed.body) {
      throw new Error("Claude response missing headline/body");
    }
    return {
      headline: parsed.headline,
      body: parsed.body,
      severity: SEVERITIES.includes(parsed.severity ?? "") ? (parsed.severity as AlertDraft["severity"]) : "info",
    };
  } catch (err) {
    console.error("[watcher] Claude drafting failed, falling back to template:", err);
    return templateFallback(diff);
  }
}

function templateFallback(diff: WatcherDiff): AlertDraft {
  if (diff.kind === "tariff_change") {
    const d = diff.data;
    return {
      headline: `Tariff change: HS ${d.hsCode}`,
      body: `The ${d.rateCategory} (MFN) tariff rate for HS code ${d.hsCode} changed from ${d.oldRatePercent}% to ${d.newRatePercent}%, per ${d.source}.`,
      severity: "warning",
    };
  }

  const d = diff.data;
  const direction = d.percentChange >= 0 ? "increased" : "decreased";
  const subject = d.hsCode ? `HS ${d.hsCode}` : d.partnerCountryIso ? `trade with ${d.partnerCountryIso}` : "trade volume";
  return {
    headline: `Trade volume ${direction} for ${subject}`,
    body: `Trade volume for ${subject} ${direction} by ${Math.abs(d.percentChange).toFixed(1)}% from ${d.priorYear} ($${d.priorTotalUsd.toLocaleString()}) to ${d.latestYear} ($${d.latestTotalUsd.toLocaleString()}).`,
    severity: "info",
  };
}
