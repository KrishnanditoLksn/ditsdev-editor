import { NextResponse } from "next/server";
import { readFile, writeFile } from "fs/promises";
import path from "path";

const DEFAULT_TARGET = path.resolve(
  "D:/projects/Portoweb/manuel_dito.dev/src/infrastructure/portfolio/portfolio-content.json"
);

function getTargetPath() {
  return process.env.PORTFOLIO_CONTENT_PATH
    ? path.resolve(process.env.PORTFOLIO_CONTENT_PATH)
    : DEFAULT_TARGET;
}

export async function GET() {
  try {
    const filePath = getTargetPath();
    const raw = await readFile(filePath, "utf-8");
    const data = JSON.parse(raw);
    return NextResponse.json({ data, targetPath: filePath });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to read content";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || !body.meta || !body.copy) {
      return NextResponse.json(
        { error: "Invalid portfolio content payload" },
        { status: 400 }
      );
    }
    const filePath = getTargetPath();
    await writeFile(filePath, JSON.stringify(body, null, 2), "utf-8");
    return NextResponse.json({ ok: true, targetPath: filePath });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save content";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
