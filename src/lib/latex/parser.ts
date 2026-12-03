import type { LatexDiagnostic, LatexPreambleConfig } from './types';

interface MacroDef {
  argCount: number;
  defaultOpt?: string;
  body: string;
}

interface EnvDef {
  argCount: number;
  defaultOpt?: string;
  beginCode: string;
  endCode: string;
}

interface ParsedPreamble {
  config: LatexPreambleConfig;
  colors: Map<string, string>;
  macros: Map<string, MacroDef>;
  envs: Map<string, EnvDef>;
  sectionStyle: {
    rule: boolean;
    uppercase: boolean;
    smallCaps: boolean;
    centered: boolean;
    color: string;
  };
  bodySource: string;
  bodyStartLine: number;
}

const DEFAULT_COLORS: Record<string, string> = {
  black: '#14140f',
  white: '#ffffff',
  gray: '#6b665c',
  darkgray: '#3d3a33',
  lightgray: '#b8b3a8',
  blue: '#1d4ed8',
  navy: '#1e3a5f',
  teal: '#0f766e',
  red: '#b91c1c',
  green: '#15803d',
  brown: '#7c2d12',
  orange: '#c2410c',
  purple: '#6d28d9',
  olive: '#3f6212',
  yellow: '#eab308',
  cyan: '#06b6d4',
  accent: '#14140f',
};

const INTERNAL_COMMANDS = new Set([
  'familydefault',
  'seriesdefault',
  'shapedefault',
  'labelitemi',
  'labelitemii',
  'labelitemiii',
  'labelenumi',
  'headrulewidth',
  'footrulewidth',
  'baselinestretch',
  'arraystretch',
  'thepage',
  'section',
  'subsection',
  'subsubsection',
]);

const ICONS: Record<string, string> = {
  faEnvelope: '<rect x="2" y="4" width="12" height="8" rx="1"/><path d="m2.5 4.8 5.5 4 5.5-4"/>',
  faEnvelopeO: '<rect x="2" y="4" width="12" height="8" rx="1"/><path d="m2.5 4.8 5.5 4 5.5-4"/>',
  faPhone:
    '<path d="M5.4 2.6 6.9 5 5.7 6.4c.7 1.5 1.9 2.7 3.4 3.4L10.5 8.6l2.4 1.5-.4 2c-.1.5-.6.9-1.1.8C7 12.3 3.2 8.5 2.5 4.1c-.1-.5.3-1 .8-1.1z"/>',
  faPhoneAlt:
    '<path d="M5.4 2.6 6.9 5 5.7 6.4c.7 1.5 1.9 2.7 3.4 3.4L10.5 8.6l2.4 1.5-.4 2c-.1.5-.6.9-1.1.8C7 12.3 3.2 8.5 2.5 4.1c-.1-.5.3-1 .8-1.1z"/>',
  faMapMarker:
    '<path d="M8 14.2s4.6-4.2 4.6-7.6A4.6 4.6 0 0 0 3.4 6.6C3.4 10 8 14.2 8 14.2z"/><circle cx="8" cy="6.6" r="1.7"/>',
  faMapMarkerAlt:
    '<path d="M8 14.2s4.6-4.2 4.6-7.6A4.6 4.6 0 0 0 3.4 6.6C3.4 10 8 14.2 8 14.2z"/><circle cx="8" cy="6.6" r="1.7"/>',
  faGlobe: '<circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c1.8 2 1.8 10 0 12M8 2C6.2 4 6.2 12 8 14"/>',
  faLinkedin:
    '<rect x="2.4" y="2.4" width="11.2" height="11.2" rx="1.2"/><path d="M5.2 6.9v4.2M5.2 5.05v.1M7.7 11.1V6.9M7.7 8.6c0-1.7 2.9-1.7 2.9 0v2.5"/>',
  faLinkedinIn:
    '<rect x="2.4" y="2.4" width="11.2" height="11.2" rx="1.2"/><path d="M5.2 6.9v4.2M5.2 5.05v.1M7.7 11.1V6.9M7.7 8.6c0-1.7 2.9-1.7 2.9 0v2.5"/>',
  faGithub:
    '<path d="M9.9 13.8v-2c0-.7-.2-1.2-.6-1.5 2-.2 3.8-1 3.8-4a3.1 3.1 0 0 0-.8-2.1c.1-.2.4-1-.1-2.1 0 0-.7-.2-2.2.8a7.4 7.4 0 0 0-3.9 0C4.6 1.9 3.9 2.1 3.9 2.1c-.5 1.1-.2 1.9-.1 2.1a3.1 3.1 0 0 0-.8 2.1c0 3 1.8 3.8 3.7 4-.2.2-.4.6-.5 1.1-.4.2-1.6.6-2.3-.7 0 0-.4-.8-1.2-.8"/>',
  faCode:
    '<path d="M5.2 4.6 2.2 8l3 3.4M10.8 4.6 13.8 8l-3 3.4M8.8 3.4l-1.6 9.2"/>',
  faLaptopCode:
    '<rect x="2.5" y="3.2" width="11" height="7.2" rx="1"/><path d="M1.4 12.6h13.2M6.2 5.6 4.8 6.8l1.4 1.2M9.8 5.6l1.4 1.2-1.4 1.2"/>',
  faGraduationCap:
    '<path d="m8 2.6 6 2.8-6 2.8-6-2.8z"/><path d="M4.4 6.6v3.6c0 1 1.6 1.8 3.6 1.8s3.6-.8 3.6-1.8V6.6"/>',
  faBriefcase:
    '<rect x="2.2" y="5.4" width="11.6" height="8.2" rx="1.2"/><path d="M6 5.4V3.6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.8"/>',
  faLink:
    '<path d="M6.5 9.5a3.2 3.2 0 0 0 4.5 0l2-2a3.2 3.2 0 0 0-4.5-4.5L7.4 4.1M9.5 6.5a3.2 3.2 0 0 0-4.5 0l-2 2a3.2 3.2 0 0 0 4.5 4.5l1.1-1.1"/>',
  faExternalLinkAlt:
    '<path d="M9.5 2.5h4v4M7.5 8.5l6-6M13.5 9.5v3a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3"/>',
  faCalendar:
    '<rect x="2.5" y="3.5" width="11" height="10" rx="1.2"/><path d="M2.5 6.8h11M5.5 2.2v2.2M10.5 2.2v2.2"/>',
  faCalendarAlt:
    '<rect x="2.5" y="3.5" width="11" height="10" rx="1.2"/><path d="M2.5 6.8h11M5.5 2.2v2.2M10.5 2.2v2.2"/>',
  faAward: '<circle cx="8" cy="6.2" r="3.8"/><path d="M5.6 9.5 4.6 14 8 12.4 11.4 14l-1-4.5"/>',
  faTrophy: '<path d="M4.5 2.8h7v3.4a3.5 3.5 0 0 1-7 0zM8 9.7v3.5M5.5 13.2h5"/>',
  faUser: '<circle cx="8" cy="5.4" r="2.6"/><path d="M2.8 13.6a5.2 5.2 0 0 1 10.4 0"/>',
};

export function escHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeHref(raw: string): string | null {
  const cleaned = raw.replace(/\\([%#&_])/g, '$1').trim();
  if (!cleaned) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(cleaned)) return cleaned;
  if (/^[\w.@-]+\.[a-z]{2,}(\/|$)/i.test(cleaned)) return `https://${cleaned}`;
  return null;
}

/** Strips unescaped % comments while preserving newlines so line numbers remain 1:1. */
export function stripComments(source: string): string {
  const norm = String(source ?? '').replace(/\r\n?/g, '\n');
  const lines = norm.split('\n');
  return lines
    .map((line) => {
      for (let i = 0; i < line.length; i += 1) {
        if (line[i] === '%') {
          let backslashes = 0;
          let j = i - 1;
          while (j >= 0 && line[j] === '\\') {
            backslashes += 1;
            j -= 1;
          }
          if (backslashes % 2 === 0) {
            return line.slice(0, i);
          }
        }
      }
      return line;
    })
    .join('\n');
}

function skipWs(src: string, pos: number): number {
  let i = pos;
  while (i < src.length && /\s/.test(src[i])) i += 1;
  return i;
}

function readBalanced(
  src: string,
  pos: number,
  openCh: string,
  closeCh: string,
): { value: string; next: number; closed: boolean } | null {
  const start = skipWs(src, pos);
  if (src[start] !== openCh) return null;

  let depth = 0;
  let i = start;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === openCh) {
      depth += 1;
    } else if (ch === closeCh) {
      depth -= 1;
      if (depth === 0) {
        return { value: src.slice(start + 1, i), next: i + 1, closed: true };
      }
    }
    i += 1;
  }
  return { value: src.slice(start + 1), next: src.length, closed: false };
}

function readArg(src: string, pos: number): { value: string; next: number } | null {
  const start = skipWs(src, pos);
  if (start >= src.length) return null;
  if (src[start] === '{') {
    const res = readBalanced(src, start, '{', '}');
    return res ? { value: res.value, next: res.next } : null;
  }
  if (src[start] === '\\') {
    let end = start + 1;
    if (end < src.length && /[a-zA-Z]/.test(src[end])) {
      while (end < src.length && /[a-zA-Z]/.test(src[end])) end += 1;
    } else {
      end += 1;
    }
    return { value: src.slice(start, end), next: end };
  }
  return { value: src[start], next: start + 1 };
}

