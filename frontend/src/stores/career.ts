import { defineStore } from "pinia";
import { ref } from "vue";

import { api } from "@/services/api";
import type { CareerEntry, CareerEntryInput } from "@/types/career";

interface CareerResponse {
  entries: CareerEntry[];
}

const BASE_PATH = "/profiles/me/career";

export const useCareerStore = defineStore("career", () => {
  const entries = ref<CareerEntry[]>([]);

  /** Relit la carrière depuis l'API, qui fait foi pour le tri. */
  async function refresh(): Promise<void> {
    const response = await api.get<CareerResponse>(BASE_PATH);
    entries.value = response.entries;
  }

  async function add(input: CareerEntryInput): Promise<void> {
    await api.post(BASE_PATH, input);
    await refresh();
  }

  async function replace(id: string, input: CareerEntryInput): Promise<void> {
    await api.put(`${BASE_PATH}/${encodeURIComponent(id)}`, input);
    await refresh();
  }

  async function remove(id: string): Promise<void> {
    await api.delete(`${BASE_PATH}/${encodeURIComponent(id)}`);
    await refresh();
  }

  return { entries, refresh, add, replace, remove };
});
