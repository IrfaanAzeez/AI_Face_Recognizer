/* AI Face Recognizer - Client-side using face-api.js
   Follows the structured output defined in Problem.txt
*/

const els = {
  video: null,
  overlay: null,
  startCamBtn: null,
  stopCamBtn: null,
  imageUpload: null,
  inputImage: null,
  // HUD-only mode: no results/status elements
};

// Candidate model locations: will try in this order until one works
const MODEL_URLS = [
  "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js/models",
  // Alternative CDN (folder name differs)
  "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model",
  // Local fallback (user can place models here)
  "./models",
];
let mediaStream = null;
let analyzingInterval = null; // legacy interval
let analyzing = false; // raf-based loop flag
let ageEma = null; // simple smoothing for age estimates
let detectorPref = 'ssd'; // 'tiny' | 'ssd' — default to SSD for robustness

function setStatus(msg) { console.log('[Status]', msg); }

async function tryLoadFrom(baseUrl) {
  console.log("Loading models from:", baseUrl);
  const loadAll = Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(baseUrl),
    faceapi.nets.faceLandmark68Net.loadFromUri(baseUrl),
    faceapi.nets.ageGenderNet.loadFromUri(baseUrl),
    faceapi.nets.faceExpressionNet.loadFromUri(baseUrl),
    // Preload SSD Mobilenet for fallback detection
    faceapi.nets.ssdMobilenetv1.loadFromUri(baseUrl),
  ]);
  // Enforce a timeout per base URL to avoid hanging indefinitely on blocked CDNs
  const timeoutMs = 8000;
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error(`Timed out after ${timeoutMs} ms`)), timeoutMs));
  await Promise.race([loadAll, timeout]);
}

async function loadModels() {
  let lastErr = null;
  for (const url of MODEL_URLS) {
    try {
      await tryLoadFrom(url);
      console.log("Models loaded from:", url);
      return { ok: true, url };
    } catch (err) {
      console.warn("Model load failed from", url, err);
      lastErr = err;
    }
  }
  return { ok: false, error: lastErr };
}

function getDetectionOptions() {
  if (detectorPref === 'ssd' && faceapi?.nets?.ssdMobilenetv1?.params) {
    return new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 });
  }
  return new faceapi.TinyFaceDetectorOptions({
    inputSize: 416,
    scoreThreshold: 0.2,
  });
}

function getAgeRange(age) {
  // Provide a reasonable range around the estimated age
  const pad = 6; // years
  const low = Math.max(0, Math.floor(age - pad));
  const high = Math.min(85, Math.ceil(age + pad));
  return `${low}-${high} years`;
}

function getDominantExpression(expressions) {
  if (!expressions) return { label: 'Neutral', score: 0 };
  let best = { label: 'neutral', score: 0 };
  for (const [label, score] of Object.entries(expressions)) {
    if (score > best.score) best = { label, score };
  }
  // Title case label
  const titled = best.label.charAt(0).toUpperCase() + best.label.slice(1);
  return { label: titled, score: best.score };
}

function mapMoodFromExpression(label) {
  // Simple mapping to broader mood
  const l = (label || '').toLowerCase();
  if (l === 'happy') return 'Positive / Cheerful';
  if (l === 'sad') return 'Low / Reflective';
  if (l === 'angry') return 'Tense / Frustrated';
  if (l === 'surprised') return 'Alert / Surprised';
  if (l === 'fearful') return 'Anxious / Concerned';
  if (l === 'disgusted') return 'Uncomfortable';
  return 'Calm / Neutral';
}

function suggestionsForMood(label) {
  const l = (label || '').toLowerCase();
  switch (l) {
    case 'happy':
      return 'Keep the positive energy! Consider sharing a smile or taking on a creative task.';
    case 'sad':
      return 'Try a short break, a walk, or listening to calming music. Reach out to a friend if helpful.';
    case 'angry':
      return 'Deep breathing or a brief stretch can help. Consider pausing before continuing tasks.';
    case 'surprised':
      return 'Stay curious and take a moment to process new information calmly.';
    case 'fearful':
      return 'Grounding techniques (5-4-3-2-1) may help. Seek a well-lit, comfortable space.';
    case 'disgusted':
      return 'Refocus on something pleasant and step away from any unpleasant stimuli.';
    default:
      return 'Maintain steady pace and posture. Hydration and short breaks support focus.';
  }
}

