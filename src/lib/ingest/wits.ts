// WITS / UNCTAD TRAINS tariff API (World Bank). SDMX-JSON over REST, no auth.
// Partner "000" = World/MFN — the headline non-preferential rate. Preferential
// categories (sadc, eu, ...) are a follow-up once a partner-group mapping is needed.
// https://wits.worldbank.org/witsapiintro.aspx
const BASE_URL = "https://wits.worldbank.org/API/V1/SDMX/V21/rest/data/DF_WITS_Tariff_TRAINS";
const SOUTH_AFRICA_REPORTER_ISO_N = "710";
const WORLD_PARTNER_CODE = "000";

export interface TariffRateRow {
  rateCategory: "general";
  rateValue: number;
  year: number;
}

interface SdmxDimensionValue {
  id: string;
  name: string;
}

interface SdmxDimension {
  id: string;
  keyPosition: number;
  values: SdmxDimensionValue[];
}

interface SdmxResponse {
  dataSets: Array<{
    series: Record<string, { observations: Record<string, Array<number | null>> }>;
  }>;
  structure: {
    dimensions: {
      series: SdmxDimension[];
      observation: SdmxDimension[];
    };
  };
}

export async function fetchTariffRates(
  hsCode: string,
  startYear: number,
  endYear: number,
): Promise<TariffRateRow[]> {
  const url =
    `${BASE_URL}/A.${SOUTH_AFRICA_REPORTER_ISO_N}.${WORLD_PARTNER_CODE}.${hsCode}.reported/` +
    `?startperiod=${startYear}&endperiod=${endYear}`;

  // The WITS API user guide says to request the "application/vnd.sdmx+json"
  // media type; the server actually 406s on that and only honors plain
  // "application/json" for SDMX-JSON output.
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`WITS request failed (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as SdmxResponse;
  const dataSet = json.dataSets[0];
  if (!dataSet || Object.keys(dataSet.series).length === 0) return [];

  const periodDim = json.structure.dimensions.observation.find((d) => d.id === "TIME_PERIOD");
  if (!periodDim) return [];

  const rows: TariffRateRow[] = [];
  for (const series of Object.values(dataSet.series)) {
    for (const [periodIndex, obs] of Object.entries(series.observations)) {
      const rateValue = obs[0];
      if (rateValue === null || rateValue === undefined) continue;
      const year = Number(periodDim.values[Number(periodIndex)]?.id);
      if (!year) continue;
      rows.push({ rateCategory: "general", rateValue, year });
    }
  }
  return rows;
}
