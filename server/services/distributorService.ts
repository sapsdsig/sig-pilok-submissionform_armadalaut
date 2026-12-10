import { MASTER_HEADERS, MASTER_WILAYAH_KAPAL_HEADERS } from "../constants.js";
import { ApiError } from "../errors.js";
import type { GoogleGateway } from "../google/gateway.js";

function normalizeHeader(value: string | undefined): string {
  return (value ?? "").replace(/^\uFEFF/, "").trim();
}

export class DistributorService {
  constructor(private readonly gateway: GoogleGateway) {}

  async list(query = ""): Promise<string[]> {
    const rows = await this.gateway.readMasterRows();
    if (normalizeHeader(rows[0]?.[0]) !== MASTER_HEADERS[0]) {
      throw new ApiError(503, "CONFIGURATION_ERROR", "Header master distributor tidak sesuai.");
    }
    const normalizedQuery = query.trim().toLocaleLowerCase("id-ID");
    const unique = new Set<string>();
    rows.slice(1).forEach((row) => {
      const name = row[0]?.trim();
      if (name) unique.add(name);
    });
    return [...unique].filter((name) =>
      name.toLocaleLowerCase("id-ID").includes(normalizedQuery),
    );
  }

  async listWilayahByDistributor(): Promise<Record<string, string[]>> {
    const rows = await this.gateway.readMasterWilayahRows();
    if (rows.length === 0) return {};
    if (
      normalizeHeader(rows[0]?.[0]) !== MASTER_WILAYAH_KAPAL_HEADERS[0] ||
      normalizeHeader(rows[0]?.[1]) !== MASTER_WILAYAH_KAPAL_HEADERS[1]
    ) {
      throw new ApiError(
        503,
        "CONFIGURATION_ERROR",
        "Header master wilayah kapal tidak sesuai.",
      );
    }

    const grouped = new Map<string, Set<string>>();
    rows.slice(1).forEach((row) => {
      const distributor = row[0]?.trim();
      const provinsi = row[1]?.trim();
      if (!distributor || !provinsi) return;
      const provinces = grouped.get(distributor) ?? new Set<string>();
      provinces.add(provinsi);
      grouped.set(distributor, provinces);
    });

    const result: Record<string, string[]> = {};
    grouped.forEach((provinces, distributor) => {
      result[distributor] = [...provinces];
    });
    return result;
  }

  async getWilayahOptions(namaDistributor: string): Promise<string[]> {
    const wilayahMap = await this.listWilayahByDistributor();
    return wilayahMap[namaDistributor.trim()] ?? [];
  }

  async assertExists(name: string): Promise<void> {
    const all = await this.list();
    if (!all.includes(name.trim())) {
      throw new ApiError(400, "MASTER_NOT_FOUND", "Nama distributor tidak tersedia pada master.");
    }
  }
}
