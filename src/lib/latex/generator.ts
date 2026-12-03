import type {
  CertificationItem,
  CustomSection,
  EducationItem,
  ExperienceItem,
  InterestItem,
  LanguageItem,
  ProjectItem,
  PublicationItem,
  ResumeData,
  SectionKey,
  SkillItem,
} from '../types';
import { SECTION_KEYS } from '../types';
import { DEFAULT_LATEX_TEMPLATE, resolveLatexTemplate } from './types';
import type { LatexSnippet, LatexTemplateId } from './types';

const LATEX_ESCAPE_MAP: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  '&': '\\&',
  '$': '\\$',
  '#': '\\#',
  '%': '\\%',
  _: '\\_',
  '^': '\\textasciicircum{}',
  '~': '\\textasciitilde{}',
};

/** Escapes all LaTeX special characters in plain text in a single pass. */
export function escapeLatex(value: string): string {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\\{}&$#%_^~]/g, (ch) => LATEX_ESCAPE_MAP[ch] ?? ch)
    .replace(/—/g, '---')
    .replace(/–/g, '--');
}

function clean(value: string | undefined | null): string {
  return (value ?? '').trim();
}

function bulletLines(value: string | undefined): string[] {
  return clean(value)
    .split(/\r\n?|\n/)
    .map((line) => line.replace(/^[-•*\s]+/, '').trim())
    .filter(Boolean);
}

function formatDateRange(start: string, end: string): string {
  const a = clean(start);
  const b = clean(end);
  if (!a && !b) return '';
  if (a && b) return `${escapeLatex(a)} -- ${escapeLatex(b)}`;
  return escapeLatex(a || b);
}

