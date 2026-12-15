import { NextResponse } from "next/server";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

const PORTFOLIO_ROOT = path.resolve("D:/projects/Portoweb/manuel_dito.dev");

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const customDownloadName = formData.get("downloadName");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "File PDF belum dipilih" },
        { status: 400 }
      );
    }

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      return NextResponse.json(
        { error: "Format file harus .pdf" },
        { status: 400 }
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Ukuran file maksimal 10MB" },
        { status: 400 }
      );
    }

    const publicDir = path.join(PORTFOLIO_ROOT, "public");
    await mkdir(publicDir, { recursive: true });

    const safeFileName = "cv-manuel-dito.pdf";
    const destPath = path.join(publicDir, safeFileName);
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(destPath, buffer);

    const contentPath = path.join(
      PORTFOLIO_ROOT,
      "src/infrastructure/portfolio/portfolio-content.json"
    );
    const contentRaw = await readFile(contentPath, "utf-8");
    const content = JSON.parse(contentRaw);

    const updatedAt = new Date().toISOString();
    content.meta = {
      ...content.meta,
      cvFileName: safeFileName,
      cvDownloadName:
        typeof customDownloadName === "string" && customDownloadName.trim()
          ? customDownloadName.trim()
          : file.name,
      cvUpdatedAt: updatedAt,
    };

    await writeFile(contentPath, JSON.stringify(content, null, 2), "utf-8");

    return NextResponse.json({
      ok: true,
      cvFileName: content.meta.cvFileName,
      cvDownloadName: content.meta.cvDownloadName,
      cvUpdatedAt: updatedAt,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengunggah CV";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
