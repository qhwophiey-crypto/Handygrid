"""Write compressed WebP copies of the landing page photos to public/images/opt/.

Requires Pillow (pip install pillow). Run from frontend/:
    python3 scripts/optimize-landing-images.py
Then point LandingHero.jsx / ProviderCta.jsx at images/opt/*.webp.
"""
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent / "public" / "images"
SOURCES = {
    "hero-technician": ("hero_real_human_takoradi_1794929542762.jpg", (1040, 780)),
    "hero-plumber": ("provider_plumber_ghana_1794927092592.jpg", (960, 1140)),
    "hero-stylist": ("provider_stylist_clean_1794928919648.jpg", (960, 1140)),
    "provider-opportunity": ("provider_opportunity_ghana_1794927093790.jpg", (1200, 900)),
}

out = ROOT / "opt"
out.mkdir(exist_ok=True)
for name, (src, size) in SOURCES.items():
    image = ImageOps.fit(Image.open(ROOT / src).convert("RGB"), size, Image.LANCZOS)
    image.save(out / f"{name}.webp", "WEBP", quality=72, method=6)
    print(name, (out / f"{name}.webp").stat().st_size // 1024, "KB")
