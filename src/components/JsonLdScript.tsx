import { safeJsonLd } from "@/src/lib/seo";

interface JsonLdScriptProps {
  data: unknown;
}

export function JsonLdScript({ data }: JsonLdScriptProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
}
