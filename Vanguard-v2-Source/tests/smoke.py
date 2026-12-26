"""Run python tests/smoke.py [path to standalone HTML or loopback URL].

Uses Playwright + MS Edge, openpyxl and pdfminer.six. All outputs are test fixtures
in tests/qa-tmp. No publishing or external services are needed.
"""
from decimal import Decimal
from pathlib import Path
import re
import sys

from openpyxl import load_workbook
from pdfminer.high_level import extract_text, extract_pages
from pdfminer.layout import LTLine, LTCurve, LTRect
from playwright.sync_api import expect, sync_playwright

HERE = Path(__file__).resolve().parent
OUT = HERE / 'qa-tmp'
OUT.mkdir(exist_ok=True)
arg = sys.argv[1] if len(sys.argv) > 1 else str(HERE.parent / 'dist' / 'index.html')
URL = arg if arg.startswith(('http://localhost:', 'http://127.0.0.1:')) else Path(arg).resolve(strict=True).as_uri()


def set_number(page, label, value):
    field = page.get_by_label(label, exact=True)
    field.fill(str(value))
    field.press('Enter')


def download(page, button, name):
    with page.expect_download(timeout=20000) as result:
        button.click()
    file = OUT / name
    assert result.value.suggested_filename.endswith(file.suffix)
    result.value.save_as(file)
    assert result.value.failure() is None
    return file


def check_pdf(path, total):
    data = path.read_bytes()
    assert data.startswith(b'%PDF-') and not re.search(rb'/Subtype\s*/Image\b', data)
    page, = extract_pages(str(path))
    assert sum(isinstance(item, (LTLine, LTCurve, LTRect)) and item.width > 1
               and 475 < item.y0 < 670 for item in page) >= 15, 'Missing elevation geometry'
    text = extract_text(str(path))
    compact = re.sub(r'\s+', '', text)
    assert 'NorthstarLogistics' in compact and 'QT-2026-089' in compact, text
    assert re.search(r'\d+\.\dm', compact), text
    assert total in compact, text
    assert not re.search(r'\b(?:margin|profit|approval|cost|internal)\b|5,473\.00', text, re.I), text
    assert text.count('\f') == 1


def check_bom(path, bolts, cost):
    book = load_workbook(path, data_only=True)
    sheet = book.active
    rows = {row[1]: row for row in sheet.values if row[1]}
    assert sheet.freeze_panes and sheet.auto_filter.ref
    assert rows['ANC-M12'][5:7] == (24, bolts)
    assert rows['ANC-M12'][10] == bolts * 5.50
    assert rows['Total cost (USD)'][10] == cost
    book.close()


def no_overflow(page):
    page.wait_for_function('document.fonts.status === "loaded"')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), page.viewport_size