function parseLengthMm(raw: string, fallbackMm: number): number {
  const m = /(-?(?:\d+(?:\.\d+)?|\.\d+))\s*(in|cm|mm|pt|em|ex)/i.exec(raw);
  if (!m) return fallbackMm;
  const num = parseFloat(m[1]);
  const unit = m[2].toLowerCase();
  let mm = num;
  if (unit === 'in') mm = num * 25.4;
  else if (unit === 'cm') mm = num * 10;
  else if (unit === 'pt') mm = num * 0.352778;
  else if (unit === 'em') mm = num * 3.5;
  else if (unit === 'ex') mm = num * 1.8;
  return Number.isFinite(mm) ? mm : fallbackMm;
}

function clampMarginMm(val: number): number {
  return Math.min(40, Math.max(4, Math.round(val * 10) / 10));
}

function parseColorDef(model: string, spec: string): string | null {
  const m = model.trim().toLowerCase();
  const s = spec.trim();
  if (m === 'html') {
    const cleanHex = s.replace(/^#/, '');
    if (/^[0-9a-f]{6}$/i.test(cleanHex)) return `#${cleanHex.toLowerCase()}`;
    if (/^[0-9a-f]{3}$/i.test(cleanHex)) {
      return `#${cleanHex
        .split('')
        .map((c) => c + c)
        .join('')
        .toLowerCase()}`;
    }
  } else if (m === 'rgb') {
    const parts = s.split(',').map((p) => parseFloat(p.trim()));
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      const isFloat = model.trim() === 'rgb';
      const bytes = parts.map((n) =>
        Math.min(255, Math.max(0, Math.round(isFloat ? n * 255 : n))),
      );
      return `#${bytes.map((b) => b.toString(16).padStart(2, '0')).join('')}`;
    }
  } else if (m === 'gray') {
    const g = parseFloat(s);
    if (Number.isFinite(g)) {
      const byte = Math.min(255, Math.max(0, Math.round(g * 255)));
      const hex = byte.toString(16).padStart(2, '0');
      return `#${hex}${hex}${hex}`;
    }
  }
  return null;
}

function resolveNamedColor(name: string, colors: Map<string, string>): string | null {
  const cleanName = name.trim();
  const base = cleanName.split('!')[0].trim().toLowerCase();
  return colors.get(base) ?? colors.get(cleanName) ?? null;
}

function parseMacroDefinitions(
  src: string,
  macros: Map<string, MacroDef>,
  envs: Map<string, EnvDef>,
): string {
  let out = '';
  let i = 0;

  while (i < src.length) {
    if (src[i] === '\\') {
      const slice = src.slice(i);
      const cmdMatch = /^\\(newcommand|renewcommand|providecommand)\*?/.exec(slice);
      if (cmdMatch) {
        const afterCmd = i + cmdMatch[0].length;
        let p = skipWs(src, afterCmd);
        let name = '';
        if (src[p] === '{') {
          const grp = readBalanced(src, p, '{', '}');
          if (grp) {
            name = grp.value.trim().replace(/^\\/, '');
            p = grp.next;
          }
        } else if (src[p] === '\\') {
          let end = p + 1;
          while (end < src.length && /[a-zA-Z]/.test(src[end])) end += 1;
          name = src.slice(p + 1, end);
          p = end;
        }

        if (name) {
          let argCount = 0;
          let defaultOpt: string | undefined;
          const optCount = readBalanced(src, p, '[', ']');
          if (optCount && /^\d+$/.test(optCount.value.trim())) {
            argCount = Math.min(9, parseInt(optCount.value.trim(), 10));
            p = optCount.next;
            const optDefault = readBalanced(src, p, '[', ']');
            if (optDefault) {
              defaultOpt = optDefault.value;
              p = optDefault.next;
            }
          }
          const bodyGrp = readBalanced(src, p, '{', '}');
          if (bodyGrp) {
            if (!INTERNAL_COMMANDS.has(name)) {
              macros.set(name, { argCount, defaultOpt, body: bodyGrp.value });
            }
            const newlines = src.slice(i, bodyGrp.next).match(/\n/g)?.length ?? 0;
            out += '\n'.repeat(newlines);
            i = bodyGrp.next;
            continue;
          }
        }
      }

      const envMatch = /^\\(newenvironment|renewenvironment)\*?/.exec(slice);
      if (envMatch) {
        let p = skipWs(src, i + envMatch[0].length);
        const nameGrp = readBalanced(src, p, '{', '}');
        if (nameGrp) {
          const name = nameGrp.value.trim();
          p = nameGrp.next;
          let argCount = 0;
          let defaultOpt: string | undefined;
          const optCount = readBalanced(src, p, '[', ']');
          if (optCount && /^\d+$/.test(optCount.value.trim())) {
            argCount = Math.min(9, parseInt(optCount.value.trim(), 10));
            p = optCount.next;
            const optDefault = readBalanced(src, p, '[', ']');
            if (optDefault) {
              defaultOpt = optDefault.value;
              p = optDefault.next;
            }
          }
          const beginGrp = readBalanced(src, p, '{', '}');
          if (beginGrp) {
            const endGrp = readBalanced(src, beginGrp.next, '{', '}');
            if (endGrp) {
              envs.set(name, {
                argCount,
                defaultOpt,
                beginCode: beginGrp.value,
                endCode: endGrp.value,
              });
              const newlines = src.slice(i, endGrp.next).match(/\n/g)?.length ?? 0;
              out += '\n'.repeat(newlines);
              i = endGrp.next;
              continue;
            }
          }
        }
      }

      // Plain TeX 0-arg \def\name{body}
      if (/^\\def\s*\\[a-zA-Z]+/.test(slice)) {
        const defMatch = /^\\def\s*\\([a-zA-Z]+)/.exec(slice);
        if (defMatch) {
          const name = defMatch[1];
          const bodyGrp = readBalanced(src, i + defMatch[0].length, '{', '}');
          if (bodyGrp) {
            if (!INTERNAL_COMMANDS.has(name) && !/\\leavevmode|\\leaders|\\dimexpr/.test(bodyGrp.value)) {
              macros.set(name, { argCount: 0, body: bodyGrp.value });
            } else if (/\\leaders\\hrule/.test(bodyGrp.value)) {
              macros.set(name, { argCount: 0, body: '\\hrule' });
            }
            const newlines = src.slice(i, bodyGrp.next).match(/\n/g)?.length ?? 0;
            out += '\n'.repeat(newlines);
            i = bodyGrp.next;
            continue;
          }
        }
      }
    }

    out += src[i];
    i += 1;
  }

  return out;
}

function applyGeometryOptions(opts: string, config: LatexPreambleConfig): boolean {
  let setMargin = false;
  const parts = opts.split(',').map((s) => s.trim());
  for (const part of parts) {
    if (!part) continue;
    if (part === 'a4paper') {
      config.paper = 'a4';
      continue;
    }
    if (part === 'letterpaper') {
      config.paper = 'letter';
      continue;
    }
    const eq = /^([a-z]+)\s*=\s*(.+)$/i.exec(part);
    if (!eq) continue;
    const key = eq[1].toLowerCase();
    const mm = clampMarginMm(parseLengthMm(eq[2], 14));
    if (key === 'margin') {
      config.marginsMm = { top: mm, right: mm, bottom: mm, left: mm };
      setMargin = true;
    } else if (key === 'hmargin') {
      config.marginsMm.left = mm;
      config.marginsMm.right = mm;
      setMargin = true;
    } else if (key === 'vmargin') {
      config.marginsMm.top = mm;
      config.marginsMm.bottom = mm;
      setMargin = true;
    } else if (key === 'top') {
      config.marginsMm.top = mm;
      setMargin = true;
    } else if (key === 'bottom') {
      config.marginsMm.bottom = mm;
      setMargin = true;
    } else if (key === 'left') {
      config.marginsMm.left = mm;
      setMargin = true;
    } else if (key === 'right') {
      config.marginsMm.right = mm;
      setMargin = true;
    }
  }
  return setMargin;
}