function renderResults(d) {
  const { age, gender, exprLabel, mood, expressions, landmarksFound } = d;

  const summary = `Detected age range: ${getAgeRange(age)}. Dominant expression: ${exprLabel}. Overall mood: ${mood}.`;

  const problem = `Understanding age ranges and expressions helps personalize experiences, support wellness checks, and inform human-centered design.`;

  const techniques = [
    'Facial detection and landmark mapping',
    'Deep learning models for age estimation',
    'CNN-based expression recognition',
    'Sentiment and mood classification using facial features',
  ];

  const frameworks = [
    'OpenCV concepts for detection logic',
    'face-api.js (feature extraction, age/gender, expressions)',
    "Ekman’s Emotional Framework (Happiness, Sadness, Anger, Surprise, Fear, Disgust, Neutral)",
    'Simple ensembling (multiple detections over time)',
  ];

  const steps = [
    'Detect and crop the face from image/video.',
    'Extract facial landmarks.',
    'Apply deep learning models for age estimation.',
    'Analyze expressions to classify mood/emotion.',
    'Summarize results in natural language.',
  ];

  const dataReq = [
    'Face image (JPG/PNG) or webcam feed',
    'Good lighting conditions for accuracy',
    'Demographic context (optional for refining age prediction)',
    'Multiple samples for higher accuracy',
  ];

  const themes = [
    'Mood Tracker → Detects emotional wellbeing',
    'Age Estimator → Predicts biological age range',
    'Expression Insight → Real-time expression recognition',
    'Smart Companion → Personalized AI assistant based on user’s mood',
  ];

  const important = [
    'Ensure responses are respectful and avoid offensive interpretations.',
    'Age estimation must be provided as a range, not exact value.',
    'Emotions should be described in simple, human-friendly terms.',
    `Always combine analysis with useful suggestions (e.g., if sad → suggest relaxation, if happy → encourage positivity). Suggestion: ${suggestionsForMood(exprLabel)}`,
  ];

  // HUD-only: compact probabilities for HUD second line

  // Update HUD overlay (concise info on top of the video)
  const hud = document.getElementById('hud');
  if (hud) {
    hud.innerHTML = `
      <div><strong>${exprLabel}</strong> • ${getAgeRange(age)} • ${mood}</div>
      <div style="opacity:.9;font-size:.85em">${Object.entries(expressions || {}).map(([k,v])=>`${k}: ${(v*100).toFixed(0)}%`).join(' | ')}</div>
    `;
  }
}

async function analyzeOnce(source) {
  const canvas = els.overlay;
  if (!source || !canvas) return;

  // Match canvas to source size
  canvas.width = source.videoWidth || source.naturalWidth || source.width;
  canvas.height = source.videoHeight || source.naturalHeight || source.height;

  const displaySize = { width: canvas.width, height: canvas.height };

  if (!displaySize.width || !displaySize.height) {
    setStatus('Waiting for source to be ready…');
    return;
  }

  try {
    let detections = await faceapi
      .detectAllFaces(source, getDetectionOptions())
      .withFaceLandmarks()
      .withFaceExpressions()
      .withAgeAndGender();

    // If nothing detected with Tiny, try SSD once
    if ((!detections || detections.length === 0) && detectorPref === 'tiny' && faceapi?.nets?.ssdMobilenetv1) {
      setStatus('No face with Tiny; retrying with SSD Mobilenet…');
      detectorPref = 'ssd';
      detections = await faceapi
        .detectAllFaces(source, getDetectionOptions())
        .withFaceLandmarks()
        .withFaceExpressions()
        .withAgeAndGender();
    }

    // Final fallback: try detectSingleFace
    if (!detections || detections.length === 0) {
      const single = await faceapi
        .detectSingleFace(source, getDetectionOptions())
        .withFaceLandmarks()
        .withFaceExpressions()
        .withAgeAndGender();
      if (single) detections = [single];
    }

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Draw the source frame so overlay shows the image/video beneath annotations
    try { ctx.drawImage(source, 0, 0, canvas.width, canvas.height); } catch (_) {}

    if (!detections || detections.length === 0) {
      setStatus('No face detected. Ensure good lighting and a frontal face.');
      const hud = document.getElementById('hud');
      if (hud) hud.textContent = 'No face detected';
      return;
    }
    setStatus(`Detections: ${detections.length}`);

    const resized = faceapi.resizeResults(detections, displaySize);
    faceapi.draw.drawDetections(canvas, resized);
    faceapi.draw.drawFaceLandmarks(canvas, resized);

    // Aggregate across faces, but report the most prominent (largest box)
    const primary = resized.sort((a, b) => (b.detection.box.area - a.detection.box.area))[0];
    let { age, gender, expressions } = primary;

    // Smooth age via EMA to reduce frame-to-frame jitter
    if (typeof age === 'number') {
      ageEma = ageEma == null ? age : ageEma * 0.8 + age * 0.2;
      age = ageEma;
    }

    const { label: exprLabel } = getDominantExpression(expressions);
    const mood = mapMoodFromExpression(exprLabel);

    // Draw text labels near the detection box
    const box = primary.detection.box;
    const lines = [
      `Age: ${getAgeRange(age)}`,
      `Expr: ${exprLabel}`,
      gender ? `Gender: ${gender}` : undefined,
    ].filter(Boolean);
    const drawText = new faceapi.draw.DrawTextField(lines, box.bottomLeft);
    drawText.draw(canvas);

    renderResults({
      age,
      gender,
      exprLabel,
      mood,
      expressions,
      landmarksFound: !!primary.landmarks,
    });
    setStatus(`Detected: ${exprLabel}, ${getAgeRange(age)}`);
  } catch (err) {
    console.error('Analyze error:', err);
    setStatus('Error during analysis. See console.');
  }
}

