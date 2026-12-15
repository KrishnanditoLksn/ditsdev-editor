"use client";

import { useEffect, useState } from "react";
import {
  CultureItem,
  EditorialArticle,
  Lang,
  PortfolioContentPayload,
  PortfolioProject,
  RegistryEntry,
} from "../types/content";

type TabKey =
  | "navbar"
  | "about"
  | "projects"
  | "categories"
  | "journal"
  | "skills"
  | "love"
  | "quotes_footer"
  | "automation"
  | `custom:${string}`;

interface SyncedTheme {
  light: Record<string, string>;
  dark: Record<string, string>;
}

const SECTION_TO_TAB: Record<string, TabKey> = {
  "sec-about": "about",
  "sec-projects": "projects",
  "sec-blog": "journal",
  "sec-skills": "skills",
  "sec-love": "love",
  "sec-contact": "quotes_footer",
};

const BUILTIN_SECTION_IDS = new Set([
  "sec-about",
  "sec-projects",
  "sec-blog",
  "sec-skills",
  "sec-love",
  "sec-contact",
]);

export default function CmsEditor() {
  const [content, setContent] = useState<PortfolioContentPayload | null>(null);
  const [targetPath, setTargetPath] = useState("");
  const [lang, setLang] = useState<Lang>("id");
  const [tab, setTab] = useState<TabKey>("navbar");
  const [status, setStatus] = useState<string>("Memuat konten...");
  const [saving, setSaving] = useState(false);
  const [registry, setRegistry] = useState<RegistryEntry[]>([]);
  const [detectedNavKeys, setDetectedNavKeys] = useState<string[]>([]);
  const [extraCopyKeys, setExtraCopyKeys] = useState<string[]>([]);
  const [newMenuId, setNewMenuId] = useState("");
  const [newMenuLabel, setNewMenuLabel] = useState("");
  const [newCatId, setNewCatId] = useState("");
  const [newCatLabelId, setNewCatLabelId] = useState("");
  const [newCatLabelEn, setNewCatLabelEn] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [syncedTheme, setSyncedTheme] = useState<SyncedTheme>({ light: {}, dark: {} });
  const [nightPreview, setNightPreview] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [versionHash, setVersionHash] = useState("");

  const loadContent = async (silent = false) => {
    if (!silent) setStatus("Memuat konten & skema...");
    try {
      const [contentRes, schemaRes] = await Promise.all([
        fetch("/api/content", { cache: "no-store" }),
        fetch("/api/schema", { cache: "no-store" }),
      ]);
      const json = await contentRes.json();
      if (!contentRes.ok) throw new Error(json.error || "Gagal memuat");
      setContent(json.data);
      setTargetPath(json.targetPath || "");

      if (schemaRes.ok) {
        const schema = await schemaRes.json();
        setRegistry(schema.registry || []);
        setDetectedNavKeys(schema.detectedNavKeys || []);
        setExtraCopyKeys(schema.extraCopyKeys || []);
        if (schema.theme) setSyncedTheme(schema.theme);
        if (schema.versionHash) setVersionHash(schema.versionHash);
      }
      setStatus(silent ? "Auto-Synced dari perubahan terbaru ✓" : "Siap diedit (Appearance & Schema Synced)");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Error memuat konten");
    }
  };

  useEffect(() => {
    loadContent();
  }, []);

  // Apply live CSS tokens from manuel_dito.dev/src/index.css onto CMS Editor
  useEffect(() => {
    const vars = nightPreview ? syncedTheme.dark : syncedTheme.light;
    const root = document.documentElement;
    Object.entries(vars).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });
  }, [syncedTheme, nightPreview]);

  // Auto-watch manuel_dito.dev for UI, CSS, or layout changes
  useEffect(() => {
    if (!autoSync) return;
    const checkChanges = async () => {
      if (saving) return;
      try {
        const res = await fetch("/api/schema", { cache: "no-store" });
        if (!res.ok) return;
        const schema = await res.json();
        if (schema.versionHash && versionHash && schema.versionHash !== versionHash) {
          await loadContent(true);
        }
      } catch {
        // ignore transient poll errors
      }
    };
    const timer = window.setInterval(checkChanges, 3000);
    window.addEventListener("focus", checkChanges);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", checkChanges);
    };
  }, [autoSync, versionHash, saving]);

  const handleSave = async () => {
    if (!content) return;
    setSaving(true);
    setStatus("Menyimpan ke portfolio...");
    try {
      const res = await fetch("/api/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(content),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan");
      setStatus("Tersimpan ke manuel_dito.dev ✓");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    if (!content) return;
    const blob = new Blob([JSON.stringify(content, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-content.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!content) {
    return (
      <div className="max-w-5xl mx-auto p-8 font-mono-ed text-xs">
        {status}
      </div>
    );
  }

  const updateMeta = (key: keyof PortfolioContentPayload["meta"], val: string) => {
    setContent({
      ...content,
      meta: { ...content.meta, [key]: val },
    });
  };

  const updateCopy = (key: string, val: string) => {
    setContent({
      ...content,
      copy: {
        ...content.copy,
        [lang]: { ...content.copy[lang], [key]: val },
      },
    });
  };

  const updateProject = (
    idx: number,
    field: keyof PortfolioProject,
    val: string
  ) => {
    const next = [...content.projects[lang]];
    next[idx] = { ...next[idx], [field]: val };
    setContent({
      ...content,
      projects: { ...content.projects, [lang]: next },
    });
  };

  const addProject = () => {
    const next = [
      ...content.projects[lang],
      {
        slug: `project-${Date.now()}`,
        kicker: `PROYEK // 0${content.projects[lang].length + 1}`,
        title: "New Project",
        subtitle: "Project Subtitle",
        desc: "Deskripsi singkat proyek...",
        year: "2026",
        stack: "Next.js, TypeScript",
        role: "Full-Stack Developer",
        category: categories[0]?.id || "kotlin",
        link: "https://github.com",
        sections: [
          {
            id: "proj-overview",
            heading: lang === "id" ? "01. Ringkasan" : "01. Overview",
            body: "Deskripsi lengkap studi kasus proyek...",
          },
          {
            id: "proj-outcome",
            heading: lang === "id" ? "02. Hasil & Pembelajaran" : "02. Outcome",
            body: "Hasil dan pembelajaran dari proyek ini...",
          },
        ],
      },
    ];
    setContent({ ...content, projects: { ...content.projects, [lang]: next } });
  };

  const updateProjectSection = (
    projIdx: number,
    secIdx: number,
    field: "heading" | "body",
    val: string
  ) => {
    const nextProjects = [...content.projects[lang]];
    const currentSecs = [...(nextProjects[projIdx].sections ?? [])];
    currentSecs[secIdx] = { ...currentSecs[secIdx], [field]: val };
    nextProjects[projIdx] = { ...nextProjects[projIdx], sections: currentSecs };
    setContent({
      ...content,
      projects: { ...content.projects, [lang]: nextProjects },
    });
  };

  const addProjectSection = (projIdx: number) => {
    const nextProjects = [...content.projects[lang]];
    const currentSecs = [...(nextProjects[projIdx].sections ?? [])];
    const num = String(currentSecs.length + 1).padStart(2, "0");
    currentSecs.push({
      id: `proj-sec-${Date.now()}`,
      heading: `${num}. ${lang === "id" ? "Bagian Baru" : "New Section"}`,
      body: lang === "id" ? "Tulis isi detail bagian ini..." : "Write details for this section...",
    });
    nextProjects[projIdx] = { ...nextProjects[projIdx], sections: currentSecs };
    setContent({
      ...content,
      projects: { ...content.projects, [lang]: nextProjects },
    });
  };

  const removeProjectSection = (projIdx: number, secIdx: number) => {
    const nextProjects = [...content.projects[lang]];
    const currentSecs = (nextProjects[projIdx].sections ?? []).filter(
      (_, i) => i !== secIdx
    );
    nextProjects[projIdx] = { ...nextProjects[projIdx], sections: currentSecs };
    setContent({
      ...content,
      projects: { ...content.projects, [lang]: nextProjects },
    });
  };

  const removeProject = (idx: number) => {
    const next = content.projects[lang].filter((_, i) => i !== idx);
    setContent({ ...content, projects: { ...content.projects, [lang]: next } });
  };

  const updateArticle = (
    idx: number,
    field: keyof EditorialArticle,
    val: string
  ) => {
    const next = [...content.articles[lang]];
    next[idx] = { ...next[idx], [field]: val };
    setContent({
      ...content,
      articles: { ...content.articles, [lang]: next },
    });
  };

  const updateArticleSection = (
    artIdx: number,
    secIdx: number,
    field: "heading" | "body" | "code",
    val: string
  ) => {
    const nextArts = [...content.articles[lang]];
    const nextSecs = [...nextArts[artIdx].sections];
    nextSecs[secIdx] = { ...nextSecs[secIdx], [field]: val };
    nextArts[artIdx] = { ...nextArts[artIdx], sections: nextSecs };
    setContent({
      ...content,
      articles: { ...content.articles, [lang]: nextArts },
    });
  };

  const updateCultureItem = (
    group: "things" | "films" | "songs",
    idx: number,
    field: keyof CultureItem,
    val: string
  ) => {
    const col = content.culture[lang];
    const nextList = [...col[group]];
    nextList[idx] = { ...nextList[idx], [field]: val };
    setContent({
      ...content,
      culture: {
        ...content.culture,
        [lang]: { ...col, [group]: nextList },
      },
    });
  };

  const addCultureItem = (group: "things" | "films" | "songs") => {
    const col = content.culture[lang];
    const newItem: CultureItem = {
      title: "Judul Baru",
      subtitle: group === "songs" ? "Nama Artis" : "Subjudul",
      meta: "2026",
      philosophy: "Tulis filosofi atau alasan menyukainya...",
      quote: "“Kutipan atau lirik yang paling mengena...”",
      note: "Catatan singkat...",
      ...(group === "songs" ? { duration: "03:30" } : {}),
    };
    setContent({
      ...content,
      culture: {
        ...content.culture,
        [lang]: { ...col, [group]: [...col[group], newItem] },
      },
    });
  };

  const removeCultureItem = (
    group: "things" | "films" | "songs",
    idx: number
  ) => {
    const col = content.culture[lang];
    const nextList = col[group].filter((_, i) => i !== idx);
    setContent({
      ...content,
      culture: {
        ...content.culture,
        [lang]: { ...col, [group]: nextList },
      },
    });
  };

  const updateQuote = (idx: number, field: "text" | "author", val: string) => {
    const next = [...content.quotes[lang]];
    next[idx] = { ...next[idx], [field]: val };
    setContent({ ...content, quotes: { ...content.quotes, [lang]: next } });
  };

  const c = content.copy[lang];
  const cul = content.culture[lang];

  const handleSyncCode = async (nextRegistry = registry, nextContent = content) => {
    if (!nextContent) return;
    setSaving(true);
    setStatus("Sinkronisasi kode & skema ke manuel_dito.dev...");
    try {
      const res = await fetch("/api/sync-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registry: nextRegistry,
          customSections: nextContent.customSections,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal sync kode");
      await loadContent();
      setStatus("Kode & CMS Schema berhasil disinkronkan ✓");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Gagal sync kode");
    } finally {
      setSaving(false);
    }
  };

  const handleAddMenuSection = () => {
    if (!content || !newMenuId.trim() || !newMenuLabel.trim()) return;
    const cleanSlug = newMenuId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-");
    const secId = cleanSlug.startsWith("sec-") ? cleanSlug : `sec-${cleanSlug}`;
    const camel = cleanSlug
      .replace(/^sec-/, "")
      .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    const navKey = `nav${camel.charAt(0).toUpperCase()}${camel.slice(1)}`;

    if (registry.some((r) => r.id === secId)) {
      setStatus(`Section ${secId} sudah ada.`);
      return;
    }

    const nextRegistry = [...registry, { id: secId, navKey, enabled: true }];
    const existingCustom = content.customSections ?? { id: {}, en: {} };
    const nextContent: PortfolioContentPayload = {
      ...content,
      copy: {
        id: { ...content.copy.id, [navKey]: newMenuLabel.trim() },
        en: { ...content.copy.en, [navKey]: newMenuLabel.trim() },
      },
      customSections: {
        id: {
          ...existingCustom.id,
          [secId]: {
            kicker: `BAGIAN // ${cleanSlug.toUpperCase()}`,
            title: newMenuLabel.trim(),
            hint: "BAGIAN KUSTOM",
            body: "Tulis konten untuk section baru ini di CMS Editor.",
          },
        },
        en: {
          ...existingCustom.en,
          [secId]: {
            kicker: `SECTION // ${cleanSlug.toUpperCase()}`,
            title: newMenuLabel.trim(),
            hint: "CUSTOM SECTION",
            body: "Write content for this new section in the CMS Editor.",
          },
        },
      },
    };

    setRegistry(nextRegistry);
    setContent(nextContent);
    setNewMenuId("");
    setNewMenuLabel("");
    handleSyncCode(nextRegistry, nextContent);
  };

  const toggleRegistryItem = (idx: number) => {
    const next = [...registry];
    next[idx] = { ...next[idx], enabled: !next[idx].enabled };
    setRegistry(next);
  };

  const removeRegistryItem = (idx: number) => {
    const item = registry[idx];
    if (BUILTIN_SECTION_IDS.has(item.id)) return;
    setRegistry(registry.filter((_, i) => i !== idx));
  };

  // Build adaptive tabs directly from live sectionRegistry.json
  const dynamicSectionTabs: { key: TabKey; label: string; disabled?: boolean }[] =
    registry.length > 0
      ? registry.map((entry) => {
          const mappedTab =
            SECTION_TO_TAB[entry.id] ?? (`custom:${entry.id}` as TabKey);
          const rawLabel = c[entry.navKey] || entry.id;
          return {
            key: mappedTab,
            label: entry.enabled ? rawLabel : `${rawLabel} [HIDDEN]`,
            disabled: !entry.enabled,
          };
        })
      : [
          { key: "about", label: "About & Dossier" },
          { key: "projects", label: "Projects" },
          { key: "journal", label: "Journal" },
          { key: "skills", label: "Skills" },
          { key: "love", label: "Things I Love, Films & Songs" },
          { key: "quotes_footer", label: "10 Quotes, CV & Footer" },
        ];

  const categories = content.projectCategories ?? [
    { id: "kotlin", labelId: "KOTLIN / MOBILE", labelEn: "KOTLIN / MOBILE" },
    { id: "python", labelId: "PYTHON / ML", labelEn: "PYTHON / ML" },
  ];

  const handleAddCategory = () => {
    const cleanId = newCatId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-");
    if (!cleanId || !newCatLabelId.trim()) return;
    if (categories.some((cat) => cat.id === cleanId)) {
      setStatus(`Kategori "${cleanId}" sudah ada.`);
      return;
    }
    const nextCats = [
      ...categories,
      {
        id: cleanId,
        labelId: newCatLabelId.trim().toUpperCase(),
        labelEn: (newCatLabelEn.trim() || newCatLabelId.trim()).toUpperCase(),
      },
    ];
    setContent({ ...content, projectCategories: nextCats });
    setNewCatId("");
    setNewCatLabelId("");
    setNewCatLabelEn("");
    setStatus(`Kategori "${cleanId}" ditambahkan. Klik SAVE CHANGES untuk simpan.`);
  };

  const handleRemoveCategory = (catId: string) => {
    setContent({
      ...content,
      projectCategories: categories.filter((c) => c.id !== catId),
    });
  };

  const handleUploadCv = async () => {
    if (!content || !cvFile) return;
    setUploadingCv(true);
    setStatus("Mengunggah file CV (.pdf) ke manuel_dito.dev/public...");
    try {
      const fd = new FormData();
      fd.append("file", cvFile);
      if (content.meta.cvDownloadName) {
        fd.append("downloadName", content.meta.cvDownloadName);
      }
      const res = await fetch("/api/upload-cv", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal upload CV");
      setCvFile(null);
      await loadContent(false);
      setStatus(`CV berhasil diganti (${json.cvDownloadName}) ✓`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Gagal upload CV");
    } finally {
      setUploadingCv(false);
    }
  };

  const tabs: { key: TabKey; label: string; disabled?: boolean }[] = [
    { key: "navbar", label: "00 / Navbar & Title" },
    ...dynamicSectionTabs,
    { key: "categories", label: "+ Add Kategori" },
    { key: "automation", label: "⚙ Automation & Schema Sync" },
  ];

  const activeThemeVars = nightPreview ? syncedTheme.dark : syncedTheme.light;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      {/* Top Masthead */}
      <header className="border-t-2 border-b border-[var(--rule)] py-3 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono-ed text-[11px] uppercase tracking-wider text-[var(--accent)] block">
            CUSTOM PORTO // CONTENT STUDIO
          </span>
          <h1 className="font-serif-ed text-3xl leading-none">
            Portfolio Content Editor
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-[var(--rule)]">
            <button
              type="button"
              onClick={() => setLang("id")}
              className={`font-mono-ed text-xs px-3 py-1.5 ${
                lang === "id" ? "bg-[var(--ink)] text-[var(--bg)]" : ""
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`font-mono-ed text-xs px-3 py-1.5 ${
                lang === "en" ? "bg-[var(--ink)] text-[var(--bg)]" : ""
              }`}
            >
              EN
            </button>
          </div>
          <button
            type="button"
            onClick={() => setAutoSync((p) => !p)}
            className={`font-mono-ed text-xs border border-[var(--rule)] px-3 py-1.5 ${
              autoSync ? "bg-[var(--ink)] text-[var(--bg)]" : ""
            }`}
          >
            AUTO-SYNC: {autoSync ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => setNightPreview((p) => !p)}
            className={`font-mono-ed text-xs border border-[var(--rule)] px-3 py-1.5 ${
              nightPreview ? "bg-[var(--ink)] text-[var(--bg)]" : ""
            }`}
          >
            THEME: {nightPreview ? "DARK" : "LIGHT"}
          </button>
          <button
            type="button"
            onClick={() => loadContent(false)}
            className="font-mono-ed text-xs border border-[var(--rule)] px-3 py-1.5 hover:bg-[var(--ink)] hover:text-[var(--bg)]"
          >
            RELOAD
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="font-mono-ed text-xs border border-[var(--rule)] px-3 py-1.5 hover:bg-[var(--ink)] hover:text-[var(--bg)]"
          >
            EXPORT JSON
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="font-mono-ed text-xs bg-[var(--ink)] text-[var(--bg)] px-4 py-1.5 hover:bg-[var(--accent)] disabled:opacity-50"
          >
            {saving ? "SAVING..." : "SAVE CHANGES"}
          </button>
        </div>
      </header>

      {/* Status Bar + Live Appearance Mirror Swatches */}
      <div className="border-b border-[var(--rule-soft)] py-2 flex flex-wrap justify-between items-center gap-2 text-xs font-mono-ed text-[var(--muted)]">
        <span>STATUS: {status}</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            MIRRORED PALETTE:
            {["--bg", "--ink", "--accent", "--surface"].map((token) => (
              <span
                key={token}
                title={`${token}: ${activeThemeVars[token] || "default"}`}
                className="inline-block w-3.5 h-3.5 border border-[var(--rule)]"
                style={{ background: activeThemeVars[token] || `var(${token})` }}
              />
            ))}
          </span>
          <span className="truncate max-w-xs hidden sm:inline">
            TARGET: {targetPath}
          </span>
        </div>
      </div>

      {/* Section Tabs (Adapted from Live sectionRegistry.json) */}
      <nav className="flex gap-1 overflow-x-auto py-3 border-b border-[var(--rule)] mb-6">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`font-mono-ed text-xs whitespace-nowrap px-3 py-1.5 border ${
              tab === item.key
                ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                : item.disabled
                ? "border-dashed border-[var(--rule-soft)] opacity-50"
                : "border-transparent hover:border-[var(--rule-soft)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* TAB 1: NAVBAR, BRAND & TITLES */}
      {tab === "navbar" && (
        <section className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
              <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
                Website &lt;title&gt;, Brand &amp; Masthead
              </h2>
              <Field
                label="Website Tab Title (<title>)"
                value={content.meta.siteTitle || ""}
                onChange={(v) => updateMeta("siteTitle", v)}
              />
              <TextArea
                label="Website Meta Description"
                value={content.meta.siteDescription || ""}
                onChange={(v) => updateMeta("siteDescription", v)}
              />
              <Field label="Brand Name" value={content.meta.brandName} onChange={(v) => updateMeta("brandName", v)} />
              <Field label="Edition Label" value={content.meta.editionLabel} onChange={(v) => updateMeta("editionLabel", v)} />
              <Field label="Status Work Badge" value={c.statusWork} onChange={(v) => updateCopy("statusWork", v)} />
              <Field label="Location Badge" value={c.locationBadge} onChange={(v) => updateCopy("locationBadge", v)} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Show All Button" value={c.btnShowAll} onChange={(v) => updateCopy("btnShowAll", v)} />
                <Field label="Theme Toggle Button" value={c.btnInvert} onChange={(v) => updateCopy("btnInvert", v)} />
              </div>
            </div>

            <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
              <div className="flex justify-between items-center border-b border-[var(--rule-soft)] pb-2">
                <h2 className="font-serif-ed text-2xl">
                  Navbar Menu &amp; Visibilitas ({lang.toUpperCase()})
                </h2>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSyncCode()}
                  className="font-mono-ed text-[10px] border border-[var(--rule)] px-2.5 py-1 hover:bg-[var(--ink)] hover:text-[var(--bg)]"
                >
                  SYNC NAVBAR
                </button>
              </div>
              {(detectedNavKeys.length > 0
                ? detectedNavKeys
                : Object.keys(c).filter((k) => k.startsWith("nav"))
              ).map((navKey) => {
                const regIdx = registry.findIndex((r) => r.navKey === navKey);
                const regItem = regIdx >= 0 ? registry[regIdx] : null;
                return (
                  <div key={navKey} className="flex items-end gap-2">
                    <div className="flex-1">
                      <Field
                        label={navKey}
                        value={c[navKey] || ""}
                        onChange={(v) => updateCopy(navKey, v)}
                      />
                    </div>
                    {regItem && (
                      <button
                        type="button"
                        onClick={() => toggleRegistryItem(regIdx)}
                        className={`font-mono-ed text-[10px] px-2.5 py-2 border ${
                          regItem.enabled
                            ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                            : "border-[var(--rule-soft)] text-[var(--muted)]"
                        }`}
                      >
                        {regItem.enabled ? "SHOW" : "HIDE"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
            <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
              All Section Titles ({lang.toUpperCase()})
            </h2>
            <div className="grid md:grid-cols-3 gap-4">
              <Field label="01 / About Title" value={c.sec1Title || ""} onChange={(v) => updateCopy("sec1Title", v)} />
              <Field label="02 / Projects Title" value={c.sec2Title || ""} onChange={(v) => updateCopy("sec2Title", v)} />
              <Field label="03 / Journal Title" value={c.sec3Title || ""} onChange={(v) => updateCopy("sec3Title", v)} />
              <Field label="04 / Skills Title" value={c.sec4Title || ""} onChange={(v) => updateCopy("sec4Title", v)} />
              <Field
                label="05 / Things I Love Title"
                value={cul.sectionTitle || "Things I Love"}
                onChange={(v) =>
                  setContent({
                    ...content,
                    culture: {
                      ...content.culture,
                      [lang]: { ...cul, sectionTitle: v },
                    },
                  })
                }
              />
              <Field label="06 / CV & Contact Title" value={c.sec5Title || ""} onChange={(v) => updateCopy("sec5Title", v)} />
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: ABOUT & DOSSIER */}
      {tab === "about" && (
        <section className="grid md:grid-cols-2 gap-6">
          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
            <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
              Hero &amp; Intro ({lang.toUpperCase()})
            </h2>
            <Field label="Section Kicker" value={c.sec1Kicker} onChange={(v) => updateCopy("sec1Kicker", v)} />
            <Field label="Section Title" value={c.sec1Title} onChange={(v) => updateCopy("sec1Title", v)} />
            <Field label="Headline (Before Italic)" value={c.heroHeadlineBefore} onChange={(v) => updateCopy("heroHeadlineBefore", v)} />
            <Field label="Headline (Italic Accent)" value={c.heroHeadlineEm} onChange={(v) => updateCopy("heroHeadlineEm", v)} />
            <Field label="Headline (After Italic)" value={c.heroHeadlineAfter} onChange={(v) => updateCopy("heroHeadlineAfter", v)} />
            <TextArea label="Intro / Pull Quote" value={c.heroQuote} onChange={(v) => updateCopy("heroQuote", v)} />
          </div>

          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
            <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
              Dossier Card &amp; CTAs
            </h2>
            <Field label="Role Value" value={c.dossierRoleVal} onChange={(v) => updateCopy("dossierRoleVal", v)} />
            <Field label="Core Stack Value" value={c.dossierStackVal} onChange={(v) => updateCopy("dossierStackVal", v)} />
            <Field label="Location Value" value={c.dossierLocVal} onChange={(v) => updateCopy("dossierLocVal", v)} />
            <Field label="Email (Global)" value={content.meta.email} onChange={(v) => updateMeta("email", v)} />
            <Field label="Primary CTA" value={c.ctaProjects} onChange={(v) => updateCopy("ctaProjects", v)} />
            <Field label="Secondary CTA" value={c.ctaCv} onChange={(v) => updateCopy("ctaCv", v)} />
          </div>
        </section>
      )}

      {/* TAB 3: PROJECTS */}
      {tab === "projects" && (
        <section className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="font-serif-ed text-2xl">
              Projects ({lang.toUpperCase()})
            </h2>
            <button
              type="button"
              onClick={addProject}
              className="font-mono-ed text-xs bg-[var(--ink)] text-[var(--bg)] px-3 py-1.5"
            >
              + ADD PROJECT
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-5">
            {content.projects[lang].map((proj, idx) => (
              <div key={proj.slug + idx} className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-3">
                <div className="flex justify-between items-center border-b border-[var(--rule-soft)] pb-2">
                  <span className="font-mono-ed text-xs text-[var(--accent)]">
                    PROJECT #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeProject(idx)}
                    className="font-mono-ed text-xs text-red-700 hover:underline"
                  >
                    DELETE
                  </button>
                </div>
                <Field label="Title" value={proj.title} onChange={(v) => updateProject(idx, "title", v)} />
                <Field label="Subtitle" value={proj.subtitle} onChange={(v) => updateProject(idx, "subtitle", v)} />
                <TextArea label="Description" value={proj.desc} onChange={(v) => updateProject(idx, "desc", v)} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Year" value={proj.year} onChange={(v) => updateProject(idx, "year", v)} />
                  <div>
                    <label className="font-mono-ed text-[10px] uppercase tracking-wider text-[var(--muted)] block mb-1">
                      Category
                    </label>
                    <select
                      value={proj.category}
                      onChange={(e) => updateProject(idx, "category", e.target.value)}
                      className="w-full border border-[var(--rule)] bg-[var(--bg)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {lang === "id" ? cat.labelId : cat.labelEn} ({cat.id})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <Field label="Tech Stack" value={proj.stack} onChange={(v) => updateProject(idx, "stack", v)} />
                <Field label="Role" value={proj.role} onChange={(v) => updateProject(idx, "role", v)} />
                <Field label="Repository Link" value={proj.link} onChange={(v) => updateProject(idx, "link", v)} />

                {/* Editable Daftar Isi & Case Study Sections */}
                <div className="pt-3 mt-2 border-t border-[var(--rule-soft)] space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-mono-ed text-[11px] text-[var(--accent)]">
                      DAFTAR ISI &amp; CASE STUDY ({(proj.sections ?? []).length})
                    </span>
                    <button
                      type="button"
                      onClick={() => addProjectSection(idx)}
                      className="font-mono-ed text-[10px] border border-[var(--rule)] px-2 py-0.5 hover:bg-[var(--ink)] hover:text-[var(--bg)]"
                    >
                      + SECTION
                    </button>
                  </div>
                  {(proj.sections ?? []).map((sec, sIdx) => (
                    <div
                      key={sec.id + sIdx}
                      className="border border-[var(--rule-soft)] bg-[var(--bg)] p-2.5 space-y-2"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-mono-ed text-[10px] text-[var(--muted)]">
                          TOC #{sIdx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeProjectSection(idx, sIdx)}
                          className="font-mono-ed text-[10px] text-red-700 hover:underline"
                        >
                          REMOVE
                        </button>
                      </div>
                      <Field
                        label="Heading (Daftar Isi)"
                        value={sec.heading}
                        onChange={(v) => updateProjectSection(idx, sIdx, "heading", v)}
                      />
                      <TextArea
                        label="Isi / Body"
                        value={sec.body}
                        onChange={(v) => updateProjectSection(idx, sIdx, "body", v)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB: + ADD KATEGORI */}
      {tab === "categories" && (
        <section className="grid md:grid-cols-2 gap-6">
          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
            <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
              + Tambah Kategori Proyek
            </h2>
            <Field
              label="Category Slug / ID (contoh: web, golang, ai)"
              value={newCatId}
              onChange={setNewCatId}
            />
            <Field
              label="Label Bahasa Indonesia (contoh: WEB / NEXT.JS)"
              value={newCatLabelId}
              onChange={setNewCatLabelId}
            />
            <Field
              label="Label English (opsional, contoh: WEB / NEXT.JS)"
              value={newCatLabelEn}
              onChange={setNewCatLabelEn}
            />
            <button
              type="button"
              onClick={handleAddCategory}
              className="font-mono-ed text-xs bg-[var(--ink)] text-[var(--bg)] px-4 py-2 hover:bg-[var(--accent)]"
            >
              + ADD CATEGORY
            </button>
          </div>

          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-3">
            <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
              Daftar Kategori Aktif ({categories.length})
            </h2>
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between border border-[var(--rule-soft)] bg-[var(--bg)] px-3 py-2.5 text-xs"
              >
                <div>
                  <strong className="font-mono-ed">{cat.id}</strong>
                  <div className="text-[var(--muted)] mt-0.5">
                    ID: {cat.labelId} &nbsp;|&nbsp; EN: {cat.labelEn}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveCategory(cat.id)}
                  className="font-mono-ed text-red-700 hover:underline"
                >
                  DELETE
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: JOURNAL */}
      {tab === "journal" && (
        <section className="space-y-6">
          <h2 className="font-serif-ed text-2xl">
            Journal Articles ({lang.toUpperCase()})
          </h2>
          {content.articles[lang].map((art, aIdx) => (
            <div key={aIdx} className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
              <div className="font-mono-ed text-xs text-[var(--accent)]">
                ARTICLE #{aIdx + 1}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <Field label="Meta" value={art.meta} onChange={(v) => updateArticle(aIdx, "meta", v)} />
                <Field label="Title" value={art.title} onChange={(v) => updateArticle(aIdx, "title", v)} />
              </div>
              <TextArea label="Summary" value={art.summary} onChange={(v) => updateArticle(aIdx, "summary", v)} />
              <div className="space-y-3 pt-2 border-t border-[var(--rule-soft)]">
                <span className="font-mono-ed text-xs block">SECTIONS &amp; TOC</span>
                {art.sections.map((sec, sIdx) => (
                  <div key={sec.id} className="border border-[var(--rule-soft)] p-3 bg-[var(--bg)] space-y-2">
                    <Field label={`Heading ${sIdx + 1}`} value={sec.heading} onChange={(v) => updateArticleSection(aIdx, sIdx, "heading", v)} />
                    <TextArea label="Body" value={sec.body} onChange={(v) => updateArticleSection(aIdx, sIdx, "body", v)} />
                    {sec.code !== undefined && (
                      <TextArea label="Code Snippet (Optional)" value={sec.code || ""} onChange={(v) => updateArticleSection(aIdx, sIdx, "code", v)} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* TAB 5: SKILLS */}
      {tab === "skills" && (
        <section className="grid md:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
              <span className="font-mono-ed text-xs text-[var(--accent)]">
                COLUMN 0{i + 1}
              </span>
              <Field
                label="Column Title"
                value={c[`cap${i}Title`]}
                onChange={(v) => updateCopy(`cap${i}Title`, v)}
              />
              <TextArea
                label="Narrative Paragraph"
                value={c[`cap${i}Body`]}
                onChange={(v) => updateCopy(`cap${i}Body`, v)}
              />
            </div>
          ))}
        </section>
      )}

      {/* TAB 6: THINGS I LOVE, FILMS & SONGS */}
      {tab === "love" && (
        <section className="space-y-8">
          {(["things", "films", "songs"] as const).map((group) => (
            <div key={group} className="space-y-4">
              <div className="flex justify-between items-center border-b border-[var(--rule)] pb-2">
                <h2 className="font-serif-ed text-2xl capitalize">
                  {group === "things"
                    ? cul.c1Title
                    : group === "films"
                    ? cul.c2Title
                    : cul.c3Title}{" "}
                  ({lang.toUpperCase()})
                </h2>
                <button
                  type="button"
                  onClick={() => addCultureItem(group)}
                  className="font-mono-ed text-xs bg-[var(--ink)] text-[var(--bg)] px-3 py-1"
                >
                  + ADD ITEM
                </button>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                {cul[group].map((item, idx) => (
                  <div key={idx} className="border border-[var(--rule)] p-4 bg-[var(--surface)] space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="font-mono-ed text-xs text-[var(--accent)]">
                        #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeCultureItem(group, idx)}
                        className="font-mono-ed text-xs text-red-700 hover:underline"
                      >
                        DELETE
                      </button>
                    </div>
                    <Field label="Title" value={item.title} onChange={(v) => updateCultureItem(group, idx, "title", v)} />
                    <Field label={group === "songs" ? "Artist" : "Subtitle"} value={item.subtitle} onChange={(v) => updateCultureItem(group, idx, "subtitle", v)} />
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Meta" value={item.meta} onChange={(v) => updateCultureItem(group, idx, "meta", v)} />
                      {group === "songs" && (
                        <Field label="Duration" value={item.duration || ""} onChange={(v) => updateCultureItem(group, idx, "duration", v)} />
                      )}
                    </div>
                    <TextArea label="Philosophy / Review" value={item.philosophy} onChange={(v) => updateCultureItem(group, idx, "philosophy", v)} />
                    <TextArea label={group === "songs" ? "Lyrics That Hit Hardest" : "Quote"} value={item.quote} onChange={(v) => updateCultureItem(group, idx, "quote", v)} />
                    <Field label="Short Note" value={item.note} onChange={(v) => updateCultureItem(group, idx, "note", v)} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* TAB 7: 10 QUOTES, CV & FOOTER */}
      {tab === "quotes_footer" && (
        <section className="space-y-8">
          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
            <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
              Dynamic CV / Resume PDF Upload
            </h2>
            <div className="grid md:grid-cols-2 gap-4 items-end">
              <div className="space-y-2">
                <div className="text-xs font-mono-ed text-[var(--muted)]">
                  FILE AKTIF: <strong>{content.meta.cvFileName || "resume_full_stack_emmanuel_dito.pdf"}</strong>
                </div>
                <div className="text-xs font-mono-ed text-[var(--muted)]">
                  UPDATE TERAKHIR: {content.meta.cvUpdatedAt || "—"}
                </div>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => setCvFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs border border-[var(--rule)] bg-[var(--bg)] p-2"
                />
              </div>
              <div className="space-y-3">
                <Field
                  label="Nama File Saat Diunduh Pengunjung"
                  value={content.meta.cvDownloadName || ""}
                  onChange={(v) => updateMeta("cvDownloadName", v)}
                />
                <button
                  type="button"
                  disabled={!cvFile || uploadingCv}
                  onClick={handleUploadCv}
                  className="font-mono-ed text-xs bg-[var(--ink)] text-[var(--bg)] px-4 py-2 hover:bg-[var(--accent)] disabled:opacity-50"
                >
                  {uploadingCv ? "UPLOADING..." : "UPLOAD & REPLACE CV PDF"}
                </button>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
              <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
                Footer &amp; Social Links
              </h2>
              <TextArea label="Footer Tagline" value={c.footerTagline} onChange={(v) => updateCopy("footerTagline", v)} />
              <Field label="Footer Copyright" value={c.footerCopy} onChange={(v) => updateCopy("footerCopy", v)} />
              <Field label="GitHub (Global)" value={content.meta.github} onChange={(v) => updateMeta("github", v)} />
              <Field label="LinkedIn (Global)" value={content.meta.linkedin} onChange={(v) => updateMeta("linkedin", v)} />
            </div>

            <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-3 max-h-[520px] overflow-y-auto">
              <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
                10 Kata-Kata Mutiara ({lang.toUpperCase()})
              </h2>
              {content.quotes[lang].map((q, idx) => (
                <div key={idx} className="border border-[var(--rule-soft)] p-3 bg-[var(--bg)] space-y-2">
                  <Field label={`Quote #${idx + 1}`} value={q.text} onChange={(v) => updateQuote(idx, "text", v)} />
                  <Field label="Author" value={q.author} onChange={(v) => updateQuote(idx, "author", v)} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 8: AUTOMATION & SCHEMA SYNC */}
      {tab === "automation" && (
        <section className="space-y-8">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
              <div className="flex justify-between items-center border-b border-[var(--rule-soft)] pb-2">
                <h2 className="font-serif-ed text-2xl">
                  Menu &amp; Section Registry
                </h2>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSyncCode()}
                  className="font-mono-ed text-xs bg-[var(--ink)] text-[var(--bg)] px-3 py-1.5 hover:bg-[var(--accent)]"
                >
                  SYNC CODE &amp; SCHEMA
                </button>
              </div>
              <p className="text-xs text-[var(--muted)]">
                Aktif/nonaktifkan menu atau tambah section baru. Klik SYNC CODE &amp; SCHEMA untuk otomatis memperbarui <code>sectionRegistry.json</code>, tipe <code>SectionId</code> di <code>entities.ts</code>, dan field di CMS.
              </p>
              <div className="space-y-2">
                {registry.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between border border-[var(--rule-soft)] bg-[var(--bg)] px-3 py-2 text-xs"
                  >
                    <div>
                      <strong className="font-mono-ed">{item.id}</strong>{" "}
                      <span className="text-[var(--muted)]">({item.navKey})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleRegistryItem(idx)}
                        className={`font-mono-ed px-2 py-0.5 border ${
                          item.enabled
                            ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                            : "border-[var(--rule-soft)] text-[var(--muted)]"
                        }`}
                      >
                        {item.enabled ? "ENABLED" : "HIDDEN"}
                      </button>
                      {!BUILTIN_SECTION_IDS.has(item.id) && (
                        <button
                          type="button"
                          onClick={() => removeRegistryItem(idx)}
                          className="font-mono-ed text-red-700 hover:underline"
                        >
                          REMOVE
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
              <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
                + Tambah Menu &amp; Section Baru (Otomatis)
              </h2>
              <Field
                label="Section Slug / ID (contoh: awards, services)"
                value={newMenuId}
                onChange={setNewMenuId}
              />
              <Field
                label="Label Menu Navbar (contoh: 07 / AWARDS)"
                value={newMenuLabel}
                onChange={setNewMenuLabel}
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleAddMenuSection}
                className="font-mono-ed text-xs bg-[var(--ink)] text-[var(--bg)] px-4 py-2 hover:bg-[var(--accent)]"
              >
                + CREATE SECTION &amp; SYNC CODE
              </button>

              {extraCopyKeys.length > 0 && (
                <div className="pt-4 border-t border-[var(--rule-soft)] space-y-3">
                  <span className="font-mono-ed text-xs text-[var(--accent)] block">
                    AUTO-DETECTED EXTRA FIELDS ({lang.toUpperCase()})
                  </span>
                  {extraCopyKeys.map((k) => (
                    <Field
                      key={k}
                      label={k}
                      value={c[k] || ""}
                      onChange={(v) => updateCopy(k, v)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {content.customSections &&
            Object.keys(content.customSections[lang] || {}).length > 0 && (
              <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
                <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
                  Custom Sections Content ({lang.toUpperCase()})
                </h2>
                <div className="grid md:grid-cols-2 gap-4">
                  {Object.entries(content.customSections[lang]).map(
                    ([secId, secData]) => (
                      <div
                        key={secId}
                        className="border border-[var(--rule-soft)] p-4 bg-[var(--bg)] space-y-3"
                      >
                        <span className="font-mono-ed text-xs text-[var(--accent)]">
                          {secId}
                        </span>
                        <Field
                          label="Kicker"
                          value={secData.kicker}
                          onChange={(v) =>
                            setContent({
                              ...content,
                              customSections: {
                                ...content.customSections!,
                                [lang]: {
                                  ...content.customSections![lang],
                                  [secId]: { ...secData, kicker: v },
                                },
                              },
                            })
                          }
                        />
                        <Field
                          label="Title"
                          value={secData.title}
                          onChange={(v) =>
                            setContent({
                              ...content,
                              customSections: {
                                ...content.customSections!,
                                [lang]: {
                                  ...content.customSections![lang],
                                  [secId]: { ...secData, title: v },
                                },
                              },
                            })
                          }
                        />
                        <TextArea
                          label="Body"
                          value={secData.body}
                          onChange={(v) =>
                            setContent({
                              ...content,
                              customSections: {
                                ...content.customSections!,
                                [lang]: {
                                  ...content.customSections![lang],
                                  [secId]: { ...secData, body: v },
                                },
                              },
                            })
                          }
                        />
                      </div>
                    )
                  )}
                </div>
              </div>
            )}
        </section>
      )}
      {/* DYNAMIC CUSTOM SECTION TAB */}
      {tab.startsWith("custom:") && content.customSections && (
        <section className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
          {(() => {
            const secId = tab.replace("custom:", "");
            const secData = content.customSections?.[lang]?.[secId];
            if (!secData) {
              return (
                <p className="text-xs font-mono-ed text-[var(--muted)]">
                  Belum ada data kustom untuk {secId} ({lang.toUpperCase()}).
                </p>
              );
            }
            return (
              <>
                <h2 className="font-serif-ed text-2xl border-b border-[var(--rule-soft)] pb-2">
                  Custom Section: {secId} ({lang.toUpperCase()})
                </h2>
                <Field
                  label="Kicker"
                  value={secData.kicker}
                  onChange={(v) =>
                    setContent({
                      ...content,
                      customSections: {
                        ...content.customSections!,
                        [lang]: {
                          ...content.customSections![lang],
                          [secId]: { ...secData, kicker: v },
                        },
                      },
                    })
                  }
                />
                <Field
                  label="Title"
                  value={secData.title}
                  onChange={(v) =>
                    setContent({
                      ...content,
                      customSections: {
                        ...content.customSections!,
                        [lang]: {
                          ...content.customSections![lang],
                          [secId]: { ...secData, title: v },
                        },
                      },
                    })
                  }
                />
                <TextArea
                  label="Body"
                  value={secData.body}
                  onChange={(v) =>
                    setContent({
                      ...content,
                      customSections: {
                        ...content.customSections!,
                        [lang]: {
                          ...content.customSections![lang],
                          [secId]: { ...secData, body: v },
                        },
                      },
                    })
                  }
                />
              </>
            );
          })()}
        </section>
      )}

      {/* Mobile Sticky Bottom Save Bar */}
      <div className="md:hidden sticky bottom-0 left-0 right-0 z-30 mt-6 border-t border-[var(--rule)] bg-[var(--bg)] py-3 flex items-center justify-between gap-3">
        <span className="font-mono-ed text-[10px] text-[var(--muted)]">
          PALETTE SYNCED ✓
        </span>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="font-mono-ed text-xs bg-[var(--ink)] text-[var(--bg)] px-4 py-2 hover:bg-[var(--accent)] disabled:opacity-50"
        >
          {saving ? "SAVING..." : "SAVE CHANGES"}
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="font-mono-ed text-[10px] uppercase tracking-wider text-[var(--muted)] block mb-1">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-[var(--rule)] bg-[var(--bg)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
      />
    </div>
  );
}

function TextArea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="font-mono-ed text-[10px] uppercase tracking-wider text-[var(--muted)] block mb-1">
        {label}
      </label>
      <textarea
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-[var(--rule)] bg-[var(--bg)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
      />
    </div>
  );
}
