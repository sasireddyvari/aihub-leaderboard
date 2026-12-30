"""Browser layout smoke test against the built static site."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def main():
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT / "_site"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for width in (320, 360, 390, 430, 768, 1024, 1440):
                page = browser.new_page(viewport={"width": width, "height": 850})
                page.on("pageerror", lambda exc: print(f"Browser error: {exc}", flush=True))
                page.on("console", lambda msg: print(f"Browser console: {msg.text}", flush=True) if msg.type == "error" else None)
                page.goto(url)
                assert page.title() == "AI Hub Leaderboard | Sasi Reddyvari"
                assert page.locator("h1").inner_text() == "AI Hub Leaderboard"
                logo = page.locator(".brand-mark .monogram")
                assert logo.is_visible()
                assert logo.get_attribute("viewBox") == "0 0 64 48"
                assert logo.locator("path").count() == 2
                assert page.locator(".brand-mark").get_attribute("href") == "https://sasireddyvari-about.web.app/"
                page.emulate_media(color_scheme="light")
                assert logo.evaluate("(el) => getComputedStyle(el).color") == "rgb(15, 23, 42)"
                page.locator("#theme").click()
                assert logo.evaluate("(el) => getComputedStyle(el).color") == "rgb(241, 245, 249)"
                page.locator("#theme").click()
                assert logo.evaluate("(el) => getComputedStyle(el).color") == "rgb(15, 23, 42)"
                page.locator("#dashboard").wait_for(state="visible", timeout=30_000)
                assert page.locator("#picks .pick").count() == 6
                assert page.locator("#freshness").inner_text().startswith("Refresh date: 20")
                assert page.locator("#rank-panel").is_hidden()
                assert page.locator("#picks .pick-rank").count() > 0
                page.locator(".quick-nav [data-tab=tools-panel]").click()
                assert "4.10 GB" in page.locator("#vector-result").inner_text()
                assert "16.00 GB" in page.locator("#gpu-result").inner_text()
                page.locator(".quick-nav [data-tab=retrieval-panel]").click()
                assert page.locator("#retrieval-picks").inner_text()
                page.locator(".quick-nav [data-tab=open-models]").click()
                assert page.locator("#shortlists article").count() == 2
                assert page.locator("#shortlists").is_visible()
                page.locator(".quick-nav [data-tab=rank-panel]").click()
                assert page.locator("#arena optgroup").count() >= 5
                assert page.locator("#category optgroup").count() >= 3
                assert page.locator("#category option[value=overall]").inner_text() == "All Tasks"
                assert page.locator("#org option[value=openai]").inner_text() == "OpenAI"
                assert page.locator("#rows tr").count() <= 10
                assert page.locator("#price-status").inner_text()
                row = page.locator("#rows tr").first
                row.wait_for()
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), f"Page overflow at {width}"
                for cell in row.locator("td").all():
                    box = cell.bounding_box()
                    assert box and box["x"] >= -1 and box["x"] + box["width"] <= width + 1, f"Clipped cell at {width}"
                assert row.evaluate("(el) => getComputedStyle(el).display") == ("grid" if width <= 800 else "table-row")
                name = row.locator("td").nth(1).inner_text()
                page.locator("#search").fill(name)
                page.locator("#rows tr").first.locator("input[type=checkbox]").check()
                assert name in page.locator("#compare").inner_text()
                page.locator("#search").fill("no-such-model-zzzz-123")
                assert page.locator("#empty").is_visible()
                page.locator("#reset-filters").click()
                assert page.locator("#search").input_value() == ""
                assert page.locator("#arena").input_value() == "text_style_control"
                print(f"PASS {width}px: all ranking fields fit; search and comparison work")
                page.close()
            browser.close()
        server.shutdown()


if __name__ == "__main__":
    main()
