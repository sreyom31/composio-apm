import type { SourceRecord } from "@/lib/report/schema";
import type { FetchedPage } from "./fetch-page";

/** Every page the agent fetched, with stable ids (S1, S2, ...). Only these can be cited. */
export class SourceRegistry {
  private records: SourceRecord[] = [];

  constructor(initial: SourceRecord[] = []) {
    this.records = [...initial];
  }

  add(p: FetchedPage, kind: "official" | "community", postedAt?: string): SourceRecord | null {
    if (p.thin) return null;
    const existing = this.records.find((r) => r.url === p.url);
    if (existing) return existing;
    const rec: SourceRecord = {
      id: `S${this.records.length + 1}`,
      url: p.url,
      title: p.title || undefined,
      kind,
      fetchedAt: new Date().toISOString(),
      postedAt,
      text: p.text,
    };
    this.records.push(rec);
    return rec;
  }

  get(id: string): SourceRecord | undefined {
    return this.records.find((r) => r.id === id);
  }

  all(): SourceRecord[] {
    return [...this.records];
  }

  get size(): number {
    return this.records.length;
  }
}
