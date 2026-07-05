"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Exchange {
  question: string;
  answer?: string;
  confidence?: "high" | "medium" | "low";
  citations?: string[];
  error?: string;
  loading?: boolean;
}

const EXAMPLE_QUESTIONS = [
  "What's the import duty on HS code 870323?",
  "How has South Africa's trade with China changed over time?",
  "Who are the top import partners for HS 851712?",
];

const confidenceVariant: Record<string, "default" | "secondary" | "destructive"> = {
  high: "default",
  medium: "secondary",
  low: "destructive",
};

export function NlQueryWorkspace() {
  const [question, setQuestion] = useState("");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;

    setSubmitting(true);
    setQuestion("");
    const index = exchanges.length;
    setExchanges((prev) => [...prev, { question: q, loading: true }]);

    try {
      const res = await fetch("/api/v1/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const json = await res.json();
      setExchanges((prev) =>
        prev.map((ex, i) =>
          i === index
            ? res.ok
              ? { question: q, answer: json.answer, confidence: json.confidence, citations: json.citations }
              : { question: q, error: json.error?.message ?? "Failed to get an answer." }
            : ex,
        ),
      );
    } catch {
      setExchanges((prev) =>
        prev.map((ex, i) => (i === index ? { question: q, error: "Failed to get an answer." } : ex)),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Ask TradePilot</CardTitle>
        <CardDescription>
          Answers are grounded in the curated tariff and trade-flow dataset only — citations show exactly what data
          backed each answer.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {exchanges.length === 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-xs text-muted-foreground">Try asking:</p>
            {EXAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                className="w-fit text-left text-xs text-muted-foreground underline-offset-2 hover:underline"
                onClick={() => setQuestion(q)}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <ul className="flex flex-col gap-3">
          {exchanges.map((ex, i) => (
            <li key={i} className="flex flex-col gap-1.5 rounded-lg border p-3 text-sm">
              <p className="font-medium">{ex.question}</p>
              {ex.loading && <p className="text-muted-foreground">Thinking...</p>}
              {ex.error && <p className="text-destructive">{ex.error}</p>}
              {ex.answer && (
                <>
                  <p className="text-muted-foreground">{ex.answer}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ex.confidence && (
                      <Badge variant={confidenceVariant[ex.confidence] ?? "secondary"}>
                        {ex.confidence} confidence
                      </Badge>
                    )}
                    {ex.citations?.map((c) => (
                      <Badge key={c} variant="outline">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>

        <form className="flex gap-2" onSubmit={handleSubmit}>
          <Input
            placeholder="Ask about a tariff, trade trend, or trading partner..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <Button type="submit" disabled={submitting || !question.trim()}>
            {submitting ? "Asking..." : "Ask"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
