import os

import torch
import torch.nn as nn
import timm
from torchvision import transforms
from PIL import Image

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

CLASS_NAMES = [
    'long_sleeve_dress', 'long_sleeve_outwear', 'long_sleeve_top',
    'short_sleeve_dress', 'short_sleeve_outwear', 'short_sleeve_top',
    'shorts', 'skirt', 'sling', 'sling_dress', 'trousers', 'vest', 'vest_dress'
]

model = timm.create_model("tf_efficientnetv2_m", pretrained=False)
in_features = model.classifier.in_features
model.classifier = nn.Linear(in_features, len(CLASS_NAMES))
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "..", "models", "best_model_finetuned.pth")
model.load_state_dict(torch.load(MODEL_PATH, map_location=device))
model.to(device)
model.eval()

transform = transforms.Compose([
    transforms.Resize((384, 384)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

def predict(image_path):
    img = Image.open(image_path).convert("RGB")
    img = transform(img).unsqueeze(0).to(device)

    with torch.no_grad():
        output = model(img)
        probs = torch.softmax(output, dim=1)
        confidence, predicted_idx = torch.max(probs, dim=1)

    return {
        "prediction": CLASS_NAMES[predicted_idx.item()],
        "confidence": round(confidence.item(), 3)
    }