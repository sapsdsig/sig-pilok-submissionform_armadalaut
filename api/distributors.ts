import type { VercelRequest, VercelResponse } from "@vercel/node";
import { queryValue, requireMethod, withJsonErrors } from "../server/http.js";
import { createServices } from "../server/services/factory.js";

type DistributorReader = {
  list(query?: string): Promise<string[]>;
  listWilayahByDistributor?(): Promise<Record<string, string[]>>;
};

export function createDistributorHandler(service?: DistributorReader) {
  return withJsonErrors(async (request: VercelRequest, response: VercelResponse) => {
    requireMethod(request, response, ["GET"]);
    const reader = service ?? createServices().distributors;
    const [items, wilayahMap] = await Promise.all([
      reader.list(queryValue(request.query.query)),
      reader.listWilayahByDistributor
        ? reader.listWilayahByDistributor()
        : Promise.resolve<Record<string, string[]>>({}),
    ]);
    response.status(200).json({
      items: items.map((namaDistributor) => ({
        namaDistributor,
        wilayahOptions: wilayahMap[namaDistributor] ?? [],
      })),
    });
  });
}

export default createDistributorHandler();