function safeLatexHref(raw: string, isEmail = false): string {
  const val = clean(raw);
  if (!val) return '';
  let url = val;
  if (isEmail) {
    url = val.startsWith('mailto:') ? val : `mailto:${val}`;
  } else if (!/^(https?:\/\/|mailto:|tel:)/i.test(val)) {
    url = `https://${val}`;
  }
  // Escape characters special inside hyperref's first argument
  return url.replace(/([%#{}])/g, '\\$1');
}

function formatHref(raw: string, isEmail = false): string {
  const display = clean(raw);
  if (!display) return '';
  const url = safeLatexHref(display, isEmail);
  return `\\href{${url}}{${escapeLatex(display)}}`;
}

const DEFAULT_HEADINGS: Record<SectionKey, string> = {
  experience: 'Experience',
  education: 'Education',
  skills: 'Skills',
  languages: 'Languages',
  projects: 'Projects',
  certifications: 'Certifications',
  publications: 'Publications',
  interests: 'Interests',
};

function resolvedHeading(data: ResumeData, key: string, fallback: string): string | null {
  const meta = data.sections?.[key];
  if (meta?.hidden) return null;
  const custom = clean(meta?.label);
  return custom || fallback;
}

function orderedSectionKeys(data: ResumeData, templateId: LatexTemplateId): string[] {
  const customIds = (data.customSections ?? []).filter((s) => !s.hidden).map((s) => s.id);
  const defaultOrder: string[] =
    templateId === 'academic'
      ? [
          'education',
          'experience',
          'publications',
          'projects',
          'skills',
          'certifications',
          'languages',
          'interests',
          ...customIds,
        ]
      : [...SECTION_KEYS, ...customIds];

  if (!data.order?.length) return defaultOrder;

  const valid = new Set(defaultOrder);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const key of data.order) {
    if (valid.has(key) && !seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  for (const key of defaultOrder) {
    if (!seen.has(key)) out.push(key);
  }
  return out;
}

function renderExperienceLatex(items: ExperienceItem[], heading: string): string {
  const usable = items.filter((e) => clean(e.role) || clean(e.company) || clean(e.bullets));
  if (!usable.length) return '';

  const entries = usable
    .map((item) => {
      const role = escapeLatex(clean(item.role) || 'Role');
      const dates = formatDateRange(item.start, item.end);
      const company = escapeLatex(clean(item.company));
      const location = escapeLatex(clean(item.location));
      const bullets = bulletLines(item.bullets);
      const bulletBlock = bullets.length
        ? `\n      \\resumeItemListStart\n${bullets
            .map((b) => `        \\resumeItem{${escapeLatex(b)}}`)
            .join('\n')}\n      \\resumeItemListEnd`
        : '';

      return `    \\resumeSubheading\n      {${role}}{${dates}}\n      {${company}}{${location}}${bulletBlock}`;
    })
    .join('\n');

  return `\\section{${escapeLatex(heading)}}\n  \\resumeSubHeadingListStart\n${entries}\n  \\resumeSubHeadingListEnd`;
}

function renderEducationLatex(
  items: EducationItem[],
  heading: string,
  schoolFirst: boolean,
): string {
  const usable = items.filter((e) => clean(e.degree) || clean(e.school));
  if (!usable.length) return '';

  const entries = usable
    .map((item) => {
      const degree = escapeLatex(clean(item.degree));
      const school = escapeLatex(clean(item.school));
      const location = escapeLatex(clean(item.location));
      const dates = formatDateRange(item.start, item.end);
      const note = clean(item.note);

      const topLeft = schoolFirst ? school || degree : degree || school;
      const bottomLeft = schoolFirst ? degree : school;
      const topRight = schoolFirst ? location : dates;
      const bottomRight = schoolFirst ? dates : location;

      const noteBlock = note
        ? `\n      \\resumeItemListStart\n        \\resumeItem{${escapeLatex(note)}}\n      \\resumeItemListEnd`
        : '';

      return `    \\resumeSubheading\n      {${topLeft}}{${topRight}}\n      {${bottomLeft}}{${bottomRight}}${noteBlock}`;
    })
    .join('\n');

  return `\\section{${escapeLatex(heading)}}\n  \\resumeSubHeadingListStart\n${entries}\n  \\resumeSubHeadingListEnd`;
}

function renderProjectsLatex(items: ProjectItem[], heading: string): string {
  const usable = items.filter((p) => clean(p.name) || clean(p.description));
  if (!usable.length) return '';

  const entries = usable
    .map((item) => {
      const name = escapeLatex(clean(item.name) || 'Project');
      const tech = clean(item.tech);
      const link = clean(item.link);
      const titlePart = tech
        ? `\\textbf{${name}} $|$ \\emph{${escapeLatex(tech)}}`
        : `\\textbf{${name}}`;
      const rightPart = link ? formatHref(link) : '';
      const bullets = bulletLines(item.description);
      const bulletBlock = bullets.length
        ? `\n      \\resumeItemListStart\n${bullets
            .map((b) => `        \\resumeItem{${escapeLatex(b)}}`)
            .join('\n')}\n      \\resumeItemListEnd`
        : '';

      return `    \\resumeProjectHeading\n      {${titlePart}}{${rightPart}}${bulletBlock}`;
    })
    .join('\n');

  return `\\section{${escapeLatex(heading)}}\n  \\resumeSubHeadingListStart\n${entries}\n  \\resumeSubHeadingListEnd`;
}

function renderSkillsLatex(items: SkillItem[], heading: string): string {
  const usable = items.filter((s) => clean(s.name));
  if (!usable.length) return '';
  const list = usable.map((s) => escapeLatex(clean(s.name))).join(', ');
  return `\\section{${escapeLatex(heading)}}\n  \\begin{itemize}[leftmargin=0.15in, label={}]\n    \\item \\small{\\textbf{Core Skills}{: ${list}}}\n  \\end{itemize}`;
}

function renderLanguagesLatex(items: LanguageItem[], heading: string): string {
  const usable = items.filter((l) => clean(l.name));
  if (!usable.length) return '';
  const list = usable
    .map((l) => {
      const name = escapeLatex(clean(l.name));
      const lvl = clean(l.level);
      return lvl ? `${name} (${escapeLatex(lvl)})` : name;
    })
    .join(' $\\cdot$ ');
  return `\\section{${escapeLatex(heading)}}\n  \\begin{itemize}[leftmargin=0.15in, label={}]\n    \\item \\small{${list}}\n  \\end{itemize}`;
}

function renderCertificationsLatex(items: CertificationItem[], heading: string): string {
  const usable = items.filter((c) => clean(c.name));
  if (!usable.length) return '';
  const lines = usable
    .map((c) => {
      const left = clean(c.issuer)
        ? `\\textbf{${escapeLatex(clean(c.name))}} -- ${escapeLatex(clean(c.issuer))}`
        : `\\textbf{${escapeLatex(clean(c.name))}}`;
      const right = escapeLatex(clean(c.date));
      return `    \\item ${left}${right ? ` \\hfill \\textit{${right}}` : ''}`;
    })
    .join('\n');
  return `\\section{${escapeLatex(heading)}}\n  \\begin{itemize}[leftmargin=0.15in]\n${lines}\n  \\end{itemize}`;
}

function renderPublicationsLatex(
  items: PublicationItem[],
  heading: string,
  numbered: boolean,
): string {
  const usable = items.filter((p) => clean(p.title));
  if (!usable.length) return '';
  const env = numbered ? 'enumerate' : 'itemize';
  const lines = usable
    .map((p) => {
      const meta = clean(p.meta) ? ` \\textit{${escapeLatex(clean(p.meta))}}` : '';
      return `    \\item ${escapeLatex(clean(p.title))}${meta ? ` ---${meta}` : ''}`;
    })
    .join('\n');
  return `\\section{${escapeLatex(heading)}}\n  \\begin{${env}}[leftmargin=0.2in]\n${lines}\n  \\end{${env}}`;
}

function renderInterestsLatex(items: InterestItem[], heading: string): string {
  const usable = items.filter((i) => clean(i.name));
  if (!usable.length) return '';
  const list = usable.map((i) => escapeLatex(clean(i.name))).join(' $\\cdot$ ');
  return `\\section{${escapeLatex(heading)}}\n  \\begin{itemize}[leftmargin=0.15in, label={}]\n    \\item \\small{${list}}\n  \\end{itemize}`;
}

function renderCustomSectionLatex(sec: CustomSection, heading: string): string {
  if (sec.hidden) return '';
  const parts: string[] = [];

  if (clean(sec.description)) {
    parts.push(`  \\small{${escapeLatex(clean(sec.description))}}`);
  }

  const extraBullets = (sec.bullets ?? []).map(clean).filter(Boolean);
  const items = sec.items.filter((it) => clean(it.text) || clean(it.name) || clean(it.detail));

  if (items.length || extraBullets.length) {
    const itemLines: string[] = [];
    for (const it of items) {
      const title = clean(it.name);
      const detail = clean(it.detail);
      const text = clean(it.text);
      const date = clean(it.date);
      const url = clean(it.url);

      let line = '';
      if (title) {
        line += `\\textbf{${escapeLatex(title)}}`;
        if (detail) line += ` -- ${escapeLatex(detail)}`;
        if (text) line += `: ${escapeLatex(text)}`;
      } else {
        line += escapeLatex(text || detail);
      }
      if (url) line += ` (${formatHref(url)})`;
      if (date) line += ` \\hfill \\textit{${escapeLatex(date)}}`;
      itemLines.push(`    \\item ${line}`);
    }
    for (const b of extraBullets) {
      itemLines.push(`    \\item ${escapeLatex(b)}`);
    }
    parts.push(`  \\begin{itemize}[leftmargin=0.15in]\n${itemLines.join('\n')}\n  \\end{itemize}`);
  }

  if (!parts.length) return '';
  return `\\section{${escapeLatex(heading)}}\n${parts.join('\n\n')}`;
}

function buildPreamble(templateId: LatexTemplateId): string {
  if (templateId === 'twocol') {
    return `%-------------------------
% Two-Column Executive Resume (LaTeX)
% Generated locally in Free Resume Maker AI
%------------------------
\\documentclass[10pt,a4paper]{article}

\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage{helvet}
\\renewcommand{\\familydefault}{\\sfdefault}
\\usepackage[top=13mm, bottom=13mm, left=14mm, right=14mm]{geometry}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}

\\definecolor{accent}{HTML}{1E3A5F}
\\pagestyle{empty}
\\raggedbottom
\\raggedright

\\titleformat{\\section}{\\vspace{-2pt}\\bfseries\\raggedright\\normalsize\\color{accent}}{}{0em}{}[\\color{accent}\\titlerule \\vspace{-3pt}]

\\newcommand{\\resumeItem}[1]{\\item\\small{#1 \\vspace{-1pt}}}
\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-1pt}\\item
    \\begin{tabular*}{\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{#1} & \\small #2 \\\\
      \\textit{\\small #3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-4pt}
}
\\newcommand{\\resumeProjectHeading}[2]{
  \\item
    \\begin{tabular*}{\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small#1 & \\small #2 \\\\
    \\end{tabular*}\\vspace{-4pt}
}
\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}[leftmargin=0.14in]}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-3pt}}`;
  }

  if (templateId === 'academic') {
    return `%-------------------------
% Academic / Research CV (LaTeX)
% Generated locally in Free Resume Maker AI
%------------------------
\\documentclass[11pt,a4paper]{article}

\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage[top=15mm, bottom=15mm, left=16mm, right=16mm]{geometry}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}

\\definecolor{accent}{HTML}{1E3A5F}
\\pagestyle{empty}
\\raggedbottom
\\raggedright

\\titleformat{\\section}{\\vspace{-2pt}\\scshape\\raggedright\\large\\color{accent}}{}{0em}{}[\\color{accent}\\titlerule \\vspace{-3pt}]

\\newcommand{\\resumeItem}[1]{\\item\\small{#1 \\vspace{-1pt}}}
\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-1pt}\\item
    \\begin{tabular*}{\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{#1} & #2 \\\\
      \\textit{\\small #3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-5pt}
}
\\newcommand{\\resumeProjectHeading}[2]{
  \\item
    \\begin{tabular*}{\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small#1 & #2 \\\\
    \\end{tabular*}\\vspace{-5pt}
}
\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}[leftmargin=0.18in]}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-3pt}}`;
  }

  if (templateId === 'minimal') {
    return `%-------------------------
% Modern Minimal Resume (LaTeX)
% Generated locally in Free Resume Maker AI
%------------------------
\\documentclass[10pt,a4paper]{article}

\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage{helvet}
\\renewcommand{\\familydefault}{\\sfdefault}
\\usepackage[top=14mm, bottom=14mm, left=15mm, right=15mm]{geometry}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}

\\definecolor{accent}{HTML}{B8501F}
\\pagestyle{empty}
\\raggedbottom
\\raggedright

\\titleformat{\\section}{\\vspace{-2pt}\\bfseries\\raggedright\\normalsize\\color{accent}}{}{0em}{}[\\color{accent}\\titlerule \\vspace{-3pt}]

\\newcommand{\\resumeItem}[1]{\\item\\small{#1 \\vspace{-1pt}}}
\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-1pt}\\item
    \\begin{tabular*}{\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{#1} & \\small #2 \\\\
      \\textit{\\small #3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-5pt}
}
\\newcommand{\\resumeProjectHeading}[2]{
  \\item
    \\begin{tabular*}{\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small#1 & \\small #2 \\\\
    \\end{tabular*}\\vspace{-5pt}
}
\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}[leftmargin=0.16in]}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-3pt}}`;
  }

  // Default: Jake's Resume (ATS Classic)
  return `%-------------------------
% Jake's Resume (ATS Classic LaTeX)
% Generated locally in Free Resume Maker AI
%------------------------
\\documentclass[10pt,a4paper]{article}

\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage[top=12mm, bottom=12mm, left=13mm, right=13mm]{geometry}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}

\\pagestyle{empty}
\\raggedbottom
\\raggedright

\\titleformat{\\section}{\\vspace{-4pt}\\scshape\\raggedright\\large}{}{0em}{}[\\color{black}\\titlerule \\vspace{-4pt}]

\\newcommand{\\resumeItem}[1]{\\item\\small{#1 \\vspace{-1pt}}}
\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-1pt}\\item
    \\begin{tabular*}{\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{#1} & #2 \\\\
      \\textit{\\small #3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-5pt}
}
\\newcommand{\\resumeProjectHeading}[2]{
  \\item
    \\begin{tabular*}{\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small#1 & #2 \\\\
    \\end{tabular*}\\vspace{-5pt}
}
\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}[leftmargin=0.15in]}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-4pt}}`;
}

function renderSectionByKey(
  data: ResumeData,
  key: string,
  templateId: LatexTemplateId,
): string {
  if (key in DEFAULT_HEADINGS) {
    const k = key as SectionKey;
    const heading = resolvedHeading(data, k, DEFAULT_HEADINGS[k]);
    if (!heading) return '';

    switch (k) {
      case 'experience':
        return renderExperienceLatex(data.experience, heading);
      case 'education':
        return renderEducationLatex(data.education, heading, templateId !== 'jake');
      case 'projects':
        return renderProjectsLatex(data.projects, heading);
      case 'skills':
        return renderSkillsLatex(data.skills, heading);
      case 'languages':
        return renderLanguagesLatex(data.languages, heading);
      case 'certifications':
        return renderCertificationsLatex(data.certifications, heading);
      case 'publications':
        return renderPublicationsLatex(data.publications, heading, templateId === 'academic');
      case 'interests':
        return renderInterestsLatex(data.interests, heading);
    }
  }

  const customSec = data.customSections?.find((s) => s.id === key);
  if (!customSec) return '';
  const heading = resolvedHeading(data, key, customSec.title || 'Additional');
  return heading ? renderCustomSectionLatex(customSec, heading) : '';
}

const LEFT_COLUMN_KEYS = new Set(['education', 'skills', 'languages', 'certifications', 'interests']);

/**
 * Generates clean, Overleaf-compatible LaTeX source from the current ResumeData.
 */
export function resumeToLatex(
  data: ResumeData,
  template: string = DEFAULT_LATEX_TEMPLATE,
): string {
  const templateId = resolveLatexTemplate(template);
  const name = escapeLatex(clean(data.basics.fullName) || 'Your Name');
  const title = clean(data.basics.title);

  const contacts = [
    clean(data.basics.phone) ? escapeLatex(clean(data.basics.phone)) : '',
    clean(data.basics.email) ? formatHref(data.basics.email, true) : '',
    clean(data.basics.location) ? escapeLatex(clean(data.basics.location)) : '',
    clean(data.basics.linkedin) ? formatHref(data.basics.linkedin) : '',
    clean(data.basics.github) ? formatHref(data.basics.github) : '',
    clean(data.basics.website) ? formatHref(data.basics.website) : '',
  ].filter(Boolean);

  const summary = clean(data.basics.summary);
  const order = orderedSectionKeys(data, templateId);

  if (templateId === 'twocol') {
    const headerBlock = [
      `{\\Huge \\textbf{${name}}} \\\\[3pt]`,
      title ? `{\\large \\textcolor{accent}{${escapeLatex(title)}}} \\\\[3pt]` : '',
      contacts.length ? `\\small ${contacts.join(' $|$ ')}` : '',
      `\\vspace{4pt}\\hrule`,
    ]
      .filter(Boolean)
      .join('\n');

    const leftSections: string[] = [];
    const rightSections: string[] = [];
    if (summary) {
      rightSections.push(`\\section{Summary}\n  \\small{${escapeLatex(summary)}}`);
    }

    for (const key of order) {
      const rendered = renderSectionByKey(data, key, templateId);
      if (!rendered) continue;
      if (LEFT_COLUMN_KEYS.has(key)) leftSections.push(rendered);
      else rightSections.push(rendered);
    }

    const columnsBlock = [
      `\\begin{minipage}[t]{0.33\\textwidth}`,
      leftSections.join('\n\n') || '\\small',
      `\\end{minipage}`,
      `\\hfill`,
      `\\begin{minipage}[t]{0.63\\textwidth}`,
      rightSections.join('\n\n') || '\\small',
      `\\end{minipage}`,
    ].join('\n');

    return `${buildPreamble(templateId)}

\\begin{document}

${headerBlock}

\\vspace{6pt}

${columnsBlock}

\\end{document}
`;
  }

  const headerLines: string[] = [
    `\\begin{center}`,
    `  {\\Huge \\scshape ${name}} \\\\[4pt]`,
  ];
  if (title) {
    headerLines.push(`  {\\small \\textbf{${escapeLatex(title)}}} \\\\[3pt]`);
  }
  if (contacts.length) {
    headerLines.push(`  \\small ${contacts.join(' $|$ ')}`);
  }
  headerLines.push(`\\end{center}`);

  const summarySection = summary
    ? `\\section{Summary}\n  \\small{${escapeLatex(summary)}}`
    : '';

  const sections = order
    .map((key) => renderSectionByKey(data, key, templateId))
    .filter(Boolean);

  const bodyParts = [headerLines.join('\n'), summarySection, ...sections].filter(Boolean);

  return `${buildPreamble(templateId)}

\\begin{document}

${bodyParts.join('\n\n')}

\\end{document}
`;
}

export const LATEX_SNIPPETS: LatexSnippet[] = [
  {
    id: 'section',
    label: 'Section heading',
    description: 'Add a ruled resume section',
    code: '\n\\section{Section Title}\n  \\resumeSubHeadingListStart\n    \\resumeItem{Add your details here.}\n  \\resumeSubHeadingListEnd\n',
  },
  {
    id: 'role',
    label: 'Experience role',
    description: 'Add a \\resumeSubheading with bullets',
    code: '\n    \\resumeSubheading\n      {Job Title}{2024 -- Present}\n      {Company Name}{City, Country}\n      \\resumeItemListStart\n        \\resumeItem{Delivered measurable impact by doing X, improving Y by 25\\%.}\n      \\resumeItemListEnd\n',
  },
  {
    id: 'project',
    label: 'Project entry',
    description: 'Add a \\resumeProjectHeading block',
    code: '\n    \\resumeProjectHeading\n      {\\textbf{Project Name} $|$ \\emph{TypeScript, Astro}}{\\href{https://example.com}{example.com}}\n      \\resumeItemListStart\n        \\resumeItem{Built and shipped a core feature end to end.}\n      \\resumeItemListEnd\n',
  },
  {
    id: 'bullet',
    label: 'Bullet item',
    description: 'Insert a \\resumeItem bullet',
    code: '        \\resumeItem{Quantified achievement starting with a strong action verb.}\n',
  },
  {
    id: 'link',
    label: 'Hyperlink',
    description: 'Insert clickable \\href link',
    code: '\\href{https://example.com}{Link Label}',
  },
  {
    id: 'split-row',
    label: 'Left / right split',
    description: 'Align left text and right date via \\hfill',
    code: '\\textbf{Title or Credential} \\hfill \\textit{2025}\n',
  },
];
