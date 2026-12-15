import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

const PORTFOLIO_ROOT = path.resolve("D:/projects/Portoweb/manuel_dito.dev");

const CORE_COPY_KEYS = new Set([
  "statusWork",
  "btnShowAll",
  "btnInvert",
  "locationBadge",
  "navAbout",
  "navProjects",
  "navJournal",
  "navSkills",
  "navLove",
  "navContact",
  "sec1Kicker",
  "sec1Title",
  "updatedDec",
  "heroHeadlineBefore",
  "heroHeadlineEm",
  "heroHeadlineAfter",
  "heroQuote",
  "ctaProjects",
  "ctaCv",
  "dossierRoleLbl",
  "dossierRoleVal",
  "dossierStackLbl",
  "dossierStackVal",
  "dossierLocLbl",
  "dossierLocVal",
  "dossierMailLbl",
  "sec2Kicker",
  "sec2Title",
  "sec2Hint",
  "filterAll",
  "filterKotlin",
  "filterPython",
  "specYear",
  "specStack",
  "specRole",
  "btnOpenRepo",
  "sec3Kicker",
  "sec3Title",
  "sec3Hint",
  "readMore",
  "backJournal",
  "tocHeading",
  "sec4Kicker",
  "sec4Title",
  "sec4Hint",
  "cap0Title",
  "cap0Body",
  "cap1Title",
  "cap1Body",
  "cap2Title",
  "cap2Body",
  "sec5Kicker",
  "sec5Title",
  "btnDownloadCv",
  "expTimeline",
  "sendMsgTitle",
  "lblEmail",
  "lblMessage",
  "btnTransmit",
  "msgPlaceholder",
  "sentNotice",
  "footerTagline",
  "footerNav",
  "footerConnect",
  "backTop",
  "footerCopy",
  "mottoKicker",
  "swipeHint",
]);

export async function GET() {
  try {
    const contentPath = path.join(
      PORTFOLIO_ROOT,
      "src/infrastructure/portfolio/portfolio-content.json"
    );
    const registryPath = path.join(
      PORTFOLIO_ROOT,
      "src/infrastructure/portfolio/sectionRegistry.json"
    );

    const [contentRaw, registryRaw] = await Promise.all([
      readFile(contentPath, "utf-8"),
      readFile(registryPath, "utf-8"),
    ]);

    const content = JSON.parse(contentRaw);
    const registry = JSON.parse(registryRaw);

    const copyKeys = Object.keys(content.copy?.id ?? {});
    const detectedNavKeys = copyKeys.filter((k) => k.startsWith("nav"));
    const extraCopyKeys = copyKeys.filter((k) => !CORE_COPY_KEYS.has(k));

    return NextResponse.json({
      registry,
      detectedNavKeys,
      extraCopyKeys,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to inspect schema";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
