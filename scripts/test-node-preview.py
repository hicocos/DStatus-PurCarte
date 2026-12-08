"""Check node previews and display settings on a panel that allows visitor details.

    python -m pip install playwright
    python -m playwright install chromium
    python scripts/test-node-preview.py http://127.0.0.1:5173 --node 'My node'

Optionally set CHROMIUM_PATH to use an existing browser. No panel data is saved.
"""
import argparse
import os

from playwright.sync_api import expect, sync_playwright


def check_settings(page, card, width, height):
    opener = page.get_by_role("button", name="本机显示设置", exact=True)
    opener.click()
    mobile = width < 768
    panel = page.get_by_role("dialog" if mobile else "complementary", name="本机显示设置")
    expect(panel).to_be_visible()
    if mobile:
        bounds = panel.bounding_box()
        assert bounds["height"] < height * 0.9, "Settings occupy the whole phone screen"
        assert bounds["y"] > 0 and bounds["y"] + bounds["height"] <= height + 1
    slider = panel.get_by_role("slider")
    slider.focus()
    slider.press("End")
    expect(slider).to_have_value("98")
    switch = panel.get_by_role("switch", name="线形流量进度条")
    original = switch.is_checked()
    switch.click()
    expect(switch).to_be_checked(checked=not original)
    page.keyboard.press("Escape")
    expect(panel).to_be_hidden()
    expect(opener).to_be_focused()
    opener.click()
    expect(slider).to_have_value("98")
    expect(switch).to_be_checked(checked=not original)
    disclosure = panel.get_by_role("button", name="卡片显示", exact=True)
    disclosure.click()
    checkbox = panel.get_by_role("checkbox", name="网速与流量", exact=True)
    expect(checkbox).to_be_checked()
    checkbox.uncheck()
    expect(card.locator('[data-section="traffic"]')).to_have_count(0)
    panel.get_by_role("button", name="恢复默认").click()
    expect(checkbox).to_be_checked()
    expect(card.locator('[data-section="traffic"]')).to_have_count(1)
    expect(slider).to_have_value("85")
    if mobile:
        page.mouse.click(2, 2)
    else:
        panel.get_by_role("button", name="关闭").click()
    expect(panel).to_be_hidden()


def check(browser, url, node, width, height, scheme):
    context = browser.new_context(
        viewport={"width": width, "height": height}, locale="zh-CN",
        is_mobile=width < 600, has_touch=width < 600, color_scheme=scheme,
    )
    try:
        page = context.new_page()
        page.goto(url, wait_until="domcontentloaded")
        card = page.locator("[data-card-type]").filter(has=page.get_by_text(node, exact=True))
        opener = card.locator('button[aria-haspopup="dialog"]').first
        opener.click()
        dialog = page.get_by_role("dialog")
        dialog.wait_for()
        panel = dialog.locator(".node-detail-panel")
        close = panel.locator('header button')
        assert dialog.evaluate("e => e.matches(':modal') && e.contains(document.activeElement)")
        assert close.bounding_box()["height"] >= 44

        # Paint two different backing colors and sample the same blank part
        # of the header. Even with site glass at 0%, these pixels must match.
        probe = page.evaluate_handle("""() => {
            const el = document.createElement('div');
            el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:#f00';
            document.body.append(el);
            return el;
        }""")
        def sample_header(color):
            probe.evaluate("(e, color) => {e.style.backgroundColor=color}", color)
            bounds = panel.locator("header").bounding_box()
            clip = {"x": bounds["x"] + 4, "y": bounds["y"] + 16, "width": 3, "height": 12}
            return page.screenshot(clip=clip)

        assert sample_header("red") == sample_header("lime"), "Background shows through the node preview"
        probe.evaluate("e => e.remove()")

        assert panel.evaluate("e => e.scrollWidth <= e.clientWidth + 1"), "Horizontal overflow"
        scroll = dialog.locator(".node-detail-scroll")
        distance, shift = scroll.evaluate("""e => {
            const button=e.closest('dialog').querySelector('header button');
            const top=button.getBoundingClientRect().top;
            e.scrollTop=e.scrollHeight;
            return [e.scrollTop, button.getBoundingClientRect().top-top];
        }""")
        assert abs(shift) <= 1, "Close button moved while scrolling"
        assert close.evaluate("""e => {
            const b=e.getBoundingClientRect();
            return e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
        }"""), "Close button is covered"

        page.keyboard.press("Escape")
        dialog.wait_for(state="hidden")
        assert opener.evaluate("e => document.activeElement === e"), "Focus did not return to the card"
        opener.click()
        dialog.wait_for()
        page.mouse.click(1, 1)
        dialog.wait_for(state="hidden")
        opener.click()
        close.click()
        dialog.wait_for(state="hidden")
        check_settings(page, card, width, height)
        print(f"PASS {width}x{height} {scheme}, detail scrolled {distance}px")
    finally:
        context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", help="URL of the running theme homepage in grid or compact view")
    parser.add_argument("--node", required=True, help="Exact visible name of a node")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            for viewport in [(320, 568, "light"), (384, 710, "dark"), (1280, 800, "light")]:
                check(browser, args.url, args.node, *viewport)
        finally:
            browser.close()
