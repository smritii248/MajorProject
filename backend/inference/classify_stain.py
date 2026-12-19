import os

import torch
import torch.nn as nn
import torchvision.models as models
import torchvision.transforms as T
from PIL import Image
import numpy as np
import cv2

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

class StainModel(nn.Module):
    def __init__(self, num_classes=6):
        super().__init__()
        base = models.efficientnet_b0(weights=None)
        self.backbone = nn.Module()
        self.backbone.features = base.features
        self.pool = nn.AdaptiveAvgPool2d(1)
        self.mask_branch = nn.Sequential(
            nn.Linear(8, 32),
            nn.ReLU(),
            nn.BatchNorm1d(32),
            nn.ReLU(),
            nn.Linear(32, 32),
        )
        self.classifier = nn.Sequential(
            nn.Linear(1280 + 32, 256),
            nn.ReLU(),
            nn.BatchNorm1d(256),
            nn.Dropout(0.3),
            nn.Linear(256, num_classes),
        )

    def forward(self, image, mask_feats):
        x = self.backbone.features(image)
        x = self.pool(x)
        x = torch.flatten(x, 1)
        m = self.mask_branch(mask_feats)
        return self.classifier(torch.cat([x, m], dim=1))

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "..", "models", "stain_model_v3_best.pt")
checkpoint = torch.load(MODEL_PATH, map_location=device)
CLASS_NAMES = checkpoint["class_names"]

model = StainModel(num_classes=len(CLASS_NAMES))
model.load_state_dict(checkpoint["model_state_dict"])
model.to(device)
model.eval()

transform = T.Compose([
    T.Resize((224, 224)),
    T.ToTensor(),
    T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

def generate_pseudo_mask(image_bgr):
    """Heuristic substitute for a real segmentation mask — flags color-anomalous regions."""
    lab = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2LAB)
    median_color = np.median(lab.reshape(-1, 3), axis=0)
    diff = np.linalg.norm(lab.astype(np.float32) - median_color, axis=2)
    threshold = np.percentile(diff, 90)
    mask = (diff > threshold).astype(np.uint8) * 255
    kernel = np.ones((5, 5), np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
    return mask

def compute_mask_features(mask):
    h, w = mask.shape
    binary = (mask > 127).astype(np.uint8)
    total_pixels = h * w
    coverage = float(binary.sum()) / total_pixels

    num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(binary, connectivity=8)
    if num_labels <= 1:
        return [coverage, 0.0, 0.0, 1.0, 0.0, 0.0, 0.5, 0.5]

    areas = stats[1:, cv2.CC_STAT_AREA]
    largest_idx = int(np.argmax(areas)) + 1
    x, y, bw, bh, area = stats[largest_idx]
    bbox_width = bw / w
    bbox_height = bh / h
    aspect_ratio = (bw / bh) if bh > 0 else 0.0
    largest_cc = area / total_pixels
    num_components = float(num_labels - 1)
    cx, cy = centroids[largest_idx]

    return [coverage, bbox_width, bbox_height, aspect_ratio, largest_cc, num_components, cx / w, cy / h]

def predict_stain(image_path):
    pil_img = Image.open(image_path).convert("RGB")
    img_tensor = transform(pil_img).unsqueeze(0).to(device)

    cv_img = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    cv_img = cv2.resize(cv_img, (224, 224))
    pseudo_mask = generate_pseudo_mask(cv_img)
    mask_feats = compute_mask_features(pseudo_mask)
    mask_tensor = torch.tensor([mask_feats], dtype=torch.float32).to(device)

    with torch.no_grad():
        output = model(img_tensor, mask_tensor)
        probs = torch.softmax(output, dim=1)
        confidence, predicted_idx = torch.max(probs, dim=1)

    level = CLASS_NAMES[predicted_idx.item()]
    return {
        "stain_level": level,
        "stain_label": level.replace("_", " ").title(),
        "stain_confidence": round(confidence.item(), 3)
    }