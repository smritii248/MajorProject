import torch
import torch.nn as nn
import torchvision.models as models
import torchvision.transforms as T
from PIL import Image

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

label_to_idx = {"Reuse": 0, "Export": 1, "Recycle": 2, "Other": 3}
idx_to_label = {v: k for k, v in label_to_idx.items()}

class TwoBranchModel(nn.Module):
    def __init__(self, num_classes=4):
        super().__init__()
        base_front = models.efficientnet_v2_m(weights=None)
        base_back = models.efficientnet_v2_m(weights=None)
        self.front_features = nn.Sequential(*list(base_front.children())[:-1])
        self.back_features = nn.Sequential(*list(base_back.children())[:-1])
        feat_dim = base_front.classifier[1].in_features
        self.classifier = nn.Sequential(
            nn.Flatten(),
            nn.Linear(feat_dim * 2, 512),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(512, num_classes)
        )

    def forward(self, front, back):
        f = self.front_features(front)
        b = self.back_features(back)
        combined = torch.cat([f, b], dim=1)
        return self.classifier(combined)

model = TwoBranchModel(num_classes=4)
import os
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
model.load_state_dict(torch.load(os.path.join(BASE_DIR, "..", "models", "best_model.pt"), map_location=device))
model.to(device)
model.eval()

transform = T.Compose([
    T.Resize((300, 300)),
    T.ToTensor(),
    T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

def predict(front_image_path, back_image_path):
    front = Image.open(front_image_path).convert("RGB")
    back = Image.open(back_image_path).convert("RGB")
    front = transform(front).unsqueeze(0).to(device)
    back = transform(back).unsqueeze(0).to(device)

    with torch.no_grad():
        output = model(front, back)
        probs = torch.softmax(output, dim=1)
        confidence, predicted_idx = torch.max(probs, dim=1)

    return {
        "prediction": idx_to_label[predicted_idx.item()],
        "confidence": round(confidence.item(), 3)
    }