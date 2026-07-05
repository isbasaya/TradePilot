"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HsCodeCombobox, type HsCodeOption } from "@/components/hs-code-combobox";
import {
  SUPPORTED_CURRENCIES,
  SHIPPING_MODES,
  type SupportedCurrency,
  type ShippingMode,
} from "@/lib/landed-cost-constants";

interface TariffRate {
  rateCategory: string;
  rateType: string;
  rateValue: number;
  source: string;
  snapshotDate: string;
}

interface LandedCostBreakdown {
  hsCode: string;
  originCountry: string;
  goodsValue: { amount: number; currency: SupportedCurrency };
  valueZar: number;
  fx: { zarPerUnit: number; asOfDate: string | null; source: string | null };
  duty: { ratePercent: number; rateCategory: string; amountZar: number; source: string; snapshotDate: string };
  freight: { mode: ShippingMode; ratePercent: number; amountZar: number; note: string };
  total: { amountZar: number };
}

const zar = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" });

export function TariffWorkspace() {
  const [hsCode, setHsCode] = useState<HsCodeOption | null>(null);

  const [rates, setRates] = useState<TariffRate[] | null>(null);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [ratesError, setRatesError] = useState<string | null>(null);

  const [originCountry, setOriginCountry] = useState("");
  const [value, setValue] = useState("");
  const [currency, setCurrency] = useState<SupportedCurrency>("USD");
  const [shippingMode, setShippingMode] = useState<ShippingMode>("sea");

  const [result, setResult] = useState<LandedCostBreakdown | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);

  useEffect(() => {
    if (!hsCode) {
      setRates(null);
      return;
    }
    setRatesLoading(true);
    setRatesError(null);
    setResult(null);
    fetch(`/api/v1/tariffs?hs_code=${encodeURIComponent(hsCode.hsCode)}`)
      .then((res) => res.json())
      .then((json) => setRates(json.rates ?? []))
      .catch(() => setRatesError("Failed to load tariff data."))
      .finally(() => setRatesLoading(false));
  }, [hsCode]);

  async function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    if (!hsCode) return;
    setCalculating(true);
    setCalcError(null);
    setResult(null);
    try {
      const res = await fetch("/api/v1/landed-cost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hsCode: hsCode.hsCode,
          originCountry,
          value: Number(value),
          currency,
          shippingMode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCalcError(json.error?.message ?? "Failed to calculate landed cost.");
        return;
      }
      setResult(json);
    } catch {
      setCalcError("Failed to calculate landed cost.");
    } finally {
      setCalculating(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Tariff lookup</CardTitle>
          <CardDescription>South Africa MFN tariff rates for a curated set of HS6 product lines.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <HsCodeCombobox value={hsCode} onChange={setHsCode} />

          {ratesLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
          {ratesError && <p className="text-sm text-destructive">{ratesError}</p>}
          {rates && rates.length === 0 && !ratesLoading && (
            <p className="text-sm text-muted-foreground">No tariff data available for this HS code yet.</p>
          )}
          {rates && rates.length > 0 && (
            <ul className="flex flex-col gap-2">
              {rates.map((rate) => (
                <li
                  key={rate.rateCategory}
                  className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                >
                  <span className="capitalize text-muted-foreground">{rate.rateCategory} (MFN)</span>
                  <span className="font-medium">{rate.rateValue}%</span>
                  <span className="text-xs text-muted-foreground">
                    {rate.source} · {new Date(rate.snapshotDate).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Landed-cost calculator</CardTitle>
          <CardDescription>
            Estimated cost of importing into South Africa. Duty and FX are real; freight is a mocked flat-rate
            estimate.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={handleCalculate}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="origin-country">Origin country</Label>
              <Input
                id="origin-country"
                placeholder="e.g. China, Germany, Brazil"
                value={originCountry}
                onChange={(e) => setOriginCountry(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="value">Goods value</Label>
                <Input
                  id="value"
                  type="number"
                  min="0"
                  step="0.01"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Currency</Label>
                <Select value={currency} onValueChange={(v) => setCurrency(v as SupportedCurrency)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Shipping mode</Label>
              <Select value={shippingMode} onValueChange={(v) => setShippingMode(v as ShippingMode)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SHIPPING_MODES.map((m) => (
                    <SelectItem key={m} value={m} className="capitalize">
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button type="submit" disabled={!hsCode || calculating}>
              {calculating ? "Calculating..." : "Calculate landed cost"}
            </Button>
            {!hsCode && <p className="text-xs text-muted-foreground">Select an HS code above first.</p>}
            {calcError && <p className="text-sm text-destructive">{calcError}</p>}
          </form>

          {result && (
            <div className="mt-6 flex flex-col gap-2 rounded-lg border p-4 text-sm">
              <Row label="Goods value" value={`${result.goodsValue.amount} ${result.goodsValue.currency}`} />
              <Row label="Goods value (ZAR)" value={zar.format(result.valueZar)} />
              <Row
                label={`Duty (${result.duty.ratePercent}% ${result.duty.rateCategory})`}
                value={zar.format(result.duty.amountZar)}
              />
              <Row
                label={`Freight (${result.freight.mode}, ${result.freight.ratePercent}%, mocked)`}
                value={zar.format(result.freight.amountZar)}
              />
              <div className="my-1 border-t" />
              <Row label="Estimated total" value={zar.format(result.total.amountZar)} bold />
              <p className="mt-2 text-xs text-muted-foreground">{result.freight.note}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${bold ? "font-semibold" : ""}`}>
      <span className={bold ? "" : "text-muted-foreground"}>{label}</span>
      <span>{value}</span>
    </div>
  );
}
