import { api } from "@/services/api";
import type { CommuneSuggestion } from "@/types/commune";

interface CommunesResponse {
  communes: CommuneSuggestion[];
}

/** Communes dont le nom ou le code postal commence par la saisie. */
export async function searchCommunes(
  query: string,
  signal?: AbortSignal,
): Promise<CommuneSuggestion[]> {
  const response = await api.get<CommunesResponse>(
    `/communes?q=${encodeURIComponent(query)}`,
    signal,
  );
  return response.communes;
}