function parsePreamble(cleanSrc: string, diagnostics: LatexDiagnostic[]): ParsedPreamble {
  const colors = new Map<string, string>(Object.entries(DEFAULT_COLORS));
  const macros = new Map<string, MacroDef>();
  const envs = new Map<string, EnvDef>();

  const config: LatexPreambleConfig = {
    paper: 'a4',
    basePt: 10.5,
    fontFamily: 'serif',
    marginsMm: { top: 13, right: 13, bottom: 13, left: 13 },
    accentHex: '#14140f',
    title: '',
  };

  const sectionStyle = {
    rule: true,
    uppercase: false,
    smallCaps: true,
    centered: false,
    color: '',
  };

  const beginDocMatch = /\\begin\{document\}/.exec(cleanSrc);
  const endDocMatch = /\\end\{document\}/.exec(cleanSrc);

  let preambleText = '';
  let bodyText = cleanSrc;
  let bodyStartLine = 1;

  if (beginDocMatch) {
    preambleText = cleanSrc.slice(0, beginDocMatch.index);
    const bodyStart = beginDocMatch.index + beginDocMatch[0].length;
    bodyStartLine = (cleanSrc.slice(0, bodyStart).match(/\n/g)?.length ?? 0) + 1;
    if (endDocMatch && endDocMatch.index > bodyStart) {
      bodyText = cleanSrc.slice(bodyStart, endDocMatch.index);
    } else {
      bodyText = cleanSrc.slice(bodyStart);
      diagnostics.push({
        severity: 'warning',
        line: cleanSrc.split('\n').length,
        message: 'Missing \\end{document}. Rendering to end of input.',
      });
    }
  } else {
    diagnostics.push({
      severity: 'warning',
      line: 1,
      message: 'No \\begin{document} found. Treating entire source as document body.',
    });
  }

  // Document class
  const docClassRe = /\\documentclass(?:\[([^\]]*)\])?\{([^}]*)\}/;
  const dc = docClassRe.exec(preambleText || cleanSrc);
  if (dc) {
    const opts = (dc[1] ?? '').split(',').map((s) => s.trim().toLowerCase());
    for (const opt of opts) {
      if (opt === 'letterpaper') config.paper = 'letter';
      else if (opt === 'a4paper') config.paper = 'a4';
      else if (/^(10|11|12)pt$/.test(opt)) config.basePt = parseInt(opt, 10);
    }
  }

  // Packages
  const pkgRe = /\\usepackage(?:\[([^\]]*)\])?\{([^}]*)\}/g;
  let pkgMatch: RegExpExecArray | null;
  let hasGeometryMargins = false;
  let hasFullpage = false;
  let fullpageCm = false;
  while ((pkgMatch = pkgRe.exec(preambleText)) !== null) {
    const opts = pkgMatch[1] ?? '';
    const pkgs = pkgMatch[2].split(',').map((p) => p.trim().toLowerCase());
    for (const pkg of pkgs) {
      if (pkg === 'geometry') {
        if (applyGeometryOptions(opts, config)) {
          hasGeometryMargins = true;
        }
      }
      if (pkg === 'fullpage') {
        hasFullpage = true;
        fullpageCm = /\bcm\b/i.test(opts);
      }
      if (['helvet', 'inter', 'lato', 'roboto', 'tgheros', 'avant'].includes(pkg)) {
        config.fontFamily = 'sans';
      }
      if (['courier', 'inconsolata'].includes(pkg)) {
        config.fontFamily = 'mono';
      }
    }
  }

  const geomRe = /\\geometry\{([^}]*)\}/g;
  let gm: RegExpExecArray | null;
  while ((gm = geomRe.exec(preambleText)) !== null) {
    if (applyGeometryOptions(gm[1], config)) {
      hasGeometryMargins = true;
    }
  }

  // Jake's Resume & classic LaTeX templates set margins via fullpage + \addtolength / \setlength
  const hasLengthAdjustments =
    /\\(oddsidemargin|evensidemargin|topmargin|textwidth|textheight)\b/.test(preambleText);
  if (!hasGeometryMargins && (hasFullpage || hasLengthAdjustments)) {
    const base = hasFullpage ? (fullpageCm ? 15 : 25.4) : 38.1;
    let oddDelta: number | null = null;
    let evenDelta: number | null = null;
    let hoffsetDelta = 0;
    let topDelta: number | null = null;
    let voffsetDelta = 0;
    let textWidthDelta = 0;
    let textHeightDelta = 0;

    const lenCmdRe =
      /\\(addtolength|setlength)\s*\{?\\([a-zA-Z]+)\}?\s*\{([^}]+)\}|\\(oddsidemargin|evensidemargin|hoffset|topmargin|voffset|textwidth|textheight)\s*=?\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(?:in|cm|mm|pt))/g;
    let am: RegExpExecArray | null;
    while ((am = lenCmdRe.exec(preambleText)) !== null) {
      const cmdKind = am[1] ?? 'assign';
      const target = (am[2] ?? am[4]).toLowerCase();
      const valMm = parseLengthMm(am[3] ?? am[5], 0);
      const isAdd = cmdKind === 'addtolength';

      if (target === 'oddsidemargin') {
        oddDelta = isAdd ? (oddDelta ?? 0) + valMm : valMm;
      } else if (target === 'evensidemargin') {
        evenDelta = isAdd ? (evenDelta ?? 0) + valMm : valMm;
      } else if (target === 'hoffset') {
        hoffsetDelta = isAdd ? hoffsetDelta + valMm : valMm;
      } else if (target === 'topmargin') {
        topDelta = isAdd ? (topDelta ?? 0) + valMm : valMm;
      } else if (target === 'voffset') {
        voffsetDelta = isAdd ? voffsetDelta + valMm : valMm;
      } else if (target === 'textwidth') {
        if (isAdd) textWidthDelta += valMm;
      } else if (target === 'textheight') {
        if (isAdd) textHeightDelta += valMm;
      }
    }

    const leftShift = (oddDelta ?? evenDelta ?? 0) + hoffsetDelta;
    const rightShift = textWidthDelta > 0 ? -textWidthDelta - leftShift : leftShift;
    const topShift = (topDelta ?? 0) + voffsetDelta;
    const bottomShift = textHeightDelta > 0 ? -textHeightDelta - topShift : topShift;

    config.marginsMm = {
      top: clampMarginMm(base + topShift),
      right: clampMarginMm(base + rightShift),
      bottom: clampMarginMm(base + bottomShift),
      left: clampMarginMm(base + leftShift),
    };
  }

  if (/\\renewcommand\*?\{\\familydefault\}\{\\sfdefault\}/.test(preambleText)) {
    config.fontFamily = 'sans';
  } else if (/\\renewcommand\*?\{\\familydefault\}\{\\ttdefault\}/.test(preambleText)) {
    config.fontFamily = 'mono';
  }

  // Color definitions
  const colorRe = /\\definecolor\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}/g;
  let cm: RegExpExecArray | null;
  while ((cm = colorRe.exec(preambleText)) !== null) {
    const hex = parseColorDef(cm[2], cm[3]);
    if (hex) {
      const key = cm[1].trim().toLowerCase();
      colors.set(key, hex);
      if (['accent', 'primary', 'theme'].includes(key) || config.accentHex === '#14140f') {
        config.accentHex = hex;
      }
    }
  }

  // Section titleformat
  const tfIdx = preambleText.indexOf('\\titleformat');
  if (tfIdx !== -1) {
    let p = tfIdx + '\\titleformat'.length;
    const secArg = readBalanced(preambleText, p, '{', '}');
    if (secArg && secArg.value.includes('\\section')) {
      p = secArg.next;
      const fmtArg = readBalanced(preambleText, p, '{', '}');
      if (fmtArg) {
        p = fmtArg.next;
        const labelArg = readBalanced(preambleText, p, '{', '}');
        if (labelArg) p = labelArg.next;
        const sepArg = readBalanced(preambleText, p, '{', '}');
        if (sepArg) p = sepArg.next;
        const beforeArg = readBalanced(preambleText, p, '{', '}');
        if (beforeArg) p = beforeArg.next;
        const afterArg = readBalanced(preambleText, p, '[', ']');
        const combined = `${fmtArg.value} ${afterArg?.value ?? ''}`;
        sectionStyle.rule = /\\titlerule|\\hrule/.test(combined);
        sectionStyle.smallCaps = /\\scshape/.test(combined);
        sectionStyle.uppercase = /\\uppercase|\\MakeUppercase/.test(combined);
        sectionStyle.centered = /\\centering/.test(combined);
        const colMatch = /\\color\{([^}]+)\}/.exec(combined);
        if (colMatch) {
          const resolved = resolveNamedColor(colMatch[1], colors);
          if (resolved) sectionStyle.color = resolved;
        }
      }
    }
  }

  parseMacroDefinitions(preambleText, macros, envs);
  const bodySource = parseMacroDefinitions(bodyText, macros, envs);

  return {
    config,
    colors,
    macros,
    envs,
    sectionStyle,
    bodySource,
    bodyStartLine,
  };
}

function checkBraceBalance(src: string, diagnostics: LatexDiagnostic[]): void {
  const stack: number[] = [];
  let line = 1;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '\n') {
      line += 1;
      continue;
    }
    if (ch === '\\') {
      i += 1;
      if (src[i] === '\n') line += 1;
      continue;
    }
    if (ch === '{') {
      stack.push(line);
    } else if (ch === '}') {
      if (!stack.length) {
        diagnostics.push({
          severity: 'error',
          line,
          message: 'Unmatched closing brace `}`.',
        });
      } else {
        stack.pop();
      }
    }
  }
  while (stack.length) {
    const openLine = stack.pop()!;
    diagnostics.push({
      severity: 'error',
      line: openLine,
      message: 'Unclosed opening brace `{`.',
    });
  }
}

const MAX_EXPANSION_DEPTH = 36;
const MAX_EXPANDED_LENGTH = 260_000;

/**
 * Substitutes `#1`..`#9` in macro definitions while keeping TeX token boundaries
 * intact (so `\small#3` with `B.Tech` expands to `\small B.Tech`, not `\smallB.Tech`).
 */
function substituteMacroArgs(body: string, args: string[]): string {
  return body.replace(
    /(\\\\)|(\\[a-zA-Z]+)#([1-9])|#([1-9])/g,
    (
      _full,
      dblSlash: string | undefined,
      cmd: string | undefined,
      cmdN: string | undefined,
      plainN: string | undefined,
    ) => {
      if (dblSlash) return dblSlash;
      if (cmd && cmdN) {
        const arg = args[Number(cmdN) - 1] ?? '';
        return arg && /^[a-zA-Z*]/.test(arg) ? `${cmd} ${arg}` : `${cmd}${arg}`;
      }
      return args[Number(plainN) - 1] ?? '';
    },
  );
}

