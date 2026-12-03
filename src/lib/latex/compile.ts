import { escHtml, parseAndRenderLatex } from './parser';
import type { LatexCompileResult, LatexPreambleConfig } from './types';

const FONT_STACKS: Record<LatexPreambleConfig['fontFamily'], string> = {
  serif: '"Source Serif 4", Georgia, "Times New Roman", ui-serif, serif',
  sans: '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, monospace',
};

/** CSS custom properties written onto `.resume-sheet.latex-sheet` for both preview and print. */
export function latexSheetStyle(config: LatexPreambleConfig): string {
  return [
    `--lx-pad-top:${config.marginsMm.top}mm`,
    `--lx-pad-right:${config.marginsMm.right}mm`,
    `--lx-pad-bottom:${config.marginsMm.bottom}mm`,
    `--lx-pad-left:${config.marginsMm.left}mm`,
    `--lx-pt:${config.basePt}pt`,
    `--lx-accent:${escHtml(config.accentHex)}`,
    `--lx-font:${FONT_STACKS[config.fontFamily]}`,
  ].join(';');
}

/**
 * Compiles LaTeX source into safe A4 sheet HTML and line-numbered diagnostics.
 * Executes 100% locally in the browser with no external network dependencies.
 */
export function compileLatex(source: string): LatexCompileResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { html, title, config, diagnostics } = parseAndRenderLatex(source);
  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    html,
    title,
    preamble: config,
    diagnostics,
    compileTimeMs: Math.max(0.1, Math.round((ended - started) * 10) / 10),
  };
}

/** Wraps compiled LaTeX HTML in the printable `.resume-sheet.latex-sheet` container. */
export function buildLatexSheetHtml(result: LatexCompileResult): string {
  const cls =
    result.preamble.paper === 'letter'
      ? 'resume-sheet latex-sheet latex-sheet--letter'
      : 'resume-sheet latex-sheet';
  return `<div class="${cls}" style="${latexSheetStyle(result.preamble)}">${result.html}</div>`;
}
