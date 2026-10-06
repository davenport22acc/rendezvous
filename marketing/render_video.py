"""Render a promo HTML frame by frame (deterministic) and encode to MP4.
Usage: python3 render_video.py [promo-30s.html|promo-b2b-30s.html] [--preview]"""
import sys, os, subprocess, shutil
from playwright.sync_api import sync_playwright
FPS = 30; DUR = 30
here = os.path.dirname(os.path.abspath(__file__))
frames = os.path.join(here, "_frames"); shutil.rmtree(frames, ignore_errors=True); os.makedirs(frames)
preview = "--preview" in sys.argv
src = next((a for a in sys.argv[1:] if a.endswith(".html")), "promo-30s.html")
name = {"promo-30s.html": "rendezvous-promo-30s", "promo-b2b-30s.html": "rendezvous-promo-b2b-30s"}.get(src, src[:-5])
times = [3, 8, 13.5, 19.8, 25.5, 29] if preview else [i / FPS for i in range(FPS * DUR)]
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 760}, device_scale_factor=1)
    pg.goto("file://" + os.path.join(here, src))
    stage = pg.locator("#stage")
    for n, t in enumerate(times):
        pg.evaluate(f"render({t})")
        stage.screenshot(path=f"{frames}/{n:04d}.png")
    b.close()
if preview:
    from PIL import Image
    ims = [Image.open(f"{frames}/{n:04d}.png").resize((640, 360)) for n in range(len(times))]
    sheet = Image.new("RGB", (1280, 1080), "white")
    for i, im in enumerate(ims): sheet.paste(im, ((i % 2) * 640, (i // 2) * 360))
    sheet.save(os.path.join(here, "_preview.png")); print("preview ok")
else:
    out = os.path.join(here, name + ".mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{frames}/%04d.png",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", out], check=True)
    shutil.rmtree(frames); print("video ok", os.path.getsize(out))
