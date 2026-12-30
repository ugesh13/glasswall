"""Makes the pictures in public/photo from three photographs (sources and licences: docs/PHOTOS.md).

    python scripts/photos.py <folder with goa.jpg, hyderabad.jpg, assembly.jpg> <output folder>

Needs Pillow and numpy. The lane was photographed on a grey day with its lamp off. Two things are ours:
the evening (a colour grade) and the light of the lamp (a second picture that only holds what the lamp adds).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)


def linear(im: Image.Image) -> np.ndarray:
    return (np.asarray(im.convert("RGB")).astype(np.float32) / 255) ** 2.2


def encode(a: np.ndarray) -> Image.Image:
    return Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8))


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def soft(mask: np.ndarray, radius: float) -> np.ndarray:
    im = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(im).astype(np.float32) / 255


def save(im: Image.Image, name: str, quality: int) -> None:
    path = OUT / name
    im.save(path, quality=quality, method=6) if path.suffix == ".webp" else im.save(path, quality=quality, optimize=True)
    print(f"{name}  {im.width}x{im.height}  {path.stat().st_size // 1024} KB")


def lane() -> None:
    W, H = 1600, 1200
    day = Image.open(SRC / "goa.jpg").convert("RGB").crop((250, 120, 250 + 2100, 120 + 1575)).resize((W, H), Image.LANCZOS)
    day = day.filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.UnsharpMask(2.2, 90, 2))
    a = linear(day)
    # The camera gave everything a red cast. Take it back on the ground and the houses.
    a = a * np.array([0.90, 1.02, 1.08], np.float32)
    lum = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    k = W / 2100

    def at(px, py):  # a point of the original photograph in the crop
        return (px - 250) * k, (py - 120) * k

    sky = soft(smooth(lum, 0.30, 0.46) * (y < at(0, 1000)[1]), 1.2)[..., None]
    up = np.clip(y / at(0, 1010)[1], 0, 1)[..., None]
    dusk_sky = (1 - up) * np.array([0.050, 0.105, 0.235]) + up * np.array([0.40, 0.34, 0.33])
    cloud = (soft(lum, 5) / max(1e-3, float(np.percentile(lum, 96))))[..., None]
    ground = a * np.array([0.190, 0.262, 0.43]) + lum[..., None] * np.array([0.012, 0.024, 0.048])
    dusk = ground * (1 - sky) + dusk_sky * (0.55 + 0.5 * cloud) * sky
    dusk = np.clip(dusk, 0, 1)

    # What the lamp adds: a pool on the road, light on everything near it, and the lamp itself.
    lx, ly = at(1100, 522)
    foot_x, foot_y = at(1150, 1085)
    r = np.hypot(x - lx, y - ly)
    down = y - foot_y
    pool = np.exp(-(((x - foot_x - np.maximum(down, 0) * 0.35) / (330 + np.maximum(down, 0) * 0.9)) ** 2)) * np.where(down > 0, np.exp(-((np.maximum(down, 0) / 300) ** 1.5)), np.exp(-((down / 60) ** 2)))
    on_ground = smooth(y, foot_y - 70, foot_y - 10)
    around = 1 / (1 + (r / 190) ** 2.4) * (1 - on_ground * 0.6) + 0.10 / (1 + (r / 620) ** 3)
    light = pool * on_ground * 2.6 + around * 1.55
    tint = np.array([1.0, 0.735, 0.44], np.float32)
    # Leaves in front of the sky have a bright fringe in the photograph, which must not catch the light.
    wide_sky = soft((soft(sky[..., 0], 2.5) > 0.06).astype(np.float32), 1.5)[..., None]
    lamp = (np.minimum(a, 0.42) * 0.92 + 0.012) * light[..., None] * tint * (1 - wide_sky)
    head = np.exp(-(((x - lx) * 0.80 + (y - ly) * 0.60) ** 2 / 15.0**2 + (-(x - lx) * 0.60 + (y - ly) * 0.80) ** 2 / 30.0**2) * 1.0)
    halo = 0.95 * np.exp(-r / 26) + 0.20 * np.exp(-r / 95) + 0.05 * np.exp(-r / 300)
    lamp = lamp + (head * 1.7)[..., None] * np.array([1.0, 0.92, 0.78]) + halo[..., None] * np.array([1.0, 0.76, 0.46])

    save(encode(dusk), "lane-dusk.webp", 80)
    save(encode(lamp), "lane-lamp.webp", 78)
    save(encode(dusk + lamp).resize((1200, 900), Image.LANCZOS), "lane-lit.webp", 80)


def city() -> None:
    im = Image.open(SRC / "hyderabad.jpg").convert("RGB")
    s = im.width / 1600
    # Shop signs are nobody's business here.
    for box in ((730, 455, 800, 485), (168, 410, 248, 428), (136, 318, 158, 336), (722, 560, 764, 578)):
        b = tuple(round(v * s) for v in box)
        im.paste(im.crop(b).filter(ImageFilter.GaussianBlur(11 * s)), b)
    crop = im.crop(tuple(round(v * s) for v in (0, 60, 1600, 1060))).resize((1920, 1200), Image.LANCZOS)
    a = linear(crop)
    lum = (a @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]
    a = lum + (a - lum) * 1.08
    a = 1 - (1 - np.clip(a * 1.28, 0, 1)) ** 1.12
    a = a * np.array([0.965, 1.0, 1.025]) + 0.006
    fine = encode(a).filter(ImageFilter.UnsharpMask(1.0, 30, 3))
    save(fine, "city.webp", 70)
    save(fine.resize((960, 600), Image.LANCZOS), "city-small.webp", 72)
    save(fine.filter(ImageFilter.GaussianBlur(26)).resize((320, 200), Image.LANCZOS), "city-soft.webp", 82)


def house() -> None:
    im = Image.open(SRC / "assembly.jpg").convert("RGB")
    a = linear(im.crop((0, 150, im.width, 150 + round(im.width * 0.72))).resize((1500, 1080), Image.LANCZOS))
    save(encode(a * np.array([1.04, 1.05, 1.07])), "assembly.webp", 78)


lane()
city()
house()
