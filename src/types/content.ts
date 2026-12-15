export type Lang = "id" | "en";

export interface ExperienceItem {
  role: string;
  company: string;
  period: string;
  description: string;
  color: string;
  techStack?: string[];
}

export interface PortfolioMeta {
  siteTitle?: string;
  siteDescription?: string;
  brandName: string;
  editionLabel: string;
  email: string;
  github: string;
  linkedin: string;
  cvFileName?: string;
  cvDownloadName?: string;
  cvUpdatedAt?: string;
  experiences: ExperienceItem[];
}

export interface ProjectCategory {
  id: string;
  labelId: string;
  labelEn: string;
}

export interface ProjectCaseSection {
  id: string;
  heading: string;
  body: string;
}

export interface PortfolioProject {
  slug: string;
  kicker: string;
  title: string;
  subtitle: string;
  desc: string;
  year: string;
  stack: string;
  role: string;
  category: string;
  link: string;
  sections?: ProjectCaseSection[];
}

export interface ArticleSection {
  id: string;
  heading: string;
  body: string;
  code?: string;
}

export interface EditorialArticle {
  meta: string;
  title: string;
  summary: string;
  sections: ArticleSection[];
}

export interface EditorialQuote {
  text: string;
  author: string;
}

export interface CultureItem {
  title: string;
  subtitle: string;
  meta: string;
  philosophy: string;
  quote: string;
  note: string;
  duration?: string;
}

export interface CultureCollection {
  sectionTitle?: string;
  kicker: string;
  c1Title: string;
  c2Title: string;
  c3Title: string;
  hint: string;
  filmNote: string;
  boxSong: string;
  boxFilm: string;
  boxThing: string;
  things: CultureItem[];
  films: CultureItem[];
  songs: CultureItem[];
}

export interface CustomSectionContent {
  kicker: string;
  title: string;
  hint: string;
  body: string;
}

export interface RegistryEntry {
  id: string;
  navKey: string;
  enabled: boolean;
}

export interface PortfolioContentPayload {
  meta: PortfolioMeta;
  copy: Record<Lang, Record<string, string>>;
  projects: Record<Lang, PortfolioProject[]>;
  articles: Record<Lang, EditorialArticle[]>;
  quotes: Record<Lang, EditorialQuote[]>;
  culture: Record<Lang, CultureCollection>;
  projectCategories?: ProjectCategory[];
  customSections?: Record<Lang, Record<string, CustomSectionContent>>;
}
