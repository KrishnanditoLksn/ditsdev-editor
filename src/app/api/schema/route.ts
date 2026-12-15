import { NextResponse } from "next/server";
import { readFile, stat } from "fs/promises";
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

function parseCssVars(block: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const regex = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(block)) !== null) {
    vars[match[1].trim()] = match[2].trim();
  }
  return vars;
}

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
    const cssPath = path.join(PORTFOLIO_ROOT, "src/index.css");

    const [contentRaw, registryRaw, cssRaw, contentStat, regStat, cssStat] =
      await Promise.all([
        readFile(contentPath, "utf-8"),
        readFile(registryPath, "utf-8"),
        readFile(cssPath, "utf-8"),
        stat(contentPath),
        stat(registryPath),
        stat(cssPath),
      ]);

    const content = JSON.parse(contentRaw);
    const registry = JSON.parse(registryRaw);

    const rootMatch = cssRaw.match(/:root\s*\{([\s\S]*?)\}/);
    const nightMatch = cssRaw.match(/body\.night\s*\{([\s\S]*?)\}/);

    const theme = {
      light: rootMatch ? parseCssVars(rootMatch[1]) : {},
      dark: nightMatch ? parseCssVars(nightMatch[1]) : {},
    };

    const copyKeys = Object.keys(content.copy?.id ?? {});
    const detectedNavKeys = copyKeys.filter((k) => k.startsWith("nav"));
    const extraCopyKeys = copyKeys.filter((k) => !CORE_COPY_KEYS.has(k));

    const versionHash = `${Math.round(contentStat.mtimeMs)}-${Math.round(
      regStat.mtimeMs
    )}-${Math.round(cssStat.mtimeMs)}`;

    return NextResponse.json({
      registry,
      detectedNavKeys,
      extraCopyKeys,
      theme,
      versionHash,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to inspect schema";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
