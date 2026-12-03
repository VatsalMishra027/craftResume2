import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo,
  undo,
} from '@codemirror/commands';
import {
  HighlightStyle,
  StreamLanguage,
  bracketMatching,
  syntaxHighlighting,
} from '@codemirror/language';
import { stex } from '@codemirror/legacy-modes/mode/stex';
import { openSearchPanel, searchKeymap } from '@codemirror/search';
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import {
  LATEX_SNIPPETS,
  LATEX_TEMPLATES,
  buildLatexSheetHtml,
  compileLatex,
  latexSheetStyle,
  resolveLatexTemplate,
  resumeToLatex,
  type LatexCompileResult,
  type LatexDiagnostic,
  type LatexTemplateId,
} from '../lib/latex';
import { copyText, downloadBlob, exportFilename, printResumeIframe } from '../lib/export';
import { parsePdfResume } from '../lib/pdf';
import { paginateLatexHtml } from './latex-paginate';
import {
  LATEX_SPLIT_DEFAULT,
  clampLatexSplit,
  isLatexCustomized,
  loadLatexSource,
  loadLatexSplit,
  loadLatexTemplate,
  loadResume,
  saveLatexSource,
  saveLatexSplit,
  saveLatexTemplate,
  setLatexCustomized,
} from '../lib/store';

const latexHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--cm-keyword)', fontWeight: '600' },
  { tag: tags.tagName, color: 'var(--cm-tag)', fontWeight: '600' },
  { tag: tags.atom, color: 'var(--cm-keyword)' },
  { tag: tags.string, color: 'var(--cm-string)' },
  { tag: tags.comment, color: 'var(--cm-comment)', fontStyle: 'italic' },
  { tag: tags.number, color: 'var(--cm-number)' },
  { tag: tags.bracket, color: 'var(--color-ink-muted)' },
]);

const latexEditorTheme = EditorView.theme({
  '&': { height: '100%' },
  '.cm-content': {
    padding: '0.5rem 0.75rem 2.5rem 0.25rem',
    caretColor: 'var(--color-clay)',
  },
  '.cm-line': {
    paddingLeft: '0.35rem',
  },
});

