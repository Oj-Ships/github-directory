import type { MetadataRoute } from "next";
import { getWorkerDb } from "@/src/db/client";
import { getSitemapEntriesForSegment, SITEMAP_SEGMENTS } from "@/src/db/search-queries";

export const dynamic = "force-dynamic";

export function generateSitemaps() {
  return SITEMAP_SEGMENTS.map((id) => ({ id }));
}

export default async function sitemap(props: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const segment = await props.id;
  const db = await getWorkerDb();
  return getSitemapEntriesForSegment(db, segment);
}
