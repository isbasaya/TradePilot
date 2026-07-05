// Curated subset of HS6 product lines covering South Africa's largest import/export
// categories (precious metals, ores, fuels, vehicles, agriculture, electronics,
// pharma, plastics, steel). Phase 1 scope per docs/DESIGN.md — expand after MVP.
export const HS_REVISION = "HS2022";

export interface CuratedProduct {
  hsCode: string;
  parentHsCode: string;
  description: string;
}

export const CURATED_PRODUCTS: CuratedProduct[] = [
  { hsCode: "710812", parentHsCode: "7108", description: "Gold, unwrought, non-monetary (other than powder)" },
  { hsCode: "711011", parentHsCode: "7110", description: "Platinum, unwrought or in powder form" },
  { hsCode: "260111", parentHsCode: "2601", description: "Iron ore and concentrates, non-agglomerated" },
  { hsCode: "270112", parentHsCode: "2701", description: "Coal, bituminous, not agglomerated" },
  { hsCode: "720211", parentHsCode: "7202", description: "Ferromanganese, containing more than 2% of carbon" },
  { hsCode: "870323", parentHsCode: "8703", description: "Motor cars, spark-ignition engine, 1500-3000cc" },
  { hsCode: "870421", parentHsCode: "8704", description: "Motor vehicles for transport of goods, diesel, GVW <=5t" },
  { hsCode: "080510", parentHsCode: "0805", description: "Oranges, fresh or dried" },
  { hsCode: "220421", parentHsCode: "2204", description: "Wine of fresh grapes, in containers <=2L" },
  { hsCode: "740311", parentHsCode: "7403", description: "Refined copper cathodes and sections of cathodes" },
  { hsCode: "270900", parentHsCode: "2709", description: "Petroleum oils and oils from bituminous minerals, crude" },
  { hsCode: "271019", parentHsCode: "2710", description: "Petroleum oils, refined (other than light oils, biodiesel)" },
  { hsCode: "851712", parentHsCode: "8517", description: "Telephones for cellular networks (smartphones)" },
  { hsCode: "847130", parentHsCode: "8471", description: "Portable automatic data processing machines, <=10kg" },
  { hsCode: "300490", parentHsCode: "3004", description: "Medicaments, mixed or unmixed, for retail sale, n.e.s." },
  { hsCode: "392690", parentHsCode: "3926", description: "Other articles of plastics, n.e.s." },
  { hsCode: "401110", parentHsCode: "4011", description: "New pneumatic tyres, rubber, for motor cars" },
  { hsCode: "720839", parentHsCode: "7208", description: "Flat-rolled iron/steel products, hot-rolled, width >=600mm" },
  { hsCode: "100199", parentHsCode: "1001", description: "Wheat and meslin, other than durum wheat or seed" },
  { hsCode: "854231", parentHsCode: "8542", description: "Electronic integrated circuits: processors and controllers" },
];
