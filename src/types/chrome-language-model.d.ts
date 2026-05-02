/** Prompt API for Chrome extensions (Gemini Nano on-device). @see https://developer.chrome.com/docs/extensions/ai/prompt-api */

export {};

declare global {
  namespace chrome {
    export namespace languageModel {
      type Availability = 'available' | 'unavailable' | 'downloadable' | 'downloading' | string;

      export interface Params {
        defaultTemperature: number;
        maxTemperature: number;
        defaultTopK: number;
        maxTopK: number;
      }

      export interface CreateOptions {
        temperature?: number;
        topK?: number;
        systemPrompt?: string;
        signal?: AbortSignal;
      }

      export interface LanguageModelSession {
        prompt(input: string): Promise<string>;
        promptStreaming(input: string): AsyncIterable<string>;
        destroy(): void;
      }

      export function availability(): Promise<Availability>;
      export function params(): Promise<Params>;
      export function create(options?: CreateOptions): Promise<LanguageModelSession>;
    }
  }
}
