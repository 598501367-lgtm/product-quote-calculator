import { strToU8, zipSync } from 'fflate'
import type { Quote } from './types'

// Native SpreadsheetML, generated in memory. No upload, CSV conversion or Excel runtime.
const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rels = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const sheetName = 'Bill of materials'
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

const escapeText = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
const xml = (s: string) => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s)

function font(color: string, bold = false, size = 10, name = 'Aptos') {
  return `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF${color}"/><name val="${name}"/></font>`
}

function style(
  fontId: number,
  fillId: number,
  align: 'left' | 'right' | 'center',
  format = 0,
  border = 0,
  wrap = false,
) {
  const padding = align === 'center' ? '' : ' indent="1"'
  return `<xf numFmtId="${format}" fontId="${fontId}" fillId="${fillId}" borderId="${border}" xfId="0"
    applyFont="1" applyFill="1" applyAlignment="1" applyNumberFormat="1" applyBorder="1">
    <alignment horizontal="${align}" vertical="center"${padding} wrapText="${wrap ? 1 : 0}"/>
  </xf>`
}

const fonts = [
  font('0F172A'),
  font('0F172A', true, 14),
  font('475569'),
  font('0369A1', true),
  font('FFFFFF', true),
  font('0F172A', true),
  font('334155', false, 10, 'Consolas'),
  font('94A3B8'),
  font('101820', true, 10, 'Consolas'),
]
const fills = ['FFFFFF', '111923', 'F1F5F9', 'E6F4FD', 'FFCD35'].map(
  (color) =>
    `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`,
)

const cellFormats: string[] = []
function register(xf: string) {
  cellFormats.push(xf)
  return cellFormats.length - 1
}

const usd = 164,
  mass = 165
const fmt = {
  normal: register(style(0, 0, 'left')),
  heading: register(style(1, 0, 'left', 0, 1)),
  subheading: register(style(3, 0, 'left')),
  reference: register(style(8, 6, 'center', 0, 1)),
  dim: register(style(2, 0, 'left')),
  header: register(style(4, 3, 'center', 0, 2, true)),
  marker: register(style(7, 0, 'center')),
  sku: register(style(6, 0, 'left', 0, 1, true)),
  part: register(style(0, 0, 'left', 0, 1, true)),
  description: register(style(2, 0, 'left', 0, 1, true)),
  finish: register(style(0, 0, 'center', 0, 1, true)),
  base: register(style(2, 0, 'right', 3, 1)),
  qty: register(style(5, 4, 'right', 3, 1)),
  weight: register(style(0, 0, 'right', mass, 1)),
  unit: register(style(2, 0, 'right', usd, 1)),
  amount: register(style(5, 0, 'right', usd, 1)),
  subtotal: register(style(5, 4, 'left')),
  sumMass: register(style(5, 4, 'right', mass)),
  sum: register(style(5, 4, 'right', usd)),
  total: register(style(4, 3, 'left')),
  totalAmount: register(style(4, 3, 'right', usd)),
  td: register(style(6, 0, 'right', 166)),
  confidential: register(style(4, 3, 'center')),
  label: register(style(5, 0, 'left', 0, 1)),
}

const stylesheet = xml(`<styleSheet xmlns="${main}">
  <numFmts count="3">
    <numFmt numFmtId="${usd}" formatCode="&quot;$&quot;#,##0.00"/>
    <numFmt numFmtId="${mass}" formatCode="#,##0.00#"/>
    <numFmt numFmtId="166" formatCode="dd mmm yyyy"/>
  </numFmts>
  <fonts count="${fonts.length}">${fonts.join('')}</fonts>
  <fills count="${fills.length + 2}">
    <fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
    ${fills.join('')}
  </fills>
  <borders count="3"><border/>
    <border><bottom style="thin"><color rgb="FFE2E8F0"/></bottom></border>
    <border><right style="thin"><color rgb="FFFFFFFF"/></right></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="${cellFormats.length}">${cellFormats.join('')}</cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  <dxfs count="1"><dxf>
    <font><b/><color rgb="FF0369A1"/></font>
    <fill><patternFill><bgColor rgb="FFE0F2FE"/></patternFill></fill>
  </dxf></dxfs>
</styleSheet>`)

