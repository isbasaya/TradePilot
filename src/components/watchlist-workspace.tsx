"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HsCodeCombobox, type HsCodeOption } from "@/components/hs-code-combobox";

type WatchlistType = "hs_code" | "country" | "competitor";

interface WatchlistItem {
  id: string;
  type: WatchlistType;
  hsCode: string | null;
  countryIso: string | null;
  competitorName: string | null;
  createdAt: string;
}

interface Alert {
  id: string;
  watchlistItemId: string;
  headline: string;
  body: string;
  severity: "info" | "warning" | "critical";
  createdAt: string;
  sentAt: string | null;
  ackedAt: string | null;
}

interface RunSummary {
  itemsChecked: number;
  alertsCreated: number;
  errors: string[];
}

function watchlistItemLabel(item: WatchlistItem): string {
  if (item.type === "hs_code") return `HS ${item.hsCode}`;
  if (item.type === "country") return `Country: ${item.countryIso}`;
  return `Competitor: ${item.competitorName}`;
}

export function WatchlistWorkspace() {
  const [items, setItems] = useState<WatchlistItem[] | null>(null);
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [type, setType] = useState<WatchlistType>("hs_code");
  const [hsCode, setHsCode] = useState<HsCodeOption | null>(null);
  const [countryIso, setCountryIso] = useState("");
  const [competitorName, setCompetitorName] = useState("");
  const [adding, setAdding] = useState(false);

  const [running, setRunning] = useState(false);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  const loadWatchlist = useCallback(async () => {
    const res = await fetch("/api/v1/watchlist");
    const json = await res.json();
    setItems(json.items ?? []);
  }, []);

  const loadAlerts = useCallback(async () => {
    const res = await fetch("/api/v1/alerts");
    const json = await res.json();
    setAlerts(json.alerts ?? []);
  }, []);

  useEffect(() => {
    loadWatchlist().catch(() => setError("Failed to load watchlist."));
    loadAlerts().catch(() => setError("Failed to load alerts."));
  }, [loadWatchlist, loadAlerts]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    try {
      const body =
        type === "hs_code"
          ? { type, hsCode: hsCode?.hsCode }
          : type === "country"
            ? { type, countryIso }
            : { type, competitorName };

      const res = await fetch("/api/v1/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Failed to add watchlist item.");
        return;
      }
      setHsCode(null);
      setCountryIso("");
      setCompetitorName("");
      await loadWatchlist();
    } catch {
      setError("Failed to add watchlist item.");
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/v1/watchlist/${id}`, { method: "DELETE" });
    await loadWatchlist();
  }

  async function handleAck(id: string) {
    await fetch(`/api/v1/alerts/${id}/ack`, { method: "POST" });
    await loadAlerts();
  }

  async function handleRunWatcher() {
    setRunning(true);
    setRunSummary(null);
    try {
      const res = await fetch("/api/v1/admin/ingest/run", { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        setRunSummary(json);
        await loadAlerts();
      } else {
        setError(json.error?.message ?? "Failed to run watcher.");
      }
    } catch {
      setError("Failed to run watcher.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Watchlist</CardTitle>
          <CardDescription>
            Watch an HS code or partner country. The nightly watcher diffs each against the latest data and drafts
            an alert on a meaningful change.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form className="flex flex-col gap-3" onSubmit={handleAdd}>
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={(v) => setType(v as WatchlistType)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hs_code">HS code</SelectItem>
                  <SelectItem value="country">Country</SelectItem>
                  <SelectItem value="competitor">Competitor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {type === "hs_code" && <HsCodeCombobox value={hsCode} onChange={setHsCode} />}
            {type === "country" && (
              <Input
                placeholder="ISO country code, e.g. CHN, DEU"
                value={countryIso}
                onChange={(e) => setCountryIso(e.target.value)}
                required
              />
            )}
            {type === "competitor" && (
              <div className="flex flex-col gap-1.5">
                <Input
                  placeholder="Competitor name"
                  value={competitorName}
                  onChange={(e) => setCompetitorName(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Not backed by real data yet — free aggregate sources don&apos;t have company-level shipment data.
                </p>
              </div>
            )}

            <Button
              type="submit"
              disabled={adding || (type === "hs_code" && !hsCode)}
              className="self-start"
            >
              {adding ? "Adding..." : "Add to watchlist"}
            </Button>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </form>

          <ul className="flex flex-col gap-2">
            {items?.map((item) => (
              <li key={item.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                <span className="flex items-center gap-2">
                  {watchlistItemLabel(item)}
                  {item.type === "competitor" && <Badge variant="outline">Not yet live</Badge>}
                </span>
                <Button variant="ghost" size="sm" onClick={() => handleDelete(item.id)}>
                  Remove
                </Button>
              </li>
            ))}
            {items?.length === 0 && <p className="text-sm text-muted-foreground">Nothing on the watchlist yet.</p>}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Alerts</CardTitle>
          <CardDescription>Plain-language alerts drafted from watchlist changes.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Button variant="outline" onClick={handleRunWatcher} disabled={running}>
              {running ? "Running..." : "Run watcher now"}
            </Button>
            {runSummary && (
              <p className="mt-2 text-xs text-muted-foreground">
                Checked {runSummary.itemsChecked} watchlist item(s), created {runSummary.alertsCreated} alert(s).
                {runSummary.errors.length > 0 && ` ${runSummary.errors.length} error(s) — see server logs.`}
              </p>
            )}
          </div>

          <ul className="flex flex-col gap-2">
            {alerts?.map((alert) => (
              <li key={alert.id} className="flex flex-col gap-1 rounded-lg border px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{alert.headline}</span>
                  <Badge variant={alert.severity === "critical" ? "destructive" : "secondary"}>
                    {alert.severity}
                  </Badge>
                </div>
                <p className="text-muted-foreground">{alert.body}</p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">
                    {new Date(alert.createdAt).toLocaleString()}
                  </span>
                  {alert.ackedAt ? (
                    <Badge variant="outline">Acknowledged</Badge>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => handleAck(alert.id)}>
                      Acknowledge
                    </Button>
                  )}
                </div>
              </li>
            ))}
            {alerts?.length === 0 && <p className="text-sm text-muted-foreground">No alerts yet.</p>}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