const LATEX_COMPLETIONS: Completion[] = [
  snippetCompletion('\\section{#{Section Title}}', {
    label: '\\section',
    detail: 'Ruled section heading',
    type: 'keyword',
  }),
  snippetCompletion('\\subsection{#{Subsection Title}}', {
    label: '\\subsection',
    detail: 'Subsection heading',
    type: 'keyword',
  }),
  snippetCompletion('\\textbf{#{text}}', {
    label: '\\textbf',
    detail: 'Bold text',
    type: 'function',
  }),
  snippetCompletion('\\textit{#{text}}', {
    label: '\\textit',
    detail: 'Italic text',
    type: 'function',
  }),
  snippetCompletion('\\emph{#{text}}', {
    label: '\\emph',
    detail: 'Emphasized text',
    type: 'function',
  }),
  snippetCompletion('\\underline{#{text}}', {
    label: '\\underline',
    detail: 'Underlined text',
    type: 'function',
  }),
  snippetCompletion('\\textsc{#{text}}', {
    label: '\\textsc',
    detail: 'Small caps text',
    type: 'function',
  }),
  snippetCompletion('\\href{#{https://}}{#{Link Label}}', {
    label: '\\href',
    detail: 'Clickable link',
    type: 'function',
  }),
  snippetCompletion('\\textcolor{#{accent}}{#{text}}', {
    label: '\\textcolor',
    detail: 'Colored text',
    type: 'function',
  }),
  snippetCompletion(
    '\\resumeSubheading\n  {#{Role or Degree}}{#{2024 -- Present}}\n  {#{Company or School}}{#{Location}}',
    {
      label: '\\resumeSubheading',
      detail: '4-part resume header entry',
      type: 'macro',
    },
  ),
  snippetCompletion('\\resumeProjectHeading{\\textbf{#{Project}} $|$ \\emph{#{Tech}}}{#{Link}}', {
    label: '\\resumeProjectHeading',
    detail: 'Project row with right link',
    type: 'macro',
  }),
  snippetCompletion('\\resumeItem{#{Achievement starting with action verb.}}', {
    label: '\\resumeItem',
    detail: 'Resume bullet item',
    type: 'macro',
  }),
  { label: '\\resumeSubHeadingListStart', detail: 'Open entry list', type: 'macro' },
  { label: '\\resumeSubHeadingListEnd', detail: 'Close entry list', type: 'macro' },
  { label: '\\resumeItemListStart', detail: 'Open bullet list', type: 'macro' },
  { label: '\\resumeItemListEnd', detail: 'Close bullet list', type: 'macro' },
  snippetCompletion('\\begin{itemize}[leftmargin=0.15in]\n  \\item #{Bullet text}\n\\end{itemize}', {
    label: '\\begin{itemize}',
    detail: 'Bulleted list environment',
    type: 'keyword',
  }),
  snippetCompletion('\\begin{enumerate}\n  \\item #{Item text}\n\\end{enumerate}', {
    label: '\\begin{enumerate}',
    detail: 'Numbered list environment',
    type: 'keyword',
  }),
  snippetCompletion('\\begin{center}\n  #{Centered content}\n\\end{center}', {
    label: '\\begin{center}',
    detail: 'Centered block',
    type: 'keyword',
  }),
  snippetCompletion(
    '\\begin{tabular*}{\\textwidth}{l@{\\extracolsep{\\fill}}r}\n  \\textbf{#{Left}} & #{Right} \\\\\n\\end{tabular*}',
    {
      label: '\\begin{tabular*}',
      detail: 'Full-width split row table',
      type: 'keyword',
    },
  ),
  snippetCompletion(
    '\\begin{minipage}[t]{0.48\\textwidth}\n  #{Left column}\n\\end{minipage}\n\\hfill\n\\begin{minipage}[t]{0.48\\textwidth}\n  #{Right column}\n\\end{minipage}',
    {
      label: '\\begin{minipage}',
      detail: 'Two-column minipage pair',
      type: 'keyword',
    },
  ),
  { label: '\\hfill', detail: 'Push trailing text right', type: 'keyword' },
  { label: '\\newpage', detail: 'Start a new page', type: 'keyword' },
  { label: '\\pagebreak', detail: 'Break to next page', type: 'keyword' },
  snippetCompletion('\\vspace{#{4pt}}', { label: '\\vspace', detail: 'Vertical space', type: 'keyword' }),
  { label: '\\hrule', detail: 'Horizontal divider rule', type: 'keyword' },
  { label: '\\faEnvelope', detail: 'Envelope icon', type: 'constant' },
  { label: '\\faPhone', detail: 'Phone icon', type: 'constant' },
  { label: '\\faLinkedin', detail: 'LinkedIn icon', type: 'constant' },
  { label: '\\faGithub', detail: 'GitHub icon', type: 'constant' },
  { label: '\\faCode', detail: 'Code icon', type: 'constant' },
  { label: '\\faGlobe', detail: 'Website icon', type: 'constant' },
  { label: '\\faMapMarker', detail: 'Location pin icon', type: 'constant' },
];

