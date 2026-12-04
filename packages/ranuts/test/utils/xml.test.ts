import { describe, expect, it } from 'vitest';
import { nextXmlTag } from '../../src/utils/xml';

describe('xml nextXmlTag', () => {
  it('matches opening, closing, and self-closing tags while respecting tag boundaries', () => {
    const xml = '<w:tblPr/><w:tbl a="1"><w:tbl/><w:p/></w:tbl>';
    const first = nextXmlTag(xml, 0, 'w:tbl');
    expect(first).toEqual({ start: 10, end: 23, isClose: false, isSelfClosing: false });

    const second = nextXmlTag(xml, first!.end, 'w:tbl');
    expect(second).toEqual({ start: 23, end: 31, isClose: false, isSelfClosing: true });

    const third = nextXmlTag(xml, second!.end, 'w:tbl');
    expect(third).toEqual({ start: 37, end: 45, isClose: true, isSelfClosing: false });

    expect(nextXmlTag(xml, third!.end, 'w:tbl')).toBeNull();
  });

  it('ignores > characters inside quoted attribute values', () => {
    const xml = `<w:p title="a > b" note='x > y'>hi</w:p>`;
    const open = nextXmlTag(xml, 0, 'w:p');
    expect(open).toEqual({ start: 0, end: 32, isClose: false, isSelfClosing: false });
    const close = nextXmlTag(xml, open!.end, 'w:p');
    expect(close).toEqual({ start: 34, end: 40, isClose: true, isSelfClosing: false });
  });
});
