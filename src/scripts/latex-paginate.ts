/**
 * Browser-local multi-page layout slicer for the LaTeX preview.
 * Splits compiled `.latex-sheet` HTML across physical Letter / A4 sheets so
 * each page displays its true bottom & top margins separated by a spacious
 * page divider gap.
 */

const MAX_PAGES = 20;

let measureHostEl: HTMLElement | null = null;
let measureSheetEl: HTMLElement | null = null;

function ensureMeasureSheet(sheetClassName: string, sheetStyle: string): HTMLElement {
  if (!measureHostEl || !measureHostEl.isConnected) {
    measureHostEl = document.createElement('div');
    measureHostEl.className = 'print-hide';
    measureHostEl.setAttribute('aria-hidden', 'true');
    measureHostEl.style.cssText =
      'position:fixed;left:-99999px;top:0;width:300mm;visibility:hidden;pointer-events:none;';
    document.body.appendChild(measureHostEl);
  }
  if (!measureSheetEl || !measureSheetEl.isConnected) {
    measureSheetEl = document.createElement('div');
    measureHostEl.appendChild(measureSheetEl);
  }
  measureSheetEl.className = sheetClassName.replace(/\bresume-sheet--live\b/g, '').trim();
  measureSheetEl.setAttribute('style', `${sheetStyle};height:auto;`);
  return measureSheetEl;
}

function canDescend(el: HTMLElement): boolean {
  if (
    el.classList.contains('lx-minipage-row') ||
    el.classList.contains('lx-vspace') ||
    el.classList.contains('lx-page-break') ||
    el.classList.contains('lx-li-custom') ||
    el.classList.contains('lx-multicols')
  ) {
    return false;
  }
  if (el.tagName === 'TABLE') {
    const tbody = (el as HTMLTableElement).tBodies[0];
    return Boolean(tbody && tbody.rows.length > 1);
  }
  if (el.tagName === 'UL' || el.tagName === 'OL' || el.tagName === 'DIV') {
    return el.children.length > 0;
  }
  if (el.tagName === 'LI') {
    return (
      el.children.length > 1 ||
      (el.children.length === 1 && canDescend(el.children[0] as HTMLElement))
    );
  }
  return false;
}

function isHeadingOrGlue(el: HTMLElement): boolean {
  const tag = el.tagName;
  return (
    tag === 'H2' ||
    tag === 'H3' ||
    tag === 'HR' ||
    el.classList.contains('lx-section') ||
    el.classList.contains('lx-subsection') ||
    el.classList.contains('lx-rule') ||
    el.classList.contains('lx-vspace')
  );
}

function isVisibleContent(el: HTMLElement): boolean {
  return !el.classList.contains('lx-vspace') && !el.classList.contains('lx-page-break');
}

function pullTrailingHeadings(
  children: HTMLElement[],
  endIdx: number,
  hasVisibleBeforeAncestors: boolean,
): HTMLElement[] {
  let stopIdx = 0;
  if (!hasVisibleBeforeAncestors) {
    let firstNonHeading = -1;
    for (let k = 0; k <= endIdx; k += 1) {
      if (isVisibleContent(children[k]) && !isHeadingOrGlue(children[k])) {
        firstNonHeading = k;
        break;
      }
    }
    if (firstNonHeading === -1) return [];
    stopIdx = firstNonHeading + 1;
  }

  let cut = endIdx;
  while (cut >= stopIdx && isHeadingOrGlue(children[cut])) {
    cut -= 1;
  }
  if (cut >= endIdx) return [];
  const pulled = children.slice(cut + 1, endIdx + 1);
  pulled.forEach((n) => n.remove());
  return pulled;
}

function splitElementDeep(
  el: HTMLElement,
  limitBottom: number,
  allowEmptyKeep: boolean,
): HTMLElement | null {
  if (el.tagName === 'TABLE') {
    const tbody = (el as HTMLTableElement).tBodies[0];
    if (!tbody) return null;
    const overflowRows = splitContainer(tbody, limitBottom, allowEmptyKeep);
    if (!overflowRows || !overflowRows.length) return null;
    const nextTable = el.cloneNode(false) as HTMLTableElement;
    const nextTbody = tbody.cloneNode(false) as HTMLTableSectionElement;
    overflowRows.forEach((row) => nextTbody.appendChild(row));
    nextTable.appendChild(nextTbody);
    return nextTable;
  }

  const targetContainer = el;
  const overflowChildren = splitContainer(targetContainer, limitBottom, allowEmptyKeep);
  if (!overflowChildren || !overflowChildren.length) return null;

  // Never strand an entry header table/title at the bottom of a page when zero
  // bullets could fit beneath it inside the same list item.
  if (
    el.tagName === 'LI' &&
    allowEmptyKeep &&
    el.children.length > 0 &&
    !el.querySelector('ul, ol') &&
    overflowChildren.some((c) => c.tagName === 'UL' || c.tagName === 'OL')
  ) {
    const leftovers = Array.from(el.children) as HTMLElement[];
    leftovers.forEach((node) => node.remove());
    const nextLi = el.cloneNode(false) as HTMLElement;
    leftovers.forEach((node) => nextLi.appendChild(node));
    overflowChildren.forEach((c) => nextLi.appendChild(c));
    return nextLi;
  }

  const nextWrapper = el.cloneNode(false) as HTMLElement;
  if (el.tagName === 'OL' && el.children.length > 0) {
    const baseStart = parseInt(el.getAttribute('start') || '1', 10) || 1;
    nextWrapper.setAttribute('start', String(baseStart + el.children.length));
  }
  overflowChildren.forEach((child) => nextWrapper.appendChild(child));
  return nextWrapper;
}