function expandMacros(
  src: string,
  macros: Map<string, MacroDef>,
  envs: Map<string, EnvDef>,
  baseLine: number,
  diagnostics: LatexDiagnostic[],
  depth = 0,
): string {
  if (depth > MAX_EXPANSION_DEPTH) {
    diagnostics.push({
      severity: 'error',
      line: baseLine,
      message: 'Maximum macro expansion depth exceeded (possible recursive \\newcommand).',
    });
    return src;
  }

  let out = '';
  let i = 0;
  let line = baseLine;

  while (i < src.length) {
    if (out.length > MAX_EXPANDED_LENGTH) {
      diagnostics.push({
        severity: 'error',
        line,
        message: 'Expanded LaTeX output exceeded safety size limit.',
      });
      return out;
    }

    if (src[i] === '\n') {
      line += 1;
      out += '\n';
      i += 1;
      continue;
    }

    if (src[i] === '\\') {
      let end = i + 1;
      if (end < src.length && /[a-zA-Z]/.test(src[end])) {
        while (end < src.length && /[a-zA-Z]/.test(src[end])) end += 1;
        const name = src.slice(i + 1, end);

        if (name === 'begin') {
          const envGrp = readBalanced(src, end, '{', '}');
          if (envGrp && envs.has(envGrp.value.trim())) {
            const envName = envGrp.value.trim();
            const def = envs.get(envName)!;
            let p = envGrp.next;
            const args: string[] = [];
            if (def.defaultOpt !== undefined) {
              const opt = readBalanced(src, p, '[', ']');
              if (opt) {
                args.push(opt.value);
                p = opt.next;
              } else {
                args.push(def.defaultOpt);
              }
            }
            while (args.length < def.argCount) {
              const arg = readArg(src, p);
              if (!arg) break;
              args.push(arg.value);
              p = arg.next;
            }
            const substBegin = substituteMacroArgs(def.beginCode, args);
            out += expandMacros(substBegin, macros, envs, line, diagnostics, depth + 1);
            line += src.slice(i, p).match(/\n/g)?.length ?? 0;
            i = p;
            continue;
          }
        } else if (name === 'end') {
          const envGrp = readBalanced(src, end, '{', '}');
          if (envGrp && envs.has(envGrp.value.trim())) {
            const def = envs.get(envGrp.value.trim())!;
            out += expandMacros(def.endCode, macros, envs, line, diagnostics, depth + 1);
            line += src.slice(i, envGrp.next).match(/\n/g)?.length ?? 0;
            i = envGrp.next;
            continue;
          }
        } else if (macros.has(name)) {
          const def = macros.get(name)!;
          let p = end;
          const args: string[] = [];
          if (def.defaultOpt !== undefined) {
            const opt = readBalanced(src, p, '[', ']');
            if (opt) {
              args.push(opt.value);
              p = opt.next;
            } else {
              args.push(def.defaultOpt);
            }
          }
          while (args.length < def.argCount) {
            const arg = readArg(src, p);
            if (!arg) break;
            args.push(arg.value);
            p = arg.next;
          }
          const substituted = substituteMacroArgs(def.body, args);
          out += expandMacros(substituted, macros, envs, line, diagnostics, depth + 1);
          line += src.slice(i, p).match(/\n/g)?.length ?? 0;
          i = p;
          continue;
        }

        out += src.slice(i, end);
        i = end;
        continue;
      }

      // Escaped single symbol
      out += src.slice(i, Math.min(src.length, i + 2));
      if (src[i + 1] === '\n') line += 1;
      i += 2;
      continue;
    }

    out += src[i];
    i += 1;
  }

  return out;
}

/* ============================================================================
   Inline + Block Renderer
   ============================================================================ */

interface ScopeStyle {
  size?: string;
  bold?: boolean;
  italic?: boolean;
  sc?: boolean;
  tt?: boolean;
  sf?: boolean;
  rm?: boolean;
  color?: string;
}

interface RenderCtx {
  colors: Map<string, string>;
  sectionStyle: ParsedPreamble['sectionStyle'];
  diagnostics: LatexDiagnostic[];
  detectedTitle: string;
}

const SIZE_CLASS: Record<string, string> = {
  Huge: 'lx-sz-Huge',
  huge: 'lx-sz-huge',
  LARGE: 'lx-sz-LARGE',
  Large: 'lx-sz-Large',
  large: 'lx-sz-large',
  normalsize: 'lx-sz-normalsize',
  small: 'lx-sz-small',
  footnotesize: 'lx-sz-footnotesize',
  scriptsize: 'lx-sz-scriptsize',
  tiny: 'lx-sz-tiny',
};

function wrapWithScope(html: string, scope: ScopeStyle): string {
  if (!html) return '';
  const classes: string[] = [];
  if (scope.size && SIZE_CLASS[scope.size]) classes.push(SIZE_CLASS[scope.size]);
  if (scope.bold) classes.push('lx-bf');
  if (scope.italic) classes.push('lx-it');
  if (scope.sc) classes.push('lx-sc');
  if (scope.tt) classes.push('lx-tt');
  if (scope.sf) classes.push('lx-sf');
  if (scope.rm) classes.push('lx-rm');
  const style = scope.color ? ` style="color:${escHtml(scope.color)}"` : '';
  if (!classes.length && !style) return html;
  return `<span${classes.length ? ` class="${classes.join(' ')}"` : ''}${style}>${html}</span>`;
}

function renderInlineMath(mathSrc: string): string {
  let out = '';
  let i = 0;
  while (i < mathSrc.length) {
    const ch = mathSrc[i];
    if (ch === '\\') {
      let end = i + 1;
      if (end < mathSrc.length && /[a-zA-Z]/.test(mathSrc[end])) {
        while (end < mathSrc.length && /[a-zA-Z]/.test(mathSrc[end])) end += 1;
        const cmd = mathSrc.slice(i + 1, end);
        const symbols: Record<string, string> = {
          cdot: '·',
          bullet: '•',
          circ: '∘',
          ast: '*',
          times: '×',
          div: '÷',
          pm: '±',
          to: '→',
          rightarrow: '→',
          leftarrow: '←',
          leftrightarrow: '↔',
          Rightarrow: '⇒',
          sim: '~',
          approx: '≈',
          le: '≤',
          leq: '≤',
          ge: '≥',
          geq: '≥',
          neq: '≠',
          mid: '|',
          vert: '|',
          Vert: '‖',
          dots: '…',
          ldots: '…',
          infty: '∞',
          alpha: 'α',
          beta: 'β',
          gamma: 'γ',
          delta: 'δ',
          lambda: 'λ',
          sigma: 'σ',
          mu: 'μ',
          pi: 'π',
        };
        if (symbols[cmd]) {
          out += escHtml(symbols[cmd]);
        } else if (cmd === 'text' || cmd === 'textrm' || cmd === 'mathbf' || cmd === 'mathrm') {
          const grp = readBalanced(mathSrc, end, '{', '}');
          if (grp) {
            out += cmd === 'mathbf' ? `<strong>${escHtml(grp.value)}</strong>` : escHtml(grp.value);
            i = grp.next;
            continue;
          }
        }
        i = end;
        continue;
      }
      const sym = mathSrc[i + 1] ?? '';
      if (sym === '|' || sym === '%') out += escHtml(sym);
      else if (sym === '$') out += '$';
      else if (sym === ',') out += ' ';
      i += 2;
      continue;
    }
    if (ch === '^' || ch === '_') {
      const tag = ch === '^' ? 'sup' : 'sub';
      const arg = readArg(mathSrc, i + 1);
      if (arg) {
        out += `<${tag}>${escHtml(arg.value)}</${tag}>`;
        i = arg.next;
        continue;
      }
    }
    if (ch === '{' || ch === '}') {
      i += 1;
      continue;
    }
    out += escHtml(ch);
    i += 1;
  }
  return out;
}

