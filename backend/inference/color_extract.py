from PIL import Image
import numpy as np
from sklearn.cluster import KMeans

COLOR_NAMES = {
    "Black": (20, 20, 20), "White": (245, 245, 245), "Grey": (128, 128, 128),
    "Red": (200, 30, 30), "Maroon": (128, 0, 32), "Burgundy": (100, 20, 40),
    "Blue": (30, 60, 180), "Navy": (20, 30, 80), "Teal": (20, 110, 110),
    "Green": (40, 130, 60), "Olive": (100, 110, 40),
    "Yellow": (220, 200, 40), "Orange": (230, 120, 30), "Rust": (150, 70, 30),
    "Pink": (230, 150, 180), "Purple": (120, 60, 150),
    "Brown": (110, 70, 40), "Beige": (220, 200, 170), "Cream": (240, 230, 200),
    "Indigo": (60, 50, 130),
}

def closest_color_name(rgb):
    r, g, b = rgb
    best_name, best_dist = "Unknown", float("inf")
    for name, (cr, cg, cb) in COLOR_NAMES.items():
        dist = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2
        if dist < best_dist:
            best_dist = dist
            best_name = name
    return best_name

def get_dominant_color(image_path, resize_to=150, crop_ratio=0.55, k=4):
    img = Image.open(image_path).convert("RGB")
    img = img.resize((resize_to, resize_to))

    w, h = img.size
    left = int(w * (1 - crop_ratio) / 2)
    top = int(h * (1 - crop_ratio) / 2)
    img = img.crop((left, top, w - left, h - top))

    pixels = np.array(img).reshape(-1, 3).astype(float)

    brightness = pixels.mean(axis=1)
    mask = (brightness > 25) & (brightness < 230)
    filtered = pixels[mask]
    if len(filtered) < k:
        filtered = pixels

    kmeans = KMeans(n_clusters=k, n_init=4, random_state=0).fit(filtered)
    counts = np.bincount(kmeans.labels_)
    dominant_cluster = kmeans.cluster_centers_[np.argmax(counts)]

    return closest_color_name(tuple(dominant_cluster))