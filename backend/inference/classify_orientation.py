import torch
import torch.nn as nn
import timm
from torchvision import transforms
from PIL import Image

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

LABELS = ["front", "back"]

model = timm.create_model("tf_efficientnetv2_m", pretrained=False)
in_features = model.classifier.in_features
model.classifier = nn.Linear(in_features, 2)



import os
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
model.load_state_dict(torch.load(os.path.join(BASE_DIR, "models", "best_orientation_model.pt"), map_location=device))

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
        "orientation": LABELS[predicted_idx.item()],
        "confidence": round(confidence.item(), 3)
    }