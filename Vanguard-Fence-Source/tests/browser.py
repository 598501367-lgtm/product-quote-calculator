"""Run from source root after npm run build. Requires Edge, playwright, pdfminer.six and openpyxl."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from pdfminer.high_level import extract_text
from openpyxl import load_workbook
import sys

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge", headless=True)
    p = browser.new_page(viewport={"width": 1440, "height": 900}, accept_downloads=True,
                         reduced_motion="reduce")
    errors, network = [], []
    p.set_default_timeout(3500)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda msg: errors.append(msg.text) if msg.type=="error" else None)
    p.on("request", lambda r: network.append(r.url) if r.url.startswith("http") else None)
    p.goto(Path(sys.argv[1] if len(sys.argv)>1 else "dist/index.html").resolve().as_uri())
    p.evaluate("document.fonts.ready")
    def tool(key):
        p.locator('[data-demo="'+key+'"]').click()
    def btn(label):
        return p.get_by_role("button",name=label,exact=True)
    def close():
        p.keyboard.press('Escape')
        p.locator("dialog").wait_for(state="detached")
    def download(label, file):
        with p.expect_download() as pending:
            btn(label).click()
        pending.value.save_as("tests/"+file)
        return Path("tests/"+file)
    def export_quote(name, total):
        tool("preview")
        path = download("Download PDF", name+".pdf")
        raw = extract_text(path).lower()
        assert "vp-1048" in raw and total in raw and "ridgeline logistics" in raw, raw
        for term in ["18,000", "19,600", "4,400", "margin", "labor", "profit","wage", "overhead"]:
            assert term not in raw, (term, raw)
        close()
    def status(total, percent):
        assert p.locator('.bignum').inner_text().strip()==total, p.locator('.bignum').inner_text()
        assert p.locator('.percent').inner_text()==percent, p.locator('.percent').inner_text()
    def fit(width):
        p.wait_for_timeout(100)
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
        assert p.evaluate("Array.from(document.querySelectorAll('dialog')).every(d => d.scrollWidth <= d.clientWidth+1)"), width
    status('$24,000','25.00%')
    export_quote("sample","$24,000.00")
    print("Base PDF ready")
    tool("delay1")
    status('$24,000','18.33%')
    tool("preview")
    assert not btn("Download PDF").count()
    btn('Review bid').click()
    btn('Approve exception').click()
    assert btn('Download PDF').is_visible()
    close()
    tool("delay2")
    tool("preview")
    assert btn("Review bid").is_visible() and not btn("Download PDF").count()
    close()
    tool("delay1")
    tool("reprice")
    status("$24,500","20.00%")
    export_quote("adjusted","$24,500.00")
    print("Approval, repricing, public PDF checks passed")
    tool("rates")
    p.locator("dialog input[name=wage]").fill("45")
    btn("Apply rates").click()
    status("$24,500","16.73%")
    btn("Reset example").click()
    p.locator("dialog .primary").click()
    status('$24,000','25.00%')
    for field in (False,True):
        name = "crew" if field else "internal"
        if field: btn("Crew sheet").click()
        path = download("Excel",name+".xlsx")
        wb = load_workbook(path,data_only=True)
        ws = wb.active
        assert ws.max_column==(4 if field else 6),ws.max_column
        cells = [cell.value for row in ws.rows for cell in row]
        assert ("$" not in str(cells) and 24000 not in cells and 18000 not in cells) if field else (24000 in cells and 18000 in cells)
        csv = download("CSV",name+".csv").read_text(encoding="utf-8-sig")
        if field: assert '$' not in csv and "profit" not in csv.lower()
    print("Both Excel and CSV exports passed")
    btn("Stay over").click()
    p.get_by_label('Gate opening',exact=True).select_option('0')
    length = p.get_by_label("Total run",exact=True)
    length.fill('41000')
    length.press('Enter')
    assert "41,000 LF" in p.locator('.specstrip').inner_text()
    for width in (1280,1024,768,390,320):
        p.set_viewport_size(dict(width=width,height=800))
        p.reload()
        p.evaluate("document.fonts.ready")
        fit(width)
        tool("delay1")
        status('$24,000','18.33%')
        fit(width)
        tool("preview")
        fit(width)
        close()
        tool("rates")
        fit(width)
        close()
        btn("Edit customer").click()
        p.locator('dialog input[name=client]').fill("West Coast Fence")
        btn("Save name").click()
        p.locator("dialog").wait_for(state="detached")
        assert 'West Coast Fence' in p.locator(".client").text_content()
        if width==390:
            p.evaluate('window.scrollTo(0, document.body.scrollHeight)')
            p.wait_for_timeout(280)
            p.screenshot(path='tests/mobile_bottom.png')
            p.locator('.compact').click()
            assert p.locator(".impact .summary").bounding_box()['y'] >= 45
        print("Layout and edits",width)
    assert not errors,errors
    assert not network, network
    print("PASS. No network requests or console errors.")
    browser.close()
