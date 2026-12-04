/**
 * Quote-aware, regex-free XML tag scanner for lightweight streaming or
 * structural XML manipulation without pulling in a full DOM parser.
 * Runtime: browser and Node. Zero dependencies.
 */

export interface XmlTagMatch {
  /** Index of the opening `<`. */
  start: number;
  /** Index immediately after the closing `>`. */
  end: number;
  /** True for closing tags (`</tag>`). */
  isClose: boolean;
  /** True for self-closing tags (`<tag .../>`). */
  isSelfClosing: boolean;
}

function isTagNameBoundary(ch: number): boolean {
  // ' ', '\t', '\n', '\r', '>', '/'
  return ch === 0x20 || ch === 0x09 || ch === 0x0a || ch === 0x0d || ch === 0x3e || ch === 0x2f;
}

/**
 * Find the next opening, closing, or self-closing XML tag for `tagName`
 * starting at `from`, skipping `>` characters inside quoted attribute values.
 */
export function nextXmlTag(xml: string, from: number, tagName: string): XmlTagMatch | null {
  const nameLen = tagName.length;
  let pos = from;
  while (pos < xml.length) {
    const lt = xml.indexOf('<', pos);
    if (lt < 0) return null;

    let idx = lt + 1;
    let isClose = false;
    if (xml.charCodeAt(idx) === 0x2f /* '/' */) {
      isClose = true;
      idx += 1;
    }

    if (
      idx + nameLen <= xml.length &&
      xml.startsWith(tagName, idx) &&
      idx + nameLen < xml.length &&
      isTagNameBoundary(xml.charCodeAt(idx + nameLen))
    ) {
      let quote = 0;
      let cursor = idx + nameLen;
      while (cursor < xml.length) {
        const ch = xml.charCodeAt(cursor);
        if (quote !== 0) {
          if (ch === quote) quote = 0;
        } else if (ch === 0x22 /* '"' */ || ch === 0x27 /* "'" */) {
          quote = ch;
        } else if (ch === 0x3e /* '>' */) {
          const isSelfClosing = !isClose && xml.charCodeAt(cursor - 1) === 0x2f; /* '/' */
          return { start: lt, end: cursor + 1, isClose, isSelfClosing };
        }
        cursor += 1;
      }
      return null;
    }
    pos = lt + 1;
  }
  return null;
}
