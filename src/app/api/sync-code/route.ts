import { NextResponse } from "next/server";
import { readFile, writeFile } from "fs/promises";
import path from "path";

const PORTFOLIO_ROOT = path.resolve("D:/projects/Portoweb/manuel_dito.dev");

interface RegistryEntry {
  id: string;
  navKey: string;
  enabled: boolean;
}

export async function POST(request: Request) {
  try {
    const { registry, customSections } = (await request.json()) as {
      registry: RegistryEntry[];
      customSections?: Record<string, Record<string, unknown>>;
    };

    if (!Array.isArray(registry) || registry.length === 0) {
      return NextResponse.json(
        { error: "Registry must be a non-empty array" },
        { status: 400 }
      );
    }

    const registryPath = path.join(
      PORTFOLIO_ROOT,
      "src/infrastructure/portfolio/sectionRegistry.json"
    );
    const entitiesPath = path.join(
      PORTFOLIO_ROOT,
      "src/domain/portfolio/entities.ts"
    );
    const contentPath = path.join(
      PORTFOLIO_ROOT,
      "src/infrastructure/portfolio/portfolio-content.json"
    );

    // 1. Update sectionRegistry.json
    await writeFile(registryPath, JSON.stringify(registry, null, 2), "utf-8");

    // 2. Sync SectionId union type in entities.ts
    const entitiesRaw = await readFile(entitiesPath, "utf-8");
    const unionLines = registry
      .map((r) => `  | "${r.id}"`)
      .join("\n");
    const updatedEntities = entitiesRaw.replace(
      /export type SectionId =\s*[\s\S]*?;/,
      `export type SectionId =\n${unionLines};`
    );
    await writeFile(entitiesPath, updatedEntities, "utf-8");

    // 3. Sync navKeys & customSections into portfolio-content.json
    const contentRaw = await readFile(contentPath, "utf-8");
    const content = JSON.parse(contentRaw);

    for (const entry of registry) {
      if (!content.copy.id[entry.navKey]) {
        content.copy.id[entry.navKey] = entry.id.replace("sec-", "").toUpperCase();
      }
      if (!content.copy.en[entry.navKey]) {
        content.copy.en[entry.navKey] = entry.id.replace("sec-", "").toUpperCase();
      }
    }

    if (customSections) {
      content.customSections = customSections;
    }

    await writeFile(contentPath, JSON.stringify(content, null, 2), "utf-8");

    return NextResponse.json({
      ok: true,
      syncedSections: registry.length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sync code";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
