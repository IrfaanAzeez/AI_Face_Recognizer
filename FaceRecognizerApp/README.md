# AI Face Recognizer (Client-Side)

A lightweight, privacy-friendly face analysis web app that runs entirely in your browser using `face-api.js`. It detects faces, estimates age (as a range), recognizes expressions (Ekman’s emotions), and summarizes mood with helpful suggestions.

## Features
- Real-time webcam analysis or static image upload
- Age range estimation (never an exact age)
- Expression recognition (Happy, Sad, Angry, Surprised, Fearful, Disgusted, Neutral)
- Human-friendly, structured results that follow your `Problem.txt` specification
- No backend required; models are loaded from a public CDN

## Project Structure
- `index.html` — App markup and layout
- `css/styles.css` — Modern, responsive UI styling
- `js/app.js` — Main logic using face-api.js

## How to Run Locally
Because the browser needs to fetch model files and request webcam permissions, you must serve the files over `http://` (not `file://`). Use one of the options below.

### Option A: Python (recommended, simple)
1. Ensure Python 3 is installed (`python --version`).
2. Start a local server from the project directory:
   ```bash
   python -m http.server 5500
   ```
3. Open your browser to: http://localhost:5500
4. Navigate to `FaceRecognizerApp/index.html` if the server was started from the parent folder, or directly visit http://localhost:5500 if you started the server inside `FaceRecognizerApp/`.

### Option B: Node.js `serve`
1. Ensure Node.js is installed (`node -v`).
2. Install serve once (or use npx):
   ```bash
   npx serve -l 5500
   ```
3. Open http://localhost:5500

### Webcam Permissions and HTTPS
- Browsers allow webcam access on `https://` origins or on `http://localhost`. Using the local server above is sufficient.
- When prompted, allow the browser to use the camera.

## Usage
- Click "Start Webcam" to begin real-time analysis. Good lighting and a frontal face improve accuracy.
- Or upload a photo using the file input.
- Results are displayed with:
  1. Solution Summary
  2. Problem Statement
  3. Techniques
  4. Using Frameworks
  5. Steps
  6. Suggested Data Requirements
  7. Themes
  - Important Rules

## Notes on Accuracy
- Age is estimated and presented as a range (rule-compliant).
- Expressions are mapped to a broader mood with simple, respectful language.
- Multiple frames (or multiple samples) generally improve stability of results.

## Attributions
- [face-api.js by justadudewhohacks](https://github.com/justadudewhohacks/face-api.js)
- CDN models: `https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js/models`
- Ekman’s Emotional Framework

## Offline/Corporate Network: Local Models Fallback
If your network blocks CDNs, you can load models locally.

1. Create a folder `FaceRecognizerApp/models/`.
2. Download the following files into that folder (from the official repo):
   - https://github.com/justadudewhohacks/face-api.js/tree/master/weights
   - Files needed:
     - `tiny_face_detector_model-weights_manifest.json` and associated `*.bin`
     - `face_landmark_68_model-weights_manifest.json` and `*.bin`
     - `age_gender_model-weights_manifest.json` and `*.bin`
     - `face_expression_model-weights_manifest.json` and `*.bin`
3. Ensure the final structure looks like:
```
FaceRecognizerApp/
  index.html
  css/
  js/
  models/
    age_gender_model-weights_manifest.json
    age_gender_model-shard1.bin
    face_expression_model-weights_manifest.json
    face_expression_model-shard1.bin
    face_landmark_68_model-weights_manifest.json
    face_landmark_68_model-shard1.bin
    tiny_face_detector_model-weights_manifest.json
    tiny_face_detector_model-shard1.bin
    ... (additional shards if present)
```

The app will automatically try local `./models` after attempting CDNs.