type Entry = [format: number, value?: string | number, formula?: string]
type Columns = Record<string, Entry>

function row(n: number, height: number, entries: Columns) {
  const body = Object.entries(entries).map(([col, [format, value, formula]]) => {
    const tag = `<c r="${col}${n}" s="${format}"`
    if (value == null) return tag + '/>'
    if (typeof value === 'string')
      return tag + ` t="inlineStr"><is><t xml:space="preserve">${escapeText(value)}</t></is></c>`
    if (!Number.isFinite(value)) throw new Error('Invalid material value in ' + col + n)
    const expr = formula ? '<f>' + escapeText(formula) + '</f>' : ''
    return tag + `>${expr}<v>${value}</v></c>`
  })
  return `<row r="${n}" ht="${height}" customHeight="1">${body.join('')}</row>`
}

function sheet(q: Quote) {
  const c = q.config
  const issue = Date.parse(q.issued + ' 00:00:00 UTC')
  const meta = `${c.span.toFixed(1)} m span     /     ${c.height.toFixed(1)} m high     /     Corners ${c.corners}`
  const headers = [
    'SKU',
    'Component',
    'Specification',
    'Finish',
    'Base qty',
    'Final qty',
    'Unit kg',
    'Total kg',
    'Unit USD',
    'Total USD',
    'Production notes',
  ]
  const heading: Columns = { A: [fmt.marker, 'x'] }
  headers.forEach((value, i) => {
    heading[letters[i + 1]] = [fmt.header, value]
  })
  const rows = [
    row(1, 8, {}),
    row(2, 34, {
      B: [fmt.heading, 'VANGUARD PERIMETER'],
      C: [fmt.heading],
      D: [fmt.heading],
      E: [fmt.label, q.product],
      F: [fmt.label],
      G: [fmt.label],
      H: [fmt.label],
      I: [fmt.label],
      J: [fmt.label],
      K: [fmt.label],
      L: [fmt.reference, q.id],
    }),
    row(3, 21, {
      B: [fmt.subheading, sheetName],
      E: [fmt.dim, meta],
      L: Number.isFinite(issue) ? [fmt.td, issue / 86400000 + 25569] : [fmt.dim, q.issued],
    }),
    row(4, 8, {}),
    row(5, 29, heading),
  ]
  const first = 6,
    last = first + q.parts.length - 1
  q.parts.forEach((p, i) => {
    const r = first + i
    const note = (p.qty === p.auto ? '' : 'Manual override. ') + (p.note || '')
    const lines = Math.max(
      2,
      Math.ceil(note.length / 28),
      Math.ceil(p.spec.length / 18),
      Math.ceil(p.name.length / 20),
    )
    rows.push(
      row(r, lines * 14 + 6, {
        B: [fmt.sku, p.sku],
        C: [fmt.part, p.name],
        D: [fmt.description, p.spec],
        E: [fmt.finish, p.ral || '—'],
        F: [fmt.base, p.auto],
        G: [fmt.qty, p.qty],
        H: [fmt.weight, p.kg],
        I: [fmt.weight, Number((p.qty * p.kg).toFixed(6)), `IF(COUNT(G${r}:H${r})=2,G${r}*H${r},NA())`],
        J: [fmt.unit, p.unit / 100],
        K: [fmt.amount, p.cost / 100, `IF(COUNT(G${r},J${r})=2,ROUND(G${r}*J${r},2),NA())`],
        L: [fmt.description, note],
      }),
    )
  })
  rows.push(
    row(last + 1, 26, {
      A: [fmt.marker, 'x'],
      B: [fmt.subtotal, 'Materials'],
      C: [fmt.subtotal],
      D: [fmt.subtotal],
      E: [fmt.subtotal],
      F: [fmt.subtotal],
      G: [fmt.subtotal],
      H: [fmt.subtotal],
      I: [fmt.sumMass, q.weight, `ROUND(SUM(I${first}:I${last}),2)`],
      J: [fmt.subtotal],
      K: [fmt.sum, q.materials / 100, `SUM(K${first}:K${last})`],
      L: [fmt.subtotal],
    }),
    row(last + 2, 21, {
      B: [fmt.normal, 'Freight'],
      C: [fmt.dim, 'Fixed at export'],
      K: [fmt.unit, q.freight / 100],
    }),
    row(last + 3, 21, {
      B: [fmt.normal, 'Installation'],
      C: [fmt.dim, 'Fixed at export'],
      K: [fmt.unit, q.installation / 100],
    }),
    row(last + 4, 29, {
      B: [fmt.total, 'Total cost (USD)'],
      C: [fmt.total],
      D: [fmt.total],
      E: [fmt.total],
      F: [fmt.total],
      G: [fmt.total],
      H: [fmt.total],
      I: [fmt.total],
      J: [fmt.total],
      K: [fmt.totalAmount, q.cost / 100, `ROUND(SUM(K${last + 1}:K${last + 3}),2)`],
      L: [fmt.confidential, 'INTERNAL USE ONLY'],
    }),
    row(last + 5, 24, { B: [fmt.dim, 'Sample project. Production quantities and costs are illustrative.'] }),
  )
  const widths = [2, 21, 24, 23, 15, 13, 13, 13, 14, 16, 17, 35]
  const cols = widths
    .map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`)
    .join('')
  return xml(`<worksheet xmlns="${main}">
    <sheetPr><tabColor rgb="FF0284C7"/><pageSetUpPr fitToPage="1"/></sheetPr>
    <dimension ref="A1:L${last + 5}"/>
    <sheetViews><sheetView showGridLines="0" tabSelected="1" zoomScale="90" workbookViewId="0">
      <pane xSplit="3" ySplit="5" topLeftCell="D6" activePane="bottomRight" state="frozen"/>
      <selection pane="topRight" activeCell="D1" sqref="D1"/>
      <selection pane="bottomLeft" activeCell="A6" sqref="A6"/>
      <selection pane="bottomRight" activeCell="D6" sqref="D6"/>
    </sheetView></sheetViews>
    <sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols>
    <sheetData>${rows.join('')}</sheetData>
    <autoFilter ref="B5:L${last}"/>
    <conditionalFormatting sqref="G${first}:G${last}">
      <cfRule type="expression" dxfId="0" priority="1"><formula>$G${first}&lt;&gt;$F${first}</formula></cfRule>
    </conditionalFormatting>
    <dataValidations count="1"><dataValidation type="whole" operator="greaterThanOrEqual" allowBlank="0" showErrorMessage="1" errorTitle="Check final quantity" error="Enter a whole number at least as large as the base quantity." sqref="G${first}:G${last}"><formula1>F${first}</formula1></dataValidation></dataValidations>
    <printOptions horizontalCentered="1"/>
    <pageMargins left="0.28" right="0.28" top="0.42" bottom="0.48" header="0.19" footer="0.23"/>
    <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="1"/>
    <headerFooter><oddFooter>&amp;LVANGUARD PERIMETER&amp;R&amp;P / &amp;N</oddFooter></headerFooter>
  </worksheet>`)
}

function relationships(entries: [string, string][]) {
  return xml(
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      entries
        .map(([type, to], i) => `<Relationship Id="rId${i + 1}" Type="${rels}/${type}" Target="${to}"/>`)
        .join('') +
      '</Relationships>',
  )
}

export function makeBom(q: Quote): Uint8Array {
  if (!q.parts.length) throw new Error('The bill of materials is empty.')
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
  const types = xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    <Override PartName="/xl/workbook.xml" ContentType="${mime}.sheet.main+xml"/>
    <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}.worksheet+xml"/>
    <Override PartName="/xl/styles.xml" ContentType="${mime}.styles+xml"/>
  </Types>`)
  const book = xml(`<workbook xmlns="${main}" xmlns:r="${rels}">
    <bookViews><workbookView activeTab="0"/></bookViews>
    <sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets>
    <definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">'${sheetName}'!$B$2:$L$${q.parts.length + 10}</definedName></definedNames>
    <calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1"/>
  </workbook>`)
  return zipSync({
    '[Content_Types].xml': types,
    '_rels/.rels': relationships([['officeDocument', 'xl/workbook.xml']]),
    'xl/workbook.xml': book,
    'xl/_rels/workbook.xml.rels': relationships([
      ['worksheet', 'worksheets/sheet1.xml'],
      ['styles', 'styles.xml'],
    ]),
    'xl/worksheets/sheet1.xml': sheet(q),
    'xl/styles.xml': stylesheet,
  })
}
