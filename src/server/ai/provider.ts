import type { SuggestionRequest, SuggestionResponse } from "@/lib/domain";

export interface SuggestionProvider {
  getSuggestions(request: SuggestionRequest): Promise<SuggestionResponse>;
}