def run(page):
    page.set_default_timeout(5500)
    page.goto(URL)
    el = page.locator
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    status = el('.pricing .status')
    price = el('.pricebar strong')
    pdf, bom = el('.actions .primary'), el('.actions .secondary')
    client = el('nav button').nth(1)
    sales = el('nav button').nth(0)
    expect(price).to_have_text('$8,420.00')
    expect(el('.facts b').nth(0)).to_have_text('4')
    expect(el('.facts b').nth(1)).to_have_text('6')
    expect(el('.facts b').nth(2)).to_have_text('24')
    no_overflow(page)
    page.screenshot(path=OUT / 'sales.png', full_page=True)
    check_bom(download(page, bom, 'sample.xlsx'), 24, 5473)
    check_pdf(download(page, pdf, 'sample.pdf'), '$8,420.00')
    print('PASS default BOM, quantities, PDF and price')

    button('Zoom in').click()
    expect(button('Fit drawing')).to_have_text('125%')
    button('Fit drawing').click()
    expect(button('Fit drawing')).to_have_text('100%')
    button('Show dimensions').click()
    expect(button('Show dimensions')).to_have_attribute('aria-pressed', 'false')
    button('Show dimensions').click()
    button('Expand drawing').click()
    expect(el('dialog .drawing')).to_be_visible()
    page.keyboard.press('Escape')
    expect(el('dialog')).to_have_count(0)
    print('PASS zoom, dimensions and expanded view')

    set_number(page, 'Anchor bolt quantity', 32)
    expect(el('.adjusted .override')).to_contain_text('Manual +8')
    check_bom(download(page, bom, 'spare.xlsx'), 32, 5518)
    amended = price.inner_text()
    assert amended != '$8,420.00'
    client.click()
    expect(bom).to_have_count(0)
    expect(el('.materials, .pricing')).to_have_count(0)
    expect(el('.grand strong')).to_have_text(amended)
    assert not re.search(r'\b(?:margin|cost|profit|approval|internal)\b', el('body').inner_text(), re.I)
    cents = lambda t: Decimal(t.strip().replace('$', '').replace(',', ''))
    lines = el('.clientRow > b').all_inner_texts()
    assert sum(map(cents, lines)) == cents(amended)
    page.screenshot(path=OUT / 'client.png', full_page=True)
    check_pdf(download(page, pdf, 'spare.pdf'), amended)
    sales.click()
    button('Reset Anchor bolt').click()
    expect(price).to_have_text('$8,420.00')
    expect(el('.adjusted')).to_have_count(0)
    print('PASS manual adjustment, amended XLSX, client totals, price isolation, amended PDF and reset')

    expect(el('.profit-readout')).to_contain_text('$7,016.67')
    rail = page.get_by_label('Target gross margin', exact=True)
    initial_y = rail.bounding_box()['y']
    button('Test approval').click()
    assert abs(rail.bounding_box()['y'] - initial_y) <= 1
    expect(status).to_have_text('Approval required')
    expect(page.get_by_label('Target margin percent')).to_have_value('18')
    client.click()
    expect(pdf).to_be_disabled()
    sales.click()
    pdf.click()
    button('Approve quote').click()
    expect(status).to_have_text('Manager approved')
    button('Restore 35%').click()
    expect(price).to_have_text('$8,420.00')
    expect(status).to_have_text('Within policy')
    set_number(page, 'Target margin percent', 32)
    button('Test approval').click()
    button('Restore 32%').click()
    expect(page.get_by_label('Target margin percent')).to_have_value('32')
    print('PASS reversible approval demo, draft until approved, restores original and custom targets')

    set_number(page, 'Target margin percent', 16)
    expect(status).to_have_text('Approval required')
    page.screenshot(path=OUT / 'approval-required.png', full_page=True)
    client.click()
    expect(pdf).to_be_disabled()
    expect(el('.paper h2').first).to_contain_text('Draft')
    sales.click()
    pdf.click()
    expect(el('dialog')).to_be_visible()
    button('Cancel').click()
    expect(status).to_have_text('Approval required')
    pdf.click()
    button('Approve quote').click()
    expect(status).to_have_text('Manager approved')
    check_pdf(download(page, pdf, 'approved.pdf'), price.inner_text())
    button('Increase Anchor bolt').click()
    expect(status).to_have_text('Approval required')
    pdf.click()
    button('Approve quote').click()
    set_number(page, 'Target margin percent', 17)
    expect(status).to_have_text('Approval required')
    button('22% floor').click()
    expect(status).to_have_text('Within policy')
    page.get_by_role('button', name=re.compile('Distributor')).click()
    expect(status).to_have_text('Approval required')
    button('28% min target').click()
    expect(status).to_have_text('Within policy')
    set_number(page, 'Target margin percent', 27)
    expect(status).to_have_text('Approval required')
    print('PASS approval required, locked client PDF, cancel, approve, invalidate on quantity and price changes, distributor floor')

    button('Reset').click()
    button('Reset quote').click()
    expect(price).to_have_text('$8,420.00')
    slide = page.get_by_role('switch', name=re.compile('Sliding'))
    swing = page.get_by_role('switch', name=re.compile('Swing'))
    swing.click()
    button('Test approval').click()
    expect(el('.materials tbody tr')).to_have_count(7)
    for w,h in [(1440,900), (1366,768), (1280,720)]:
        page.set_viewport_size({'width': w, 'height': h})
        no_overflow(page)
        assert el('.pricebar').evaluate('e => e.getBoundingClientRect().bottom') <= h, (w,h)
        assert el('.totalbar').evaluate('e => e.getBoundingClientRect().bottom') <= h, (w,h)
        if w == 1440:
            assert el('.bom-scroll').evaluate('e => e.clientHeight >= e.scrollHeight')
            page.screenshot(path=OUT / 'both-gates.png')
    page.set_viewport_size({'width':1440,'height':900})
    button('Restore 35%').click()
    swing.click()
    slide.click()
    for span, bays in [(24, 12), (48, 24), (100, 50)]:
        set_number(page, 'Exact span', span)
        expect(el('.stage .elevation rect[fill*="mesh"]')).to_have_count(bays)
        expect(el('.stage .elevation .subdim')).to_contain_text(str(bays) + ' bays')
    check_pdf(download(page, pdf, 'no-gates.pdf'), price.inner_text())
    print('PASS both-gate desktop layout, 12/24/50 actual mesh bays, vector export for 100 m')
    set_number(page, 'Exact span', 2)
    expect(el('.facts b').nth(0)).to_have_text('1')
    expect(el('.facts b').nth(1)).to_have_text('2')
    page.screenshot(path=OUT / 'short.png', full_page=True)
    slide.click()
    swing.click()
    expect(page.get_by_label('Exact span')).to_have_value('6.0')
    set_number(page, 'Exact span', 100)
    set_number(page, 'Corners quantity', 8)
    expect(el('.facts b').nth(0)).to_have_text('48')
    expect(el('.facts b').nth(1)).to_have_text('59')
    expect(el('.facts b').nth(2)).to_have_text('236')
    button('Impact barrier').click()
    button('RAL 7016').click()
    button('2.4 m').click()
    page.get_by_role('checkbox', name=re.compile('Installation')).click()
    no_overflow(page)
    page.screenshot(path=OUT / 'long.png', full_page=True)
    check_pdf(download(page, pdf, 'long.pdf'), price.inner_text())
    button('Machine guard').click()
    set_number(page, 'Exact span', 21.7)
    check_pdf(download(page, pdf, 'guard.pdf'), price.inner_text())
    print('PASS short span, gate minimum, long span, corners, finish, product and installation')

    button('Reset').click()
    button('Reset quote').click()
    for width, height in [(1280,720), (1024,768), (768,1024), (390,844), (320,690)]:
        page.set_viewport_size({'width':width, 'height':height})
        no_overflow(page)
        if width == 390:
            page.screenshot(path=OUT / 'mobile.png', full_page=True)
        client.click()
        no_overflow(page)
        expect(el('.grand strong')).to_have_text('$8,420.00')
        if width == 390:
            page.screenshot(path=OUT / 'mobile-client.png', full_page=True)
        sales.click()
    print('PASS sales and client widths from 320 to 1280')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge', headless=True)
        page = browser.new_page(viewport={'width':1440,'height':900}, accept_downloads=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        try:
            run(page)
            assert not errors, errors
            print('PASS no browser errors')
        except Exception:
            print(errors)
            page.screenshot(path=OUT / 'failure.png', full_page=True)
            raise
        finally:
            browser.close()
