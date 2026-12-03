export type LatexTemplateId = 'jake' | 'academic' | 'minimal' | 'twocol';

export interface LatexTemplateMeta {
  id: LatexTemplateId;
  name: string;
  tagline: string;
  bestFor: string;
}

export const LATEX_TEMPLATES: LatexTemplateMeta[] = [
  {
    id: 'jake',
    name: "Jake's Resume (ATS)",
    tagline: 'Single-column serif layout with small-caps ruled sections and tight margins.',
    bestFor: 'Software engineering, product, internships, strict ATS',
  },
  {
    id: 'academic',
    name: 'Academic CV',
    tagline: 'Education-first scholarly curriculum vitae with structured publications.',
    bestFor: 'Research, PhD applications, fellowships, teaching',
  },
  {
    id: 'minimal',
    name: 'Modern Minimal',
    tagline: 'Clean sans-serif hierarchy with an accent rule and generous breathing room.',
    bestFor: 'Design, data, product, general applications',
  },
  {
    id: 'twocol',
    name: 'Two-Column Executive',
    tagline: 'Side-by-side minipage columns separating skills & credentials from experience.',
    bestFor: 'Senior engineering, tech leads, dense one-page CVs',
  },
];

export const DEFAULT_LATEX_TEMPLATE: LatexTemplateId = 'jake';

export function resolveLatexTemplate(id: string | null | undefined): LatexTemplateId {
  const found = LATEX_TEMPLATES.find((t) => t.id === id);
  return found ? found.id : DEFAULT_LATEX_TEMPLATE;
}

export interface LatexDiagnostic {
  severity: 'error' | 'warning';
  line: number;
  message: string;
}

export interface LatexPreambleConfig {
  paper: 'a4' | 'letter';
  basePt: number;
  fontFamily: 'serif' | 'sans' | 'mono';
  marginsMm: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  accentHex: string;
  title: string;
}

export interface LatexCompileResult {
  html: string;
  title: string;
  preamble: LatexPreambleConfig;
  diagnostics: LatexDiagnostic[];
  compileTimeMs: number;
}

export interface LatexSnippet {
  id: string;
  label: string;
  description: string;
  code: string;
}
