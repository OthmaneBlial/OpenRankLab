import { queryOptions } from "@tanstack/react-query";
import { getTregBalance } from "@/serverFunctions/config";

export const TREG_TOP_UP_URL = "https://treg.to/app#billing";

export const tregBalanceQuery = queryOptions({
  queryKey: ["tregBalance"],
  queryFn: () => getTregBalance(),
});