function splitContainer(
  container: HTMLElement,
  limitBottom: number,
  allowEmptyKeep: boolean,
): HTMLElement[] | null {
  const children = Array.from(container.children) as HTMLElement[];
  if (!children.length) return null;

  let hasVisibleBefore = false;
  for (let i = 0; i < children.length; i += 1) {
    const el = children[i];

    if (el.classList.contains('lx-page-break')) {
      const tail = children.slice(i + 1);
      el.remove();
      tail.forEach((n) => n.remove());
      return tail;
    }

    const nestedBreak = el.querySelector<HTMLElement>('.lx-page-break');
    if (nestedBreak) {
      const brkRect = nestedBreak.getBoundingClientRect();
      if (brkRect.top <= limitBottom + 1 || el.getBoundingClientRect().bottom <= limitBottom + 1) {
        if (canDescend(el)) {
          const innerOverflow = splitElementDeep(el, limitBottom, true);
          const elEmpty = !el.children.length && !(el.textContent?.trim());
          if (elEmpty) el.remove();
          const tail = children.slice(i + 1);
          tail.forEach((n) => n.remove());
          return [...(innerOverflow ? [innerOverflow] : []), ...tail];
        }
      }
    }

    const rect = el.getBoundingClientRect();
    if (rect.bottom <= limitBottom + 1) {
      if (rect.height > 0.5 && isVisibleContent(el)) {
        hasVisibleBefore = true;
      }
      continue;
    }

    const canKeepNothingHere = allowEmptyKeep || hasVisibleBefore;

    if (canDescend(el)) {
      const innerOverflow = splitElementDeep(el, limitBottom, canKeepNothingHere);
      const elEmpty = !el.children.length && !(el.textContent?.trim());
      if (elEmpty) {
        el.remove();
        const pulled = pullTrailingHeadings(children, i - 1, allowEmptyKeep);
        const tail = children.slice(i + 1);
        tail.forEach((n) => n.remove());
        return [...pulled, ...(innerOverflow ? [innerOverflow] : []), ...tail];
      }
      if (innerOverflow) {
        const tail = children.slice(i + 1);
        tail.forEach((n) => n.remove());
        return [innerOverflow, ...tail];
      }
      if (i + 1 < children.length) {
        const tail = children.slice(i + 1);
        tail.forEach((n) => n.remove());
        return tail;
      }
      return null;
    }

    if (!canKeepNothingHere) {
      if (i + 1 < children.length) {
        const tail = children.slice(i + 1);
        tail.forEach((n) => n.remove());
        return tail;
      }
      return null;
    }

    const pulled = pullTrailingHeadings(children, i - 1, allowEmptyKeep);
    const tail = children.slice(i);
    tail.forEach((n) => n.remove());
    return [...pulled, ...tail];
  }

  return null;
}

/**
 * Splits compiled `.latex-sheet` inner HTML into discrete page HTML chunks
 * constrained by `pageHeightPx` minus the active bottom margin.
 */
export function paginateLatexHtml(
  html: string,
  sheetClassName: string,
  sheetStyle: string,
  pageHeightPx: number,
): string[] {
  const sheet = ensureMeasureSheet(sheetClassName, sheetStyle);
  const pages: string[] = [];
  let remainingHtml = html;

  for (let p = 0; p < MAX_PAGES; p += 1) {
    sheet.innerHTML = remainingHtml;
    const hasBreak = Boolean(sheet.querySelector('.lx-page-break'));
    if (!hasBreak && sheet.scrollHeight <= pageHeightPx + 2) {
      pages.push(sheet.innerHTML);
      remainingHtml = '';
      break;
    }

    const padBottom = parseFloat(getComputedStyle(sheet).paddingBottom) || 0;
    const limitBottom = sheet.getBoundingClientRect().top + pageHeightPx - padBottom;
    const overflow = splitContainer(sheet, limitBottom, false);

    if (!overflow || !overflow.length) {
      pages.push(sheet.innerHTML);
      remainingHtml = '';
      break;
    }

    pages.push(sheet.innerHTML);
    const nextWrapper = document.createElement('div');
    overflow.forEach((node) => nextWrapper.appendChild(node));
    remainingHtml = nextWrapper.innerHTML.trim();
    if (!remainingHtml) break;
  }

  if (remainingHtml.trim()) {
    if (pages.length) {
      pages[pages.length - 1] += remainingHtml;
    } else {
      pages.push(remainingHtml);
    }
  }

  sheet.innerHTML = '';
  return pages.length ? pages : [html];
}
