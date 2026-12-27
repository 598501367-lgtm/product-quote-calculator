import { strToU8, zipSync } from 'fflate'
import type { Result } from './model'

// Native SpreadsheetML, generated in memory. No upload, CSV conversion or Excel runtime.
const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rels = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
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

const fmt = {
  normal: register(style(0, 0, 'left')),
  title: register(style(1, 6, 'left')),
  detail: register(style(2, 4, 'left', 0, 0, true)),
  heading: register(style(4, 3, 'center')),
  label: register(style(0, 0, 'left', 0, 1, true)),
  qty: register(style(5, 4, 'right', 0, 1)),
  unit: register(style(2, 0, 'center', 0, 1)),
  price: register(style(0, 0, 'right', 4, 1)),
  subtotal: register(style(5, 0, 'right', 4, 1)),
  total: register(style(4, 3, 'left')),
  sum: register(style(4, 3, 'right', 4)),
  margin: register(style(5, 6, 'right', 10)),
  accent: register(style(5, 6, 'left')),
}
const stylesheet = xml(`<styleSheet xmlns="${main}">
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

function sheet(q: Result, field: boolean) {
  const s = q.sale
  const last = field ? 'D' : 'F'
  const rows: string[] = []
  const merges: string[] = []
  function banner(text: string, format = fmt.detail, height = 22) {
    const n = rows.length + 1
    merges.push(`A${n}:${last}${n}`)
    rows.push(row(n, height, { A: [format, text] }))
  }
  banner(
    field
      ? 'VP-1048     /     Crew sheet     ·     SAMPLE'
      : 'VP-1048     /     Internal estimate     ·     ' + s.currency + '     ·     SAMPLE',
    fmt.title,
    32,
  )
  banner('VANGUARD PERIMETER     /     ' + s.client, fmt.total, 30)
  banner(
    `${s.length.toLocaleString('en-US')} LF total   /   ${s.height} ft high   /   ${s.gauge} ga   /   ${s.gate ? s.gate + ' ft double gate' : 'No gate'}   /   ${s.barb ? '3-strand barbed wire' : 'No barbed wire'}`,
  )
  banner(
    `${s.method === 'concrete' ? 'Concrete set' : 'Driven posts'}   /   ${s.spacing} ft max spacing   /   ${s.tearout ? 'Full removal' : 'No removal'}   /   ${s.crew} people   /   ${q.days} crew-days`,
  )
  banner(
    `${s.pace} LF per day   /   ${s.shift} hr shifts   /   ${s.travel === 'local' ? 'Local' : (s.travel === 'stay' ? 'Overnight stay' : 'Daily commute') + ' · ' + s.drive + ' hr one way'}`,
  )
  const headers: Columns = {}
  const columns = ['Category', 'Item', 'Quantity', 'Unit']
  if (!field) columns.push('Rate (' + s.currency + ')', 'Total (' + s.currency + ')')
  columns.forEach((text, i) => {
    headers[letters[i]] = [fmt.heading, text]
  })
  rows.push(row(6, 23, headers))
  for (const line of q.rows) {
    if (field && line.section !== 'Supply' && line.section !== 'Removal') continue
    const n = rows.length + 1
    const data: Columns = {
      A: [fmt.label, line.section],
      B: [fmt.label, line.label],
      C: [fmt.qty, line.quantity],
      D: [fmt.unit, line.unit],
    }
    if (!field) {
      // Round paid hours per trip or day before multiplying, as in estimate().
      const cycles = line.label === 'Paid drive time' ? q.trips : line.label === 'Site labor' ? q.days : 1
      const product = `C${n}*E${n}`
      const amount = cycles === 1 ? `ROUND(${product},2)` : `ROUND(ROUND(${product}/${cycles},2)*${cycles},2)`
      data.E = [fmt.price, line.rate / 100]
      data.F = [fmt.subtotal, line.total / 100, amount]
    }
    rows.push(row(n, 25, data))
  }
  if (!field) {
    const cost = rows.length + 1,
      bid = cost + 1,
      profit = cost + 2
    const summary = (text: string, value: number, formula?: string, isMargin = false) => {
      const n = rows.length + 1
      merges.push(`A${n}:E${n}`)
      rows.push(
        row(n, 24, {
          A: [isMargin ? fmt.accent : fmt.total, text],
          F: [isMargin ? fmt.margin : fmt.sum, value, formula],
        }),
      )
    }
    summary('Total cost', q.cost / 100, `ROUND(SUM(F7:F${cost - 1}),2)`)
    summary('Bid before tax', q.bid / 100)
    summary('Gross profit', q.profit / 100, `ROUND(F${bid}-F${cost},2)`)
    summary('Gross margin', q.margin / 100, `IFERROR(F${profit}/F${bid},0)`, true)
    banner('Internal use only. Labor rounded per crew-day and paid drive time per round trip.')
  }
  banner('Verify property boundaries, utility locates, layout and quantities before work.', fmt.detail, 32)
  const widths = field ? [16, 37, 14, 15] : [15, 34, 14, 17, 18, 21]
  const cols = widths
    .map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`)
    .join('')
  return xml(`<worksheet xmlns="${main}">
  <sheetPr><tabColor rgb="FFFFCD35"/><pageSetUpPr fitToPage="1"/></sheetPr>
  <dimension ref="A1:${last}${rows.length}"/>
  <sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="6" topLeftCell="A7" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>${cols}</cols>
  <sheetData>${rows.join('')}</sheetData>
  <mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>
  <printOptions horizontalCentered="1"/>
  <pageMargins left="0.28" right="0.28" top="0.42" bottom="0.48" header="0.19" footer="0.23"/>
  <pageSetup paperSize="1" orientation="portrait" fitToWidth="1" fitToHeight="1"/>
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

export function workbook(q: Result, field: boolean): Uint8Array<ArrayBuffer> {
  const sheetName = field ? 'Crew sheet' : 'Internal estimate'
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
    <calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1"/>
  </workbook>`)
  return new Uint8Array(
    zipSync({
      '[Content_Types].xml': types,
      '_rels/.rels': relationships([['officeDocument', 'xl/workbook.xml']]),
      'xl/workbook.xml': book,
      'xl/_rels/workbook.xml.rels': relationships([
        ['worksheet', 'worksheets/sheet1.xml'],
        ['styles', 'styles.xml'],
      ]),
      'xl/worksheets/sheet1.xml': sheet(q, field),
      'xl/styles.xml': stylesheet,
    }),
  )
}