/** Splits top-level segments by delimiter token without crossing braces or nested environments. */
function splitTopLevel(src: string, matchFn: (src: string, idx: number) => number | null): string[] {
  const parts: string[] = [];
  let braceDepth = 0;
  let envDepth = 0;
  let start = 0;
  let i = 0;

  while (i < src.length) {
    if (src[i] === '\\') {
      if (braceDepth === 0 && envDepth === 0) {
        const matchLen = matchFn(src, i);
        if (matchLen && matchLen > 0) {
          parts.push(src.slice(start, i));
          i += matchLen;
          start = i;
          continue;
        }
      }
      if (src.startsWith('\\begin{', i)) {
        envDepth += 1;
        i += 7;
        continue;
      }
      if (src.startsWith('\\end{', i)) {
        envDepth = Math.max(0, envDepth - 1);
        i += 5;
        continue;
      }
      i += 2;
      continue;
    }

    if (src[i] === '{') braceDepth += 1;
    else if (src[i] === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (braceDepth === 0 && envDepth === 0) {
      const matchLen = matchFn(src, i);
      if (matchLen && matchLen > 0) {
        parts.push(src.slice(start, i));
        i += matchLen;
        start = i;
        continue;
      }
    }
    i += 1;
  }

  parts.push(src.slice(start));
  return parts;
}

function findMatchingEnvEnd(src: string, startPos: number, envName: string): { contentEnd: number; fullEnd: number } | null {
  let depth = 1;
  let i = startPos;
  while (i < src.length) {
    if (src[i] === '\\') {
      if (src.startsWith('\\begin{', i)) {
        const grp = readBalanced(src, i + '\\begin'.length, '{', '}');
        if (grp) {
          if (grp.value.trim() === envName) depth += 1;
          i = grp.next;
          continue;
        }
      } else if (src.startsWith('\\end{', i)) {
        const grp = readBalanced(src, i + '\\end'.length, '{', '}');
        if (grp) {
          if (grp.value.trim() === envName) {
            depth -= 1;
            if (depth === 0) {
              return { contentEnd: i, fullEnd: grp.next };
            }
          }
          i = grp.next;
          continue;
        }
      }
      i += 2;
      continue;
    }
    i += 1;
  }
  return null;
}

function parseTabularCols(rawSpec: string): ('left' | 'center' | 'right')[] {
  const cols: ('left' | 'center' | 'right')[] = [];
  let i = 0;
  while (i < rawSpec.length) {
    const ch = rawSpec[i];
    if (ch === '@' || ch === '!') {
      const grp = readBalanced(rawSpec, i + 1, '{', '}');
      if (grp) {
        i = grp.next;
        continue;
      }
    }
    if (ch === 'p' || ch === 'm' || ch === 'b') {
      const grp = readBalanced(rawSpec, i + 1, '{', '}');
      if (grp) {
        cols.push('left');
        i = grp.next;
        continue;
      }
    }
    if (ch === 'l' || ch === 'X') cols.push('left');
    else if (ch === 'c') cols.push('center');
    else if (ch === 'r') cols.push('right');
    i += 1;
  }
  return cols;
}

function renderTabular(
  body: string,
  colSpecRaw: string,
  fillWidth: boolean,
  ctx: RenderCtx,
): string {
  const cols = parseTabularCols(colSpecRaw);
  const rawRows = splitTopLevel(body, (s, idx) => {
    if (s[idx] === '\\' && s[idx + 1] === '\\') {
      let end = idx + 2;
      const opt = readBalanced(s, end, '[', ']');
      if (opt) end = opt.next;
      return end - idx;
    }
    return null;
  });

  const rows: { tds: string; top: boolean; bottom: boolean }[] = [];
  let pendingTopRule = false;
  for (const rawRow of rawRows) {
    let row = rawRow.trim();
    if (!row) continue;

    let hasTop = pendingTopRule;
    pendingTopRule = false;
    let hasBottom = false;

    while (/^\\(hline|toprule)\b/.test(row)) {
      hasTop = true;
      row = row.replace(/^\\(hline|toprule)\b\s*/, '');
    }
    row = row.replace(/\\(hline|toprule|midrule|bottomrule)\b/g, () => {
      hasBottom = true;
      return '';
    });
    row = row.replace(/\\cline\{[^}]*\}/g, '');
    row = row.trim();
    if (!row) {
      if (hasBottom || hasTop) {
        if (rows.length > 0) rows[rows.length - 1].bottom = true;
        else pendingTopRule = true;
      }
      continue;
    }

    const cells = splitTopLevel(row, (s, idx) => (s[idx] === '&' ? 1 : null));
    const tds = cells
      .map((cell, idx) => {
        const align = cols[idx] ?? 'left';
        const inner = renderFragment(cell.trim(), ctx, {}, false);
        return `<td class="lx-td lx-align-${align}">${inner}</td>`;
      })
      .join('');
    rows.push({ tds, top: hasTop, bottom: hasBottom });
  }

  const rowsHtml = rows.map((r) => {
    const classes: string[] = [];
    if (r.top) classes.push('lx-tr-top-ruled');
    if (r.bottom) classes.push('lx-tr-ruled');
    return `<tr${classes.length ? ` class="${classes.join(' ')}"` : ''}>${r.tds}</tr>`;
  });

  return `<table class="lx-table${fillWidth ? ' lx-table--fill' : ''}"><tbody>${rowsHtml.join('')}</tbody></table>`;
}

function renderList(body: string, ordered: boolean, optRaw: string, ctx: RenderCtx): string {
  const isUnlisted =
    /label\s*=\s*\{\s*\}/.test(optRaw) ||
    (/leftmargin\s*=\s*0(?:in|pt|mm|cm)?/.test(optRaw) && /label\s*=/.test(optRaw));

  let items = splitTopLevel(body, (s, idx) => {
    if (/^\\item(?![a-zA-Z])/.test(s.slice(idx))) {
      return 5;
    }
    return null;
  });

  // Handle Jake's Resume pattern where `\small{\item{...}}` wraps `\item` in a size group
  if (items.length <= 1 && /\\item(?![a-zA-Z])/.test(body)) {
    const unwrapped = body.replace(
      /\\(?:small|footnotesize|scriptsize|large|normalsize)\s*\{([\s\S]*)\}\s*$/m,
      '$1',
    );
    const retry = splitTopLevel(unwrapped, (s, idx) =>
      /^\\item(?![a-zA-Z])/.test(s.slice(idx)) ? 5 : null,
    );
    if (retry.length > 1) items = retry;
  }

  // Skip leading whitespace before first \item
  const contentItems = items.slice(1).map((itemRaw) => {
    let text = itemRaw;
    let customLabel = '';
    const opt = readBalanced(text, 0, '[', ']');
    if (opt && text.slice(0, opt.next).trimStart().startsWith('[')) {
      customLabel = opt.value.trim();
      text = text.slice(opt.next);
    }
    const rendered = renderFragment(text.trim(), ctx, {}, true);
    if (customLabel) {
      return `<li class="lx-li-custom"><span class="lx-li-label">${renderFragment(customLabel, ctx, {}, false)}</span><span class="lx-li-body">${rendered}</span></li>`;
    }
    return `<li>${rendered}</li>`;
  });

  const tag = ordered ? 'ol' : 'ul';
  const cls = ordered
    ? 'lx-list lx-enumerate'
    : `lx-list lx-itemize${isUnlisted ? ' lx-itemize--unlisted' : ''}`;
  return `<${tag} class="${cls}">${contentItems.join('')}</${tag}>`;
}

function renderSectionHeading(titleSrc: string, level: 2 | 3, ctx: RenderCtx): string {
  const titleHtml = renderFragment(titleSrc.trim(), ctx, {}, false);
  if (level === 3) {
    return `<h3 class="lx-subsection">${titleHtml}</h3>`;
  }
  const classes = ['lx-section'];
  if (ctx.sectionStyle.rule) classes.push('lx-section--ruled');
  if (ctx.sectionStyle.smallCaps) classes.push('lx-sc');
  if (ctx.sectionStyle.uppercase) classes.push('lx-upper');
  if (ctx.sectionStyle.centered) classes.push('lx-center');
  const style = ctx.sectionStyle.color ? ` style="color:${escHtml(ctx.sectionStyle.color)};border-color:${escHtml(ctx.sectionStyle.color)}"` : '';
  return `<h2 class="${classes.join(' ')}"${style}>${titleHtml}</h2>`;
}

function parseTikzPt(raw: string): number {
  const m = /(-?(?:\d+(?:\.\d+)?|\.\d+))\s*(pt|mm|cm|in|em|ex)?/i.exec(raw.trim());
  if (!m) return 0;
  const val = parseFloat(m[1]);
  const unit = (m[2] ?? 'pt').toLowerCase();
  if (unit === 'mm') return val * 2.83465;
  if (unit === 'cm') return val * 28.3465;
  if (unit === 'in') return val * 72;
  if (unit === 'em') return val * 10;
  if (unit === 'ex') return val * 5;
  return val;
}

/**
 * Converts simple TikZ vector badges (like Codeforces bar icons drawn via
 * `\fill[color] (x1,y1) rectangle (x2,y2);`) into crisp inline SVG, and
 * silently drops unsupported TikZ scripts so raw coordinates never leak.
 */
function renderTikzPicture(envBody: string, ctx: RenderCtx): string {
  const rects: { x1: number; y1: number; x2: number; y2: number; color: string }[] = [];
  const fillRe =
    /\\fill(?:\[([^\]]*)\])?\s*\(\s*([^,)]+)\s*,\s*([^)]+)\s*\)\s*rectangle\s*\(\s*([^,)]+)\s*,\s*([^)]+)\s*\)\s*;/g;
  let m: RegExpExecArray | null;
  while ((m = fillRe.exec(envBody)) !== null) {
    const x1 = parseTikzPt(m[2]);
    const y1 = parseTikzPt(m[3]);
    const x2 = parseTikzPt(m[4]);
    const y2 = parseTikzPt(m[5]);
    const colorOpt = (m[1] ?? '').split(',')[0].trim();
    const color = (colorOpt ? resolveNamedColor(colorOpt, ctx.colors) : null) ?? 'currentColor';
    rects.push({
      x1: Math.min(x1, x2),
      y1: Math.min(y1, y2),
      x2: Math.max(x1, x2),
      y2: Math.max(y1, y2),
      color,
    });
  }

  if (!rects.length) return '';

  const minX = Math.min(...rects.map((r) => r.x1));
  const minY = Math.min(...rects.map((r) => r.y1));
  const maxX = Math.max(...rects.map((r) => r.x2));
  const maxY = Math.max(...rects.map((r) => r.y2));
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);

  const svgRects = rects
    .map((r) => {
      const rx = (r.x1 - minX).toFixed(2);
      const ry = (maxY - r.y2).toFixed(2);
      const rw = Math.max(0.5, r.x2 - r.x1).toFixed(2);
      const rh = Math.max(0.5, r.y2 - r.y1).toFixed(2);
      return `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="0.3" fill="${escHtml(r.color)}"/>`;
    })
    .join('');

  return `<svg class="lx-icon" viewBox="0 0 ${width.toFixed(2)} ${height.toFixed(2)}" aria-hidden="true">${svgRects}</svg>`;
}

