import { useRef, useState, useEffect } from "react";
import { Camera, RotateCcw, Check, X } from "lucide-react";

const STEPS = [
  { key: "front", label: "Show the front", instruction: "Lay it flat, facing the camera" },
  { key: "back", label: "Now show the back", instruction: "Flip the garment around" },
];

export default function CameraCapture({ onComplete, onCancel }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [captured, setCaptured] = useState({});
  const [previewUrl, setPreviewUrl] = useState(null); // shows after capture, before confirm
  const [streamReady, setStreamReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let stream;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          setStreamReady(true);
        }
      })
      .catch((err) => {
        console.error("Camera error:", err);
        setError("Couldn't access camera. Use upload instead.");
      });

    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function takeShot() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0);
    setPreviewUrl(canvas.toDataURL("image/jpeg", 0.9));
  }

  function retake() {
    setPreviewUrl(null);
  }

  function confirmShot() {
    const canvas = canvasRef.current;
    canvas.toBlob((blob) => {
      const key = STEPS[stepIndex].key;
      const file = new File([blob], `${key}.jpg`, { type: "image/jpeg" });
      const updated = { ...captured, [key]: file };
      setCaptured(updated);
      setPreviewUrl(null);

      if (stepIndex + 1 < STEPS.length) {
        setStepIndex(stepIndex + 1);
      } else {
        onComplete(updated.front, updated.back);
      }
    }, "image/jpeg", 0.9);
  }

  const step = STEPS[stepIndex];

  if (error) {
    return (
      <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center z-50 gap-4 px-6 text-center">
        <p className="text-white">{error}</p>
        <button onClick={onCancel} className="text-white underline">Close</button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-50">
      {!previewUrl && (
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover absolute inset-0" />
      )}
      {previewUrl && (
        <img src={previewUrl} alt="preview" className="w-full h-full object-cover absolute inset-0" />
      )}
      <canvas ref={canvasRef} className="hidden" />

      {/* Top bar */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
        <button onClick={onCancel} className="bg-black/50 rounded-full p-2">
          <X size={18} className="text-white" />
        </button>
        <div className="bg-black/50 rounded-full px-3 py-1 text-white text-xs font-bold">
          {stepIndex + 1} / {STEPS.length}
        </div>
      </div>

      {/* Instruction */}
      {!previewUrl && (
        <div className="absolute top-16 left-4 right-4 bg-black/50 rounded-2xl px-5 py-3 text-center z-10">
          <div className="text-white font-extrabold text-lg">{step.label}</div>
          <div className="text-white/70 text-sm mt-1">{step.instruction}</div>
        </div>
      )}

      {/* Guide frame */}
      {!previewUrl && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div className="w-[80%] h-[55%] border-2 border-white/60 rounded-3xl" />
        </div>
      )}

      {/* Bottom controls */}
      <div className="absolute bottom-10 left-0 right-0 flex items-center justify-center gap-8 z-10">
        {!previewUrl ? (
          <button
            onClick={takeShot}
            disabled={!streamReady}
            className="w-16 h-16 rounded-full bg-white flex items-center justify-center border-4 border-white/30 disabled:opacity-40"
          >
            <div className="w-12 h-12 rounded-full bg-green-600 flex items-center justify-center">
              <Camera size={22} className="text-white" />
            </div>
          </button>
        ) : (
          <>
            <button onClick={retake} className="flex flex-col items-center gap-1">
              <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center">
                <RotateCcw size={22} className="text-white" />
              </div>
              <span className="text-white text-xs">Retake</span>
            </button>
            <button onClick={confirmShot} className="flex flex-col items-center gap-1">
              <div className="w-16 h-16 rounded-full bg-green-600 flex items-center justify-center">
                <Check size={26} className="text-white" />
              </div>
              <span className="text-white text-xs">Use photo</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}