function startAnalyzeLoop() {
  if (analyzing) return;
  analyzing = true;
  const tick = async () => {
    if (!analyzing) return;
    try {
      await analyzeOnce(els.video);
    } catch (e) {
      console.warn('Analyze tick error:', e);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function stopAnalyzeLoop() {
  analyzing = false;
}

async function startWebcam() {
  if (mediaStream) return; // already running
  setStatus('Requesting camera…');
  mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
  els.video.srcObject = mediaStream;
  await new Promise((resolve) => {
    els.video.onloadedmetadata = () => resolve();
  });
  await els.video.play();
  setStatus('Camera started. Beginning analysis…');
  setStatus(`Camera started: ${els.video.videoWidth}x${els.video.videoHeight}`);

  // Start RAF-based continuous analysis
  if (analyzingInterval) { clearInterval(analyzingInterval); analyzingInterval = null; }
  startAnalyzeLoop();

  els.startCamBtn.disabled = true;
  els.stopCamBtn.disabled = false;
}

function stopWebcam() {
  stopAnalyzeLoop();
  if (analyzingInterval) { clearInterval(analyzingInterval); analyzingInterval = null; }
  if (mediaStream) {
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  }
  els.video.srcObject = null;
  els.startCamBtn.disabled = false;
  els.stopCamBtn.disabled = true;
}

function setupImageUpload() {
  els.imageUpload.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const imgURL = URL.createObjectURL(file);
    els.inputImage.src = imgURL;

    // Stop webcam analysis when analyzing a still image
    stopWebcam();

    els.inputImage.onload = async () => {
      await analyzeOnce(els.inputImage);
      URL.revokeObjectURL(imgURL);
    };
  });
}

async function init() {
  els.video = document.getElementById('video');
  els.overlay = document.getElementById('overlay');
  els.startCamBtn = document.getElementById('startCamBtn');
  els.stopCamBtn = document.getElementById('stopCamBtn');
  els.imageUpload = document.getElementById('imageUpload');
  els.inputImage = document.getElementById('inputImage');
  // HUD-only: no results/status elements to bind

  els.startCamBtn.addEventListener('click', startWebcam);
  els.stopCamBtn.addEventListener('click', stopWebcam);

  setupImageUpload();

  // Prefer WebGL backend for speed if available
  try {
    if (typeof tf !== 'undefined' && tf?.setBackend) {
      await tf.setBackend('webgl');
      await tf.ready();
      setStatus('Using TensorFlow.js backend: webgl');
    }
  } catch (e) {
    console.warn('Failed to set WebGL backend, continuing with default.', e);
  }

  // Load models (HUD-only)
  const watchdog = setTimeout(() => {
    setStatus('Model loading is taking longer than expected…');
  }, 7000);
  const load = await loadModels();
  clearTimeout(watchdog);
  if (!load.ok) {
    const msg = (load.error && (load.error.message || String(load.error))) || 'Unknown error';
    setStatus(`Model loading failed: ${msg}`);
    return;
  }
  setStatus(`Models loaded from: ${load.url}`);

  // Preload SSD as optional fallback in background (non-blocking)
  try {
    faceapi.nets.ssdMobilenetv1?.loadFromUri(load.url).then(() => console.log('SSD Mobilenet loaded')); // eslint-disable-line no-console
  } catch (_) {}
}

window.addEventListener('DOMContentLoaded', init);