function renderInlineLine(lineSrc: string, ctx: RenderCtx, inherited: ScopeStyle): string {
  // Check for top-level \hfill within this line
  const hfillParts = splitTopLevel(lineSrc, (s, idx) =>
    /^\\hfill(?![a-zA-Z])/.test(s.slice(idx)) ? 6 : null,
  );
  if (hfillParts.length > 1) {
    const renderedParts = hfillParts.map(
      (part) => `<span class="lx-hfill-cell">${renderInlineTokens(part.trim(), ctx, { ...inherited })}</span>`,
    );
    return `<span class="lx-hfill-row">${renderedParts.join('')}</span>`;
  }
  return renderInlineTokens(lineSrc, ctx, { ...inherited });
}

const ACCENT_MAP: Record<string, Record<string, string>> = {
  "'": { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', y: 'ý', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú', Y: 'Ý' },
  '`': { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', A: 'À', E: 'È', I: 'Ì', O: 'Ò', U: 'Ù' },
  '^': { a: 'â', e: 'ê', i: 'î', o: 'ô', u: 'û', A: 'Â', E: 'Ê', I: 'Î', O: 'Ô', U: 'Û' },
  '"': { a: 'ä', e: 'ë', i: 'ï', o: 'ö', u: 'ü', y: 'ÿ', A: 'Ä', E: 'Ë', I: 'Ï', O: 'Ö', U: 'Ü' },
  '~': { a: 'ã', n: 'ñ', o: 'õ', A: 'Ã', N: 'Ñ', O: 'Õ' },
};

function renderInlineTokens(src: string, ctx: RenderCtx, initialScope: ScopeStyle): string {
  let out = '';
  let scope: ScopeStyle = { ...initialScope };
  let buf = '';

  const flushBuf = (): void => {
    if (!buf) return;
    out += wrapWithScope(buf, scope);
    buf = '';
  };

  let i = 0;
  while (i < src.length) {
    const ch = src[i];

    // Non-breaking space
    if (ch === '~') {
      buf += '&nbsp;';
      i += 1;
      continue;
    }

    // Typographic dashes and quotes
    if (src.startsWith('---', i)) {
      buf += '—';
      i += 3;
      continue;
    }
    if (src.startsWith('--', i)) {
      buf += '–';
      i += 2;
      continue;
    }
    if (src.startsWith('``', i)) {
      buf += '“';
      i += 2;
      continue;
    }
    if (src.startsWith("''", i)) {
      buf += '”';
      i += 2;
      continue;
    }

    // Inline math $...$
    if (ch === '$') {
      const closeIdx = src.indexOf('$', i + 1);
      if (closeIdx !== -1) {
        buf += renderInlineMath(src.slice(i + 1, closeIdx));
        i = closeIdx + 1;
        continue;
      }
    }

    // Group { ... }
    if (ch === '{') {
      const grp = readBalanced(src, i, '{', '}');
      if (grp) {
        flushBuf();
        out += renderInlineTokens(grp.value, ctx, { ...scope });
        i = grp.next;
        continue;
      }
    }

    if (ch === '\\') {
      // Escaped punctuation / line break
      if (i + 1 < src.length && !/[a-zA-Z]/.test(src[i + 1])) {
        const sym = src[i + 1];
        if (sym === '\\') {
          let next = i + 2;
          const opt = readBalanced(src, next, '[', ']');
          if (opt) next = opt.next;
          flushBuf();
          out += '<br />';
          i = next;
          continue;
        }
        if (ACCENT_MAP[sym]) {
          const arg = readArg(src, i + 2);
          if (arg) {
            const letter = arg.value.trim();
            if (ACCENT_MAP[sym][letter]) {
              buf += ACCENT_MAP[sym][letter];
              i = arg.next;
              continue;
            }
          }
        }
        const escaped: Record<string, string> = {
          '&': '&amp;',
          '%': '%',
          $: '$',
          '#': '#',
          _: '_',
          '{': '{',
          '}': '}',
          ' ': ' ',
          ',': '&thinsp;',
          ';': ' ',
          '!': '',
          '-': '',
        };
        buf += escaped[sym] ?? escHtml(sym);
        i += 2;
        continue;
      }

      let end = i + 1;
      while (end < src.length && /[a-zA-Z]/.test(src[end])) end += 1;
      const cmd = src.slice(i + 1, end);

      // Optional star (e.g. \vspace*{...})
      if (src[end] === '*') end += 1;

      // Formatting wrappers taking 1 arg
      if (
        ['textbf', 'textit', 'emph', 'textsc', 'underline', 'texttt', 'textsf', 'textrm', 'MakeUppercase', 'uppercase', 'textnormal', 'mbox', 'hbox', 'text', 'textmd', 'textup'].includes(
          cmd,
        )
      ) {
        const arg = readArg(src, end);
        if (arg) {
          flushBuf();
          const inner = renderInlineTokens(arg.value, ctx, {});
          if (cmd === 'textbf') out += `<strong>${inner}</strong>`;
          else if (cmd === 'textit' || cmd === 'emph') out += `<em>${inner}</em>`;
          else if (cmd === 'textsc') out += `<span class="lx-sc">${inner}</span>`;
          else if (cmd === 'underline') out += `<span class="lx-ul">${inner}</span>`;
          else if (cmd === 'texttt') out += `<code class="lx-tt">${inner}</code>`;
          else if (cmd === 'textsf') out += `<span class="lx-sf">${inner}</span>`;
          else if (cmd === 'textrm') out += `<span class="lx-rm">${inner}</span>`;
          else if (cmd === 'MakeUppercase' || cmd === 'uppercase') out += `<span class="lx-upper">${inner}</span>`;
          else out += inner;
          if (!ctx.detectedTitle && scope.size === 'Huge') {
            ctx.detectedTitle = arg.value.replace(/\\[a-zA-Z]+/g, '').replace(/[{}]/g, '').trim();
          }
          i = arg.next;
          continue;
        }
      }

      if (
        ['phantom', 'vphantom', 'hphantom', 'label', 'pagestyle', 'thispagestyle', 'input', 'include', 'hyphenation', 'urlstyle', 'bibliographystyle', 'pagenumbering'].includes(
          cmd,
        )
      ) {
        const arg = readBalanced(src, end, '{', '}');
        if (arg) {
          i = arg.next;
          continue;
        }
      }

      if (cmd === 'raisebox') {
        const distArg = readBalanced(src, end, '{', '}');
        if (distArg) {
          let p = distArg.next;
          const optH = readBalanced(src, p, '[', ']');
          if (optH && src.slice(p, optH.next).trimStart().startsWith('[')) {
            p = optH.next;
            const optD = readBalanced(src, p, '[', ']');
            if (optD && src.slice(p, optD.next).trimStart().startsWith('[')) p = optD.next;
          }
          const contentArg = readArg(src, p);
          if (contentArg) {
            flushBuf();
            out += renderInlineTokens(contentArg.value, ctx, { ...scope });
            i = contentArg.next;
            continue;
          }
        }
      }

      if (cmd === 'begin') {
        const envGrp = readBalanced(src, end, '{', '}');
        if (envGrp) {
          const envName = envGrp.value.trim();
          const bounds = findMatchingEnvEnd(src, envGrp.next, envName);
          if (bounds) {
            if (envName === 'tikzpicture') {
              flushBuf();
              out += renderTikzPicture(src.slice(envGrp.next, bounds.contentEnd), ctx);
              i = bounds.fullEnd;
              continue;
            }
          }
        }
      }

      if (['setlength', 'addtolength', 'setcounter'].includes(cmd)) {
        const arg1 = readArg(src, end);
        if (arg1) {
          const arg2 = readArg(src, arg1.next);
          i = arg2 ? arg2.next : arg1.next;
          continue;
        }
      }

      if (cmd === 'href') {
        const urlArg = readBalanced(src, end, '{', '}');
        if (urlArg) {
          const textArg = readBalanced(src, urlArg.next, '{', '}');
          if (textArg) {
            flushBuf();
            const safeUrl = sanitizeHref(urlArg.value);
            const label = renderInlineTokens(textArg.value, ctx, { ...scope });
            out += safeUrl
              ? `<a class="lx-link" href="${escHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${label}</a>`
              : label;
            i = textArg.next;
            continue;
          }
        }
      }

      if (cmd === 'url') {
        const urlArg = readBalanced(src, end, '{', '}');
        if (urlArg) {
          flushBuf();
          const safeUrl = sanitizeHref(urlArg.value);
          const text = escHtml(urlArg.value.replace(/\\([%#&_])/g, '$1').trim());
          out += safeUrl
            ? `<a class="lx-link" href="${escHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${text}</a>`
            : text;
          i = urlArg.next;
          continue;
        }
      }

      if (cmd === 'textcolor') {
        const colArg = readBalanced(src, end, '{', '}');
        if (colArg) {
          const textArg = readBalanced(src, colArg.next, '{', '}');
          if (textArg) {
            flushBuf();
            const hex = resolveNamedColor(colArg.value, ctx.colors);
            out += renderInlineTokens(textArg.value, ctx, {
              ...scope,
              ...(hex ? { color: hex } : {}),
            });
            i = textArg.next;
            continue;
          }
        }
      }

      if (cmd === 'color') {
        const colArg = readBalanced(src, end, '{', '}');
        if (colArg) {
          flushBuf();
          const hex = resolveNamedColor(colArg.value, ctx.colors);
          if (hex) scope.color = hex;
          i = colArg.next;
          continue;
        }
      }

      // Scoped size & font declarations
      if (SIZE_CLASS[cmd]) {
        flushBuf();
        scope.size = cmd;
        i = skipWs(src, end);
        continue;
      }
      if (cmd === 'bfseries' || cmd === 'bf') {
        flushBuf();
        scope.bold = true;
        i = skipWs(src, end);
        continue;
      }
      if (cmd === 'itshape' || cmd === 'it' || cmd === 'em' || cmd === 'slshape') {
        flushBuf();
        scope.italic = true;
        i = skipWs(src, end);
        continue;
      }
      if (cmd === 'scshape' || cmd === 'sc') {
        flushBuf();
        scope.sc = true;
        i = skipWs(src, end);
        continue;
      }
      if (cmd === 'ttfamily' || cmd === 'tt') {
        flushBuf();
        scope.tt = true;
        i = skipWs(src, end);
        continue;
      }
      if (cmd === 'sffamily') {
        flushBuf();
        scope.sf = true;
        i = skipWs(src, end);
        continue;
      }
      if (cmd === 'rmfamily') {
        flushBuf();
        scope.rm = true;
        i = skipWs(src, end);
        continue;
      }

      // Special glyphs & symbols
      const textCommands: Record<string, string> = {
        textbar: '|',
        textbullet: '•',
        textbackslash: '\\',
        textasciitilde: '~',
        textasciicircum: '^',
        textendash: '–',
        textemdash: '—',
        textquoteleft: '‘',
        textquoteright: '’',
        textquotedblleft: '“',
        textquotedblright: '”',
        textless: '<',
        textgreater: '>',
        textregistered: '®',
        textcopyright: '©',
        texttrademark: '™',
        textdegree: '°',
        LaTeX: 'LaTeX',
        TeX: 'TeX',
        today: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        newline: '<br />',
        enskip: ' ',
        enspace: ' ',
        thinspace: ' ',
      };
      if (textCommands[cmd] !== undefined) {
        if (cmd === 'newline') {
          flushBuf();
          out += '<br />';
        } else {
          buf += escHtml(textCommands[cmd]);
        }
        i = end;
        continue;
      }

      if (ICONS[cmd]) {
        flushBuf();
        out += `<svg class="lx-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[cmd]}</svg>`;
        i = end;
        continue;
      }

      if (cmd === 'faIcon') {
        const iconArg = readBalanced(src, end, '{', '}');
        if (iconArg) {
          const key = `fa${iconArg.value.trim().replace(/(?:^|-)([a-z])/g, (_, c) => c.toUpperCase())}`;
          if (ICONS[key]) {
            flushBuf();
            out += `<svg class="lx-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[key]}</svg>`;
          }
          i = iconArg.next;
          continue;
        }
      }

      if (cmd === 'quad') {
        buf += '<span class="lx-quad"></span>';
        i = end;
        continue;
      }
      if (cmd === 'qquad') {
        buf += '<span class="lx-qquad"></span>';
        i = end;
        continue;
      }

      if (cmd === 'hspace') {
        const lenArg = readBalanced(src, end, '{', '}');
        if (lenArg) {
          const mm = Math.min(40, Math.max(0, parseLengthMm(lenArg.value, 2)));
          flushBuf();
          out += `<span style="display:inline-block;width:${mm}mm"></span>`;
          i = lenArg.next;
          continue;
        }
      }

      if (cmd === 'vspace') {
        const lenArg = readBalanced(src, end, '{', '}');
        if (lenArg) {
          const mm = parseLengthMm(lenArg.value, 0);
          if (mm > 0.2 && (!out || out.endsWith('<br />'))) {
            flushBuf();
            out += `<span class="lx-vspace" style="height:${Math.min(12, mm).toFixed(2)}mm"></span>`;
          }
          i = lenArg.next;
          continue;
        }
      }

      if (cmd === 'rule') {
        const wArg = readBalanced(src, end, '{', '}');
        if (wArg) {
          const hArg = readBalanced(src, wArg.next, '{', '}');
          if (hArg) {
            flushBuf();
            out += '<hr class="lx-rule" />';
            i = hArg.next;
            continue;
          }
        }
      }

      if (cmd === 'hrule' || cmd === 'titlerule' || cmd === 'hrulefill') {
        flushBuf();
        out += '<hr class="lx-rule" />';
        i = end;
        continue;
      }

      if (['noindent', 'raggedright', 'raggedleft', 'centering', 'hfill', 'par', 'smallskip', 'medskip', 'bigskip'].includes(cmd)) {
        if (cmd === 'par' || cmd === 'smallskip' || cmd === 'medskip' || cmd === 'bigskip') {
          flushBuf();
          out += '<br />';
        }
        i = skipWs(src, end);
        continue;
      }

      // Unknown 0-arg or 1-arg command fallback: preserve plain arg text if immediately braced
      i = end;
      continue;
    }

    // Collapse internal newlines/whitespace inside an inline run
    if (/\s/.test(ch)) {
      if (!buf.endsWith(' ') && buf.length > 0) buf += ' ';
      i += 1;
      continue;
    }

    if (!ctx.detectedTitle && scope.size === 'Huge' && /\S/.test(ch)) {
      const rest = src.slice(i).replace(/\\[a-zA-Z]+/g, '').replace(/[{}]/g, '').trim();
      if (rest) ctx.detectedTitle = rest.split('\n')[0].trim();
    }

    buf += escHtml(ch);
    i += 1;
  }

  flushBuf();
  return out;
}

function renderParagraphText(
  raw: string,
  ctx: RenderCtx,
  inherited: ScopeStyle,
  wrapParagraph: boolean,
): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Split explicit \\ line breaks into lines so \hfill can align each row independently
  const lines = splitTopLevel(trimmed, (s, idx) => {
    if (s[idx] === '\\' && s[idx + 1] === '\\') {
      let end = idx + 2;
      const opt = readBalanced(s, end, '[', ']');
      if (opt) end = opt.next;
      return end - idx;
    }
    return null;
  });

  const renderedLines = lines
    .map((line) => renderInlineLine(line.trim(), ctx, inherited))
    .filter(Boolean);

  if (!renderedLines.length) return '';
  const inner = renderedLines.join('<br />');
  return wrapParagraph ? `<p class="lx-p">${inner}</p>` : inner;
}

function parseMinipageWidth(raw: string): string {
  const frac = /(\d*\.?\d+)\s*\\(?:textwidth|linewidth|columnwidth)/.exec(raw);
  if (frac) {
    const pct = Math.min(100, Math.max(10, parseFloat(frac[1]) * 100));
    return `${pct.toFixed(1)}%`;
  }
  if (/\\(?:textwidth|linewidth|columnwidth)/.test(raw)) return '100%';
  const mm = parseLengthMm(raw, 0);
  if (mm > 0) return `${Math.min(200, Math.max(15, mm)).toFixed(1)}mm`;
  return 'auto';
}

function renderSingleMinipage(envBody: string, ctx: RenderCtx, inherited: ScopeStyle): string {
  let p = 0;
  const posOpt = readBalanced(envBody, p, '[', ']');
  if (posOpt && envBody.slice(p, posOpt.next).trimStart().startsWith('[')) {
    p = posOpt.next;
  }
  const widthGrp = readBalanced(envBody, p, '{', '}');
  const widthCss = widthGrp ? parseMinipageWidth(widthGrp.value) : 'auto';
  const innerBody = widthGrp ? envBody.slice(widthGrp.next) : envBody;
  const style = widthCss !== 'auto' ? ` style="flex:0 0 ${widthCss};width:${widthCss}"` : '';
  return `<div class="lx-minipage"${style}>${renderFragment(innerBody, ctx, inherited, true)}</div>`;
}

function renderFragment(
  src: string,
  ctx: RenderCtx,
  inherited: ScopeStyle,
  wrapParagraphs: boolean,
): string {
  const out: string[] = [];
  let textStart = 0;
  let i = 0;

  const flushText = (endIdx: number): void => {
    const chunk = src.slice(textStart, endIdx);
    if (!chunk.trim()) return;
    // Split on blank lines or \par into paragraphs
    const paras = chunk.split(/\n\s*\n|\\par(?![a-zA-Z])/);
    for (const p of paras) {
      const rendered = renderParagraphText(p, ctx, inherited, wrapParagraphs);
      if (rendered) out.push(rendered);
    }
  };

  while (i < src.length) {
    if (src[i] === '{') {
      const grp = readBalanced(src, i, '{', '}');
      if (grp) {
        // Never split an argument brace group (e.g. \href{url}{...}) at block level;
        // only unwrap standalone block groups containing non-inline block commands.
        const before = src.slice(textStart, i).trimEnd();
        const isCmdArg = before.length > 0 && /[}a-zA-Z*\]]$/.test(before);
        if (
          !isCmdArg &&
          /\\(section|subsection|hrule|vspace|centerline|newpage|clearpage|pagebreak)\b|\\begin\{(?!tikzpicture\b)/.test(
            grp.value,
          )
        ) {
          flushText(i);
          out.push(renderFragment(grp.value, ctx, { ...inherited }, wrapParagraphs));
          i = grp.next;
          textStart = i;
          continue;
        }
        i = grp.next;
        continue;
      }
    }

    if (src[i] === '\\') {
      const rest = src.slice(i);

      // \section*{...} / \section{...}
      const secMatch = /^\\(section|subsection)(\*)?/.exec(rest);
      if (secMatch) {
        let p = i + secMatch[0].length;
        const arg = readBalanced(src, p, '{', '}');
        if (arg) {
          flushText(i);
          out.push(renderSectionHeading(arg.value, secMatch[1] === 'section' ? 2 : 3, ctx));
          i = arg.next;
          textStart = i;
          continue;
        }
      }

      // \centerline{...}
      if (/^\\centerline(?![a-zA-Z])/.test(rest)) {
        const arg = readBalanced(src, i + '\\centerline'.length, '{', '}');
        if (arg) {
          flushText(i);
          out.push(
            `<div class="lx-center">${renderParagraphText(arg.value, ctx, inherited, false)}</div>`,
          );
          i = arg.next;
          textStart = i;
          continue;
        }
      }

      // Explicit page breaks (\newpage, \clearpage, \pagebreak)
      const pbMatch = /^\\(newpage|clearpage|pagebreak)(?![a-zA-Z])/.exec(rest);
      if (pbMatch) {
        flushText(i);
        out.push('<div class="lx-page-break" aria-hidden="true"></div>');
        i += pbMatch[0].length;
        textStart = i;
        continue;
      }

      // \hrule / \titlerule / \noindent\rule{\textwidth}{...}
      if (/^\\(hrule|titlerule)(?![a-zA-Z])/.test(rest)) {
        flushText(i);
        out.push('<hr class="lx-rule" />');
        i += rest.startsWith('\\titlerule') ? 10 : 6;
        textStart = i;
        continue;
      }

      if (/^\\vspace\*?/.test(rest)) {
        const len = readBalanced(src, i + (rest.startsWith('\\vspace*') ? 8 : 7), '{', '}');
        if (len) {
          const mm = parseLengthMm(len.value, 0);
          if (mm > 2.5) {
            flushText(i);
            out.push(`<div class="lx-vspace" style="height:${Math.min(24, mm)}mm"></div>`);
            textStart = len.next;
          }
          i = len.next;
          continue;
        }
      }

      // \begin{env}...\end{env}
      if (/^\\begin\{/.test(rest)) {
        const envGrp = readBalanced(src, i + '\\begin'.length, '{', '}');
        if (envGrp) {
          const envName = envGrp.value.trim();
          const bounds = findMatchingEnvEnd(src, envGrp.next, envName);
          if (bounds) {
            // Keep inline tikzpicture inside inline paragraph flow
            if (envName === 'tikzpicture') {
              i = bounds.fullEnd;
              continue;
            }
            flushText(i);
            const envBody = src.slice(envGrp.next, bounds.contentEnd);

            if (envName === 'center' || envName === 'flushleft' || envName === 'flushright') {
              const cls =
                envName === 'center'
                  ? 'lx-center'
                  : envName === 'flushright'
                    ? 'lx-right'
                    : 'lx-left';
              const inner = renderFragment(envBody, ctx, inherited, true);
              out.push(`<div class="${cls}">${inner}</div>`);
            } else if (envName === 'itemize' || envName === 'enumerate') {
              let listBody = envBody;
              let optRaw = '';
              const opt = readBalanced(listBody, 0, '[', ']');
              if (opt && listBody.slice(0, opt.next).trimStart().startsWith('[')) {
                optRaw = opt.value;
                listBody = listBody.slice(opt.next);
              }
              out.push(renderList(listBody, envName === 'enumerate', optRaw, ctx));
            } else if (
              envName === 'tabular*' ||
              envName === 'tabularx' ||
              envName === 'tabular' ||
              envName === 'longtable'
            ) {
              let p = 0;
              let fillWidth = envName === 'tabularx';
              if (envName === 'tabular*' || envName === 'tabularx') {
                const widthGrp = readBalanced(envBody, p, '{', '}');
                if (widthGrp) {
                  fillWidth = fillWidth || /\\textwidth|\\linewidth/.test(widthGrp.value);
                  p = widthGrp.next;
                }
              }
              const posOpt = readBalanced(envBody, p, '[', ']');
              if (posOpt && envBody.slice(p, posOpt.next).trimStart().startsWith('[')) {
                p = posOpt.next;
              }
              const colGrp = readBalanced(envBody, p, '{', '}');
              const colSpec = colGrp ? colGrp.value : 'll';
              const tableBody = colGrp ? envBody.slice(colGrp.next) : envBody;
              fillWidth = fillWidth || /\\extracolsep\{\\fill\}/.test(colSpec);
              out.push(renderTabular(tableBody, colSpec, fillWidth, ctx));
            } else if (envName === 'multicols') {
              const colCountGrp = readBalanced(envBody, 0, '{', '}');
              const count = colCountGrp ? Math.min(4, Math.max(1, parseInt(colCountGrp.value, 10) || 2)) : 2;
              const innerBody = colCountGrp ? envBody.slice(colCountGrp.next) : envBody;
              out.push(
                `<div class="lx-multicols" style="column-count:${count}">${renderFragment(innerBody, ctx, inherited, true)}</div>`,
              );
            } else if (envName === 'minipage') {
              const panes: string[] = [renderSingleMinipage(envBody, ctx, inherited)];
              let lookahead = bounds.fullEnd;
              while (lookahead < src.length) {
                let probe = lookahead;
                // Skip whitespace and horizontal glue (\hfill, \quad, \qquad, \hspace{...}) between sibling minipages
                while (probe < src.length) {
                  if (/\s/.test(src[probe])) {
                    probe += 1;
                    continue;
                  }
                  const glueMatch = /^\\(?:hfill|quad|qquad)(?![a-zA-Z])/.exec(src.slice(probe));
                  if (glueMatch) {
                    probe += glueMatch[0].length;
                    continue;
                  }
                  if (/^\\hspace\*?\{/.test(src.slice(probe))) {
                    const hs = readBalanced(src, probe + (src.startsWith('\\hspace*', probe) ? 8 : 7), '{', '}');
                    if (hs) {
                      probe = hs.next;
                      continue;
                    }
                  }
                  break;
                }
                if (!src.startsWith('\\begin{', probe)) break;
                const nextGrp = readBalanced(src, probe + '\\begin'.length, '{', '}');
                if (!nextGrp || nextGrp.value.trim() !== 'minipage') break;
                const nextBounds = findMatchingEnvEnd(src, nextGrp.next, 'minipage');
                if (!nextBounds) break;
                panes.push(
                  renderSingleMinipage(src.slice(nextGrp.next, nextBounds.contentEnd), ctx, inherited),
                );
                lookahead = nextBounds.fullEnd;
              }
              if (panes.length > 1) {
                out.push(`<div class="lx-minipage-row">${panes.join('')}</div>`);
                i = lookahead;
                textStart = i;
                continue;
              }
              out.push(panes[0]);
            } else {
              // Generic fallback environment: render inner contents
              out.push(renderFragment(envBody, ctx, inherited, true));
            }

            i = bounds.fullEnd;
            textStart = i;
            continue;
          } else {
            ctx.diagnostics.push({
              severity: 'error',
              line: (src.slice(0, i).match(/\n/g)?.length ?? 0) + 1,
              message: `Unclosed environment \\begin{${envName}}.`,
            });
          }
        }
      }

      i += 2;
      continue;
    }

    i += 1;
  }

  flushText(src.length);
  return out.join('\n');
}

export function parseAndRenderLatex(source: string): {
  html: string;
  title: string;
  config: LatexPreambleConfig;
  diagnostics: LatexDiagnostic[];
} {
  const diagnostics: LatexDiagnostic[] = [];
  const cleanSrc = stripComments(source);
  checkBraceBalance(cleanSrc, diagnostics);

  const parsed = parsePreamble(cleanSrc, diagnostics);
  const expanded = expandMacros(
    parsed.bodySource,
    parsed.macros,
    parsed.envs,
    parsed.bodyStartLine,
    diagnostics,
  );

  const ctx: RenderCtx = {
    colors: parsed.colors,
    sectionStyle: parsed.sectionStyle,
    diagnostics,
    detectedTitle: '',
  };

  const bodyHtml = renderFragment(expanded, ctx, {}, true);
  parsed.config.title = ctx.detectedTitle ? `${ctx.detectedTitle} - Resume` : 'LaTeX Resume';

  return {
    html: bodyHtml,
    title: parsed.config.title,
    config: parsed.config,
    diagnostics,
  };
}