function latexCompletionSource(context: CompletionContext): CompletionResult | null {
  const match = context.matchBefore(/\\[a-zA-Z{]*/);
  if (!match || (match.from === match.to && !context.explicit)) return null;
  return {
    from: match.from,
    options: LATEX_COMPLETIONS,
    validFor: /^\\[a-zA-Z{]*$/,
  };
}

const setDiagnosticsEffect = StateEffect.define<LatexDiagnostic[]>();

const diagnosticsField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, tr) {
    let next = decorations.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(setDiagnosticsEffect)) {
        const seenLines = new Set<number>();
        const ranges = effect.value
          .filter((d) => d.line >= 1 && d.line <= tr.state.doc.lines)
          .sort((a, b) => a.line - b.line)
          .filter((d) => {
            if (seenLines.has(d.line)) return false;
            seenLines.add(d.line);
            return true;
          })
          .map((d) => {
            const lineInfo = tr.state.doc.line(d.line);
            return Decoration.line({
              class: d.severity === 'error' ? 'cm-diag-error' : 'cm-diag-warning',
            }).range(lineInfo.from);
          });
        next = Decoration.set(ranges);
      }
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const A4_WIDTH_PX = 793.7008;
const LETTER_WIDTH_PX = 816;
const A4_HEIGHT_PX = 1122.52;
const LETTER_HEIGHT_PX = 1056;

export function initLatexEditor(): void {
  const editorHost = document.querySelector<HTMLElement>('[data-latex-editor]');
  const pagesHost = document.querySelector<HTMLElement>('[data-latex-pages]');
  const previewPane = document.querySelector<HTMLElement>('.pane-preview');
  const grid = document.querySelector<HTMLElement>('.editor-grid');
  if (!editorHost || !pagesHost || !grid) return;

  const statusEl = document.querySelector<HTMLElement>('[data-save-status]');
  const pageCountEl = document.querySelector<HTMLElement>('[data-page-count]');
  const perfEl = document.querySelector<HTMLElement>('[data-latex-perf]');
  const pageNoteEl = document.querySelector<HTMLElement>('[data-page-note]');
  const cursorEl = document.querySelector<HTMLElement>('[data-latex-cursor]');
  const linesEl = document.querySelector<HTMLElement>('[data-latex-lines]');
  const diagBtn = document.querySelector<HTMLButtonElement>('[data-latex-diag-btn]');
  const diagDot = document.querySelector<HTMLElement>('[data-latex-diag-dot]');
  const diagLabel = document.querySelector<HTMLElement>('[data-latex-diag-label]');
  const diagList = document.querySelector<HTMLElement>('[data-latex-diag-list]');
  const templateLabelEl = document.querySelector<HTMLElement>('[data-latex-template-label]');
  const copyLabelEl = document.querySelector<HTMLElement>('[data-latex-copy-label]');
  const pdfLabelEl = document.querySelector<HTMLElement>('[data-latex-pdf-label]');
  const zoomButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-latex-zoom]'));

  const params = new URLSearchParams(location.search);
  let templateId: LatexTemplateId = params.has('template')
    ? resolveLatexTemplate(params.get('template'))
    : loadLatexTemplate();
  saveLatexTemplate(templateId);

  const resumeData = loadResume();
  const savedSource = loadLatexSource();
  let initialSource: string;
  if (savedSource && isLatexCustomized()) {
    initialSource = savedSource;
  } else {
    initialSource = resumeToLatex(resumeData, templateId);
    saveLatexSource(initialSource);
    setLatexCustomized(false);
  }

  let lastResult: LatexCompileResult = compileLatex(initialSource);
  let zoomMode: 'fit' | number = 'fit';
  let saveTimer: number | undefined;
  let compileTimer: number | undefined;
  let copyTimer: number | undefined;
  let suppressCustomFlag = false;

  // --- Menus --------------------------------------------------------------
  const menus = Array.from(document.querySelectorAll<HTMLElement>('[data-menu]'));

  function closeMenus(): void {
    menus.forEach((menu) => {
      const btn = menu.querySelector<HTMLButtonElement>('[data-menu-button]');
      const panel = menu.querySelector<HTMLElement>('[data-menu-panel]');
      if (btn) btn.setAttribute('aria-expanded', 'false');
      if (panel) panel.hidden = true;
    });
  }

  menus.forEach((menu) => {
    const btn = menu.querySelector<HTMLButtonElement>('[data-menu-button]');
    const panel = menu.querySelector<HTMLElement>('[data-menu-panel]');
    btn?.addEventListener('click', (event) => {
      event.stopPropagation();
      const willOpen = panel?.hidden ?? false;
      closeMenus();
      if (willOpen && panel && btn) {
        panel.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (!target.closest('[data-menu]')) closeMenus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenus();
  });

  // --- Preview zoom & diagnostics -----------------------------------------
  function applyZoom(): void {
    const isLetter = lastResult.preamble.paper === 'letter';
    const sheetWidthPx = isLetter ? LETTER_WIDTH_PX : A4_WIDTH_PX;
    const pageHeightPx = isLetter ? LETTER_HEIGHT_PX : A4_HEIGHT_PX;
    const slots = Array.from(pagesHost!.querySelectorAll<HTMLElement>('.latex-page-slot'));
    const dividers = Array.from(pagesHost!.querySelectorAll<HTMLElement>('.latex-page-divider'));
    if (!slots.length) return;

    const hostParent = pagesHost!.parentElement;
    if (!hostParent) return;
    const parentStyle = getComputedStyle(hostParent);
    const avail = Math.max(
      0,
      hostParent.clientWidth -
        (parseFloat(parentStyle.paddingLeft) || 0) -
        (parseFloat(parentStyle.paddingRight) || 0),
    );
    if (!avail) return;

    const scale = zoomMode === 'fit' ? Math.min(avail / sheetWidthPx, 1) : zoomMode;
    const scaledW = sheetWidthPx * scale;

    slots.forEach((slot) => {
      const sheet = slot.querySelector<HTMLElement>('.resume-sheet');
      if (!sheet) return;
      slot.style.setProperty('--sheet-scale', String(scale));
      slot.style.width = `${scaledW}px`;
      slot.style.height = `${Math.max(pageHeightPx, sheet.scrollHeight) * scale}px`;
      sheet.style.left = '0px';
    });

    dividers.forEach((divider) => {
      divider.style.width = `${scaledW}px`;
    });
  }

  zoomButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.latexZoom;
      zoomMode = raw === 'fit' ? 'fit' : Math.min(1.5, Math.max(0.5, Number(raw) || 1));
      zoomButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      applyZoom();
    });
  });

  function escapeHtmlText(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderDiagnostics(diagnostics: LatexDiagnostic[]): void {
    if (!diagDot || !diagLabel || !diagList) return;
    const errors = diagnostics.filter((d) => d.severity === 'error');
    const warnings = diagnostics.filter((d) => d.severity === 'warning');

    if (!diagnostics.length) {
      diagDot.className = 'size-2 rounded-full bg-emerald-500';
      diagLabel.textContent = 'Ready';
      diagList.hidden = true;
      diagList.innerHTML = '';
      return;
    }

    diagDot.className = errors.length
      ? 'size-2 rounded-full bg-clay'
      : 'size-2 rounded-full bg-amber-500';

    const parts: string[] = [];
    if (errors.length) parts.push(`${errors.length} ${errors.length === 1 ? 'error' : 'errors'}`);
    if (warnings.length) {
      parts.push(`${warnings.length} ${warnings.length === 1 ? 'warning' : 'warnings'}`);
    }
    diagLabel.textContent = parts.join(' · ');

    diagList.innerHTML = diagnostics
      .map(
        (d) =>
          `<button type="button" data-jump-line="${d.line}" class="flex w-full items-start gap-2 rounded px-1.5 py-1 text-left transition-colors hover:bg-paper-sunk">
            <span class="flex-none font-mono text-[11px] font-semibold ${d.severity === 'error' ? 'text-clay' : 'text-amber-600 dark:text-amber-400'}">Ln ${d.line}</span>
            <span class="text-ink-soft">${escapeHtmlText(d.message)}</span>
          </button>`,
      )
      .join('');
  }

  function paintPreview(source: string, editorView?: EditorView): void {
    const result = compileLatex(source);
    lastResult = result;
    const isLetter = result.preamble.paper === 'letter';
    const pageHeightPx = isLetter ? LETTER_HEIGHT_PX : A4_HEIGHT_PX;
    const sheetCls = `resume-sheet resume-sheet--live latex-sheet${isLetter ? ' latex-sheet--letter' : ''}`;
    const sheetStyle = latexSheetStyle(result.preamble);
    const pageHtmls = paginateLatexHtml(result.html, sheetCls, sheetStyle, pageHeightPx);
    const totalPages = pageHtmls.length;

    const fragment = document.createDocumentFragment();
    pageHtmls.forEach((pageHtml, index) => {
      if (index > 0) {
        const divider = document.createElement('div');
        divider.className = 'latex-page-divider';
        divider.setAttribute('role', 'separator');
        divider.setAttribute('aria-label', `Page ${index + 1} of ${totalPages}`);

        const leftLine = document.createElement('span');
        leftLine.className = 'latex-page-divider-line';
        leftLine.setAttribute('aria-hidden', 'true');

        const label = document.createElement('span');
        label.className = 'latex-page-divider-label';
        label.textContent = `Page ${index + 1} of ${totalPages}`;

        const rightLine = document.createElement('span');
        rightLine.className = 'latex-page-divider-line';
        rightLine.setAttribute('aria-hidden', 'true');

        divider.append(leftLine, label, rightLine);
        fragment.appendChild(divider);
      }

      const slot = document.createElement('div');
      slot.className = 'latex-page-slot sheet-fit rounded-sm shadow-page';
      slot.dataset.latexPage = String(index + 1);

      const sheet = document.createElement('div');
      sheet.className = sheetCls;
      if (index === 0) sheet.setAttribute('data-latex-preview', '');
      sheet.setAttribute('style', sheetStyle);
      sheet.innerHTML = pageHtml;

      slot.appendChild(sheet);
      fragment.appendChild(slot);
    });

    pagesHost!.replaceChildren(fragment);
    applyZoom();

    pageNoteEl?.classList.toggle('hidden', totalPages <= 1);
    if (pageCountEl) {
      const unit = isLetter ? 'Letter' : 'A4';
      pageCountEl.textContent = `${totalPages} ${totalPages === 1 ? 'page' : 'pages'} · ${unit}`;
    }
    if (perfEl) {
      perfEl.textContent = `Compiled locally in ${result.compileTimeMs.toFixed(1)} ms`;
    }

    renderDiagnostics(result.diagnostics);
    if (editorView) {
      editorView.dispatch({ effects: setDiagnosticsEffect.of(result.diagnostics) });
    }
  }

  function persistSource(source: string, customized: boolean): void {
    window.clearTimeout(saveTimer);
    if (statusEl) statusEl.textContent = 'Saving…';
    saveTimer = window.setTimeout(() => {
      const ok = saveLatexSource(source);
      setLatexCustomized(customized);
      if (statusEl) {
        statusEl.textContent = ok ? 'Saved to this browser' : 'Could not save to this browser';
      }
    }, 350);
  }

  // --- CodeMirror 6 -------------------------------------------------------
  const state = EditorState.create({
    doc: initialSource,
    extensions: [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      history(),
      drawSelection(),
      EditorState.allowMultipleSelections.of(true),
      closeBrackets(),
      bracketMatching(),
      highlightActiveLine(),
      EditorView.lineWrapping,
      StreamLanguage.define(stex),
      syntaxHighlighting(latexHighlightStyle),
      latexEditorTheme,
      diagnosticsField,
      autocompletion({ override: [latexCompletionSource] }),
      keymap.of([
        ...closeBracketsKeymap,
        ...completionKeymap,
        ...defaultKeymap,
        ...historyKeymap,
        ...searchKeymap,
        indentWithTab,
      ]),
      EditorView.updateListener.of((update) => {
        if ((update.selectionSet || update.docChanged) && cursorEl) {
          const head = update.state.selection.main.head;
          const line = update.state.doc.lineAt(head);
          cursorEl.textContent = `Ln ${line.number}, Col ${head - line.from + 1}`;
        }
        if (update.docChanged) {
          if (linesEl) linesEl.textContent = `${update.state.doc.lines} lines`;
          const next = update.state.doc.toString();
          if (!suppressCustomFlag) {
            persistSource(next, true);
          }
          window.clearTimeout(compileTimer);
          compileTimer = window.setTimeout(() => paintPreview(next, view), 60);
        }
      }),
    ],
  });

  const view = new EditorView({
    state,
    parent: editorHost,
  });

  if (linesEl) linesEl.textContent = `${view.state.doc.lines} lines`;

  function replaceEditorContent(nextSource: string, customized: boolean): void {
    suppressCustomFlag = true;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: nextSource },
      selection: { anchor: 0 },
    });
    suppressCustomFlag = false;
    saveLatexSource(nextSource);
    setLatexCustomized(customized);
    if (statusEl) statusEl.textContent = 'Saved to this browser';
    if (linesEl) linesEl.textContent = `${view.state.doc.lines} lines`;
    paintPreview(nextSource, view);
  }

  function jumpToLine(lineNumber: number): void {
    const safeLine = Math.max(1, Math.min(view.state.doc.lines, lineNumber));
    const lineInfo = view.state.doc.line(safeLine);
    view.dispatch({
      selection: { anchor: lineInfo.from },
      effects: EditorView.scrollIntoView(lineInfo.from, { y: 'center' }),
    });
    view.focus();
  }

  diagBtn?.addEventListener('click', () => {
    if (!lastResult.diagnostics.length) return;
    if (diagList) diagList.hidden = !diagList.hidden;
    jumpToLine(lastResult.diagnostics[0].line);
  });

  diagList?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-jump-line]');
    if (!btn) return;
    const line = Number(btn.dataset.jumpLine);
    if (Number.isFinite(line)) jumpToLine(line);
  });

  // --- Formatting & IDE toolbar -------------------------------------------
  document.querySelectorAll<HTMLButtonElement>('[data-latex-wrap]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.latexWrap;
      const sel = view.state.selection.main;
      const selected = view.state.sliceDoc(sel.from, sel.to);
      let insert = '';
      let cursorOffset = 0;

      if (kind === 'href') {
        const label = selected || 'Link Label';
        insert = `\\href{https://}{${label}}`;
        cursorOffset = '\\href{https://'.length;
      } else if (kind === 'itemize') {
        const body = selected || 'Bullet point';
        insert = `\\begin{itemize}[leftmargin=0.15in]\n  \\item ${body}\n\\end{itemize}`;
        cursorOffset = insert.indexOf(body);
      } else if (kind) {
        const inner = selected || 'text';
        insert = `\\${kind}{${inner}}`;
        cursorOffset = `\\${kind}{`.length;
      }

      if (!insert) return;
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert },
        selection: selected
          ? { anchor: sel.from + insert.length }
          : { anchor: sel.from + cursorOffset, head: sel.from + cursorOffset + (kind === 'href' ? 0 : kind === 'itemize' ? 'Bullet point'.length : 'text'.length) },
        effects: EditorView.scrollIntoView(sel.from, { y: 'nearest' }),
      });
      view.focus();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-latex-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.latexAction;
      if (action === 'undo') undo(view);
      else if (action === 'redo') redo(view);
      else if (action === 'search') openSearchPanel(view);
      view.focus();
    });
  });

  // --- Template switcher --------------------------------------------------
  const templateButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-latex-template]'),
  );

  function syncTemplateUi(): void {
    const meta = LATEX_TEMPLATES.find((t) => t.id === templateId) ?? LATEX_TEMPLATES[0];
    if (templateLabelEl) templateLabelEl.textContent = meta.name;
    templateButtons.forEach((btn) => {
      const active = btn.dataset.latexTemplate === templateId;
      btn.setAttribute('aria-pressed', String(active));
      const tick = btn.querySelector<HTMLElement>('[data-latex-template-tick]');
      if (tick) {
        tick.classList.toggle('bg-ink', active);
        tick.classList.toggle('border-ink', active);
      }
    });
  }

  templateButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTpl = resolveLatexTemplate(btn.dataset.latexTemplate);
      if (
        isLatexCustomized() &&
        !window.confirm(
          'Switching LaTeX template will regenerate the .tex file from your Resume Builder data and replace manual edits. Continue?',
        )
      ) {
        closeMenus();
        return;
      }
      templateId = nextTpl;
      saveLatexTemplate(templateId);
      syncTemplateUi();
      const regenerated = resumeToLatex(loadResume(), templateId);
      replaceEditorContent(regenerated, false);
      closeMenus();
    });
  });

  // --- Snippet insertion --------------------------------------------------
  document.querySelectorAll<HTMLButtonElement>('[data-latex-snippet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const snippet = LATEX_SNIPPETS.find((s) => s.id === btn.dataset.latexSnippet);
      if (!snippet) return;
      const sel = view.state.selection.main;
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert: snippet.code },
        selection: { anchor: sel.from + snippet.code.length },
        effects: EditorView.scrollIntoView(sel.from + snippet.code.length, { y: 'center' }),
      });
      view.focus();
      closeMenus();
    });
  });

  // --- Sync from Resume Builder -------------------------------------------
  document.querySelector<HTMLButtonElement>('[data-latex-sync]')?.addEventListener('click', () => {
    if (
      isLatexCustomized() &&
      !window.confirm(
        'Replace your custom LaTeX edits with fresh .tex generated from your Resume Builder draft?',
      )
    ) {
      closeMenus();
      return;
    }
    const fresh = resumeToLatex(loadResume(), templateId);
    replaceEditorContent(fresh, false);
    closeMenus();
  });

  // --- Import local .tex file ---------------------------------------------
  const uploadInput = document.querySelector<HTMLInputElement>('[data-latex-upload]');
  uploadInput?.addEventListener('change', async () => {
    const file = uploadInput.files?.[0];
    if (!file) return;
    if (
      isLatexCustomized() &&
      !window.confirm(`Load "${file.name}" into the LaTeX editor and replace current code?`)
    ) {
      uploadInput.value = '';
      closeMenus();
      return;
    }
    const text = await file.text();
    replaceEditorContent(text, true);
    uploadInput.value = '';
    closeMenus();
  });

  // --- Import local PDF -> LaTeX ------------------------------------------
  const uploadPdfInput = document.querySelector<HTMLInputElement>('[data-latex-upload-pdf]');
  uploadPdfInput?.addEventListener('change', async () => {
    const file = uploadPdfInput.files?.[0];
    if (!file) return;
    if (
      isLatexCustomized() &&
      !window.confirm(
        `Extract "${file.name}" into editable LaTeX and replace current code in the editor?`,
      )
    ) {
      uploadPdfInput.value = '';
      closeMenus();
      return;
    }
    const prevLabel = pdfLabelEl?.textContent ?? 'Import PDF → LaTeX';
    try {
      if (pdfLabelEl) pdfLabelEl.textContent = 'Extracting PDF…';
      const buffer = await file.arrayBuffer();
      const parsed = await parsePdfResume(buffer, {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
      });
      const tex = resumeToLatex(parsed.data, templateId);
      replaceEditorContent(tex, true);
      closeMenus();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      alert(`Could not extract text from "${file.name}": ${msg}`);
    } finally {
      if (pdfLabelEl) pdfLabelEl.textContent = prevLabel;
      uploadPdfInput.value = '';
    }
  });

  // --- Download / export --------------------------------------------------
  document.querySelectorAll<HTMLButtonElement>('[data-latex-download]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const kind = btn.dataset.latexDownload;
      const source = view.state.doc.toString();
      const data = loadResume();

      if (kind === 'pdf') {
        const docTitle = lastResult.title || 'LaTeX Resume';
        closeMenus();
        await printResumeIframe(buildLatexSheetHtml(lastResult), docTitle);
      } else if (kind === 'tex') {
        const blob = new Blob([source], { type: 'application/x-tex;charset=utf-8' });
        downloadBlob(blob, exportFilename(data, 'tex'));
        closeMenus();
      } else if (kind === 'copy') {
        const ok = await copyText(source);
        if (copyLabelEl) {
          window.clearTimeout(copyTimer);
          copyLabelEl.textContent = ok ? 'Copied to clipboard' : 'Could not copy — select and copy';
          copyTimer = window.setTimeout(() => {
            copyLabelEl.textContent = 'Copy .tex source';
          }, 2200);
        }
      }
    });
  });

  // --- Resizable split ----------------------------------------------------
  const splitter = document.querySelector<HTMLElement>('[data-splitter]');
  const editPane = document.querySelector<HTMLElement>('.pane-edit');
  let split = loadLatexSplit();

  function applySplit(): void {
    grid!.style.setProperty('--split', `${split}rem`);
    applyZoom();
  }

  function setSplit(next: number): void {
    split = clampLatexSplit(next);
    applySplit();
    saveLatexSplit(split);
  }

  if (splitter && editPane) {
    splitter.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      splitter.setPointerCapture(event.pointerId);
      splitter.dataset.dragging = 'true';
      document.body.dataset.resizing = 'true';
    });

    splitter.addEventListener('pointermove', (event) => {
      if (splitter.dataset.dragging !== 'true') return;
      const left = editPane.getBoundingClientRect().left;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setSplit((event.clientX - left) / rem);
    });

    const endDrag = (event: PointerEvent) => {
      if (splitter.dataset.dragging !== 'true') return;
      splitter.dataset.dragging = 'false';
      delete document.body.dataset.resizing;
      if (splitter.hasPointerCapture(event.pointerId)) {
        splitter.releasePointerCapture(event.pointerId);
      }
    };

    splitter.addEventListener('pointerup', endDrag);
    splitter.addEventListener('pointercancel', endDrag);
    splitter.addEventListener('dblclick', () => setSplit(LATEX_SPLIT_DEFAULT));

    splitter.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setSplit(split - (event.shiftKey ? 4 : 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setSplit(split + (event.shiftKey ? 4 : 1));
      } else if (event.key === 'Home') {
        event.preventDefault();
        setSplit(LATEX_SPLIT_DEFAULT);
      }
    });
  }

  // --- Mobile view switcher -----------------------------------------------
  const viewRoot = document.querySelector<HTMLElement>('[data-view-root]');
  const viewButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-view]'));

  function setView(mode: string): void {
    viewRoot?.setAttribute('data-active-view', mode);
    viewButtons.forEach((btn) => {
      const active = btn.dataset.view === mode;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('bg-surface', active);
      btn.classList.toggle('shadow-sm', active);
      btn.classList.toggle('text-ink', active);
      btn.classList.toggle('text-ink-muted', !active);
    });
    if (mode === 'preview') applyZoom();
  }

  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view!));
  });

  // --- Boot ---------------------------------------------------------------
  syncTemplateUi();
  applySplit();
  paintPreview(initialSource, view);

  let resizeRaf = 0;
  let lastObservedWidth = 0;
  const resizeTarget = previewPane ?? pagesHost.parentElement ?? pagesHost;
  new ResizeObserver(() => {
    const w = resizeTarget.clientWidth;
    if (w === lastObservedWidth) return;
    lastObservedWidth = w;
    window.cancelAnimationFrame(resizeRaf);
    resizeRaf = window.requestAnimationFrame(() => applyZoom());
  }).observe(resizeTarget);
}
