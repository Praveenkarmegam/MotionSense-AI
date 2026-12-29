# MotionSense AI

**Understanding human movement through deep learning.**

Analyze 2.56 seconds of smartphone motion without a camera. This local application uses a trained PyTorch 1D CNN to classify walking, walking upstairs, walking downstairs, sitting, standing and lying down. It compares predictions with held-out labels and shows the exact signals the model received.

## Quick start on Windows

**New here?** Start with the [one-time setup](#windows-powershell-setup). The trained model is included. Setup downloads the UCI dataset locally to prepare 18 examples; the raw data and sample files are not part of this repository.

1. In Windows File Explorer, open the project folder and double-click **[Start MotionSense.cmd](Start%20MotionSense.cmd)**. Keep the window open. It builds the dashboard and starts the API together.
2. Your browser opens [MotionSense AI](http://127.0.0.1:8000/). If it does not open automatically, use that link. Do not start another API or Vite server for this mode.
3. The first recording is already analyzed. It is **recorded smartphone motion**, not live data from you. No phone, camera, Gemini key or upload is needed.
4. Choose **Sitting** under **Dataset sample**, leave recording **#32** selected, and click **Analyze activity**. The CNN predicts **Standing**. The dataset says **Sitting**, so the **Incorrect** badge is expected. Now choose **Walking** and analyze again.
5. Compare the predicted activity with **Actual**. **Confidence** is the model's score for this recording; **test accuracy** describes performance across all 2,947 test recordings. The solid, dashed and dotted lines show the phone's motion on three axes.
6. To test a file, choose **Upload CSV → Download CSV template**. If the examples are installed, the template contains a real recording you can upload unchanged. Otherwise, fill it using the [CSV contract](#csv-contract). Click **Analyze activity**.

Use the sidebar (menu button on smaller screens) to switch pages and check the model status. For a walkthrough, select **How to use** at the top of **Activity analysis**. To stop the app, press **Ctrl+C** in the launcher window.

**Can I use my own data?** Yes. The trained model needs only the checkpoint and one compatible recording for prediction, not the training dataset. The CSV upload works even if the sample library is empty. The file must contain the same preprocessed sensor channels described below; uploading it does not train the model or add new activity classes.

## Where is everything?

| If you want to… | Open |
| --- | --- |
| Run the finished app | [Start MotionSense.cmd](Start%20MotionSense.cmd) |
| Change a screen | [frontend/src/pages](frontend/src/pages/) |
| Change the sidebar or colors | [Sidebar.jsx](frontend/src/components/Sidebar.jsx) · [styles](frontend/src/styles/) · [index.css](frontend/src/index.css) |
| Understand API requests | [backend/app/main.py](backend/app/main.py) |
| Find the CNN or prediction code | [ml/src](ml/src/) |
| Find the saved weights, notebook or evaluation | [ml/models](ml/models/) · [ml/notebooks](ml/notebooks/) · [ml/results](ml/results/) |
| Find local examples or screenshots | [ml/data](ml/data/) · [docs](docs/) |

The launcher runs both the dashboard and API. Use two terminals only if you want live updates while editing the interface.

## Screenshots

![Activity analysis with a real walking window](docs/analysis-1366.png)

[Activity analysis](docs/analysis-1366.png) · [Model performance](docs/performance-1366.png) · [About](docs/about-1366.png)

## Windows PowerShell setup

Tested with the existing Python 3.13.17 virtual environment, CPU PyTorch 2.16.0, Node 26.15.0, npm 11.21.3 and desktop Chrome. Use Python 3.11+ for the API's request timeout and a Node version supported by the locked Vite release. No CUDA, cloud services, database or Gemini credentials required.

**One-time setup** from the project root. The first command creates an environment only if there isn't one. Activating PowerShell scripts is not required.

```powershell
if (-not (Test-Path .\.venv\Scripts\python.exe)) { py -m venv .venv }
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m backend.prepare --verify
npm.cmd --prefix frontend ci
```

After setup, you can use the launcher above. **Alternatively**, for live UI editing, stop the launcher and use these two terminals.

**Terminal 1 — API** (project root):

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — UI** (project root):

```powershell
npm.cmd --prefix frontend run dev
```

Open [MotionSense AI](http://127.0.0.1:5173/), [Swagger](http://127.0.0.1:8000/docs) or [health](http://127.0.0.1:8000/api/health). Stop a server with Ctrl+C in its terminal. Keep Uvicorn on one worker to avoid multiple model copies.

1. The first available UCI test window is analyzed automatically. Select another activity and test window, then **Analyze activity**. Compare all six scores, the predicted label, ground truth and measured inference time. Try sitting #32 to see a real mistake.
2. Switch between body acceleration, gyroscope and total acceleration. Hover over a reading to inspect X/Y/Z. Choose **Upload CSV** to download and try the template. An uploaded file has no ground truth, even if it came from the template.
3. **Model performance** displays the held-out class distribution, confusion matrix, precision/recall/F1 table, training curves and limitations.
4. **About** shows how a waist-worn phone supplies the model's input. Select an activity under **What does movement look like?** to see a real X-axis body acceleration trace. Switch between Walking and Sitting to compare their recordings. This preview uses local samples, not live sensors. Select **Analyze a recording** to open the analysis workspace.

## Architecture and project layout

React Router → Axios → FastAPI / Pydantic → input validation → float32 channel-first tensor → PyTorch 1D CNN → softmax → Recharts and local summary. An optional, explicit request can send scores to Gemini.

- [frontend](frontend/): Vite, React (JS/JSX), Tailwind, Lucide, Inter, Axios and Recharts. Three [pages](frontend/src/pages), shared [components](frontend/src/components), [API client](frontend/src/services/api.js) and [Playwright tests](frontend/tests). Chart code and performance page are loaded separately.
- [backend/app](backend/app/): API routes and startup, configuration, schemas, sample/CSV readers, evaluation data, inference service and optional explanations. [Preparation utility](backend/prepare.py) and [pytest suite](backend/tests).
- [src](ml/src/): shared model, inference functions, Gemini client and the original standalone Gradio app. The legacy demo uses **synthetic** signals, not the new sample loader. For legacy/notebook dependencies use the [ML requirements](ml/requirements.txt), then run `python -m ml.src.app` in the activated environment.
- [models](ml/models/): original [checkpoint](ml/models/har_cnn.pth). [Notebook](ml/notebooks/Human_Activity_Recognition.ipynb): original training and evaluation. Neither is regenerated by setup.
- [data](ml/data/): local download and sample cache, excluded from Git. [results](ml/results/): recorded evaluation and [15 epochs](ml/results/history.json) extracted from printed notebook output, rounded to the logged precision. [docs](docs/): actual browser screenshots.

## Dataset and reproducibility

[UCI Human Activity Recognition Using Smartphones](https://archive.ics.uci.edu/dataset/240/human+activity+recognition+using+smartphones) contains waist-mounted smartphone measurements from 30 participants. At 50 Hz, each 128-sample window covers 2.56 s, with 50% overlap. Of 10,299 windows, 7,352 are in the training partition (5,879 fit and 1,473 validation using participant groups, seed 42); 2,947 form the held-out test split.

`python -m backend.prepare` downloads the [official ZIP](https://archive.ics.uci.edu/static/public/240/human+activity+recognition+using+smartphones.zip) if not present in `ml/data/uci.zip`, checks its SHA-256 and label order, then writes 18 CSVs and a manifest to `ml/data/samples/`. To prepare offline, put the same ZIP there first. Selection takes each class's first, middle (zero-based index floor(n/2)) and last occurrence **before** prediction. Window IDs are 1-based test row numbers. Source numeric text is preserved while transposing the nine inertial signal files. No training sensor files are loaded.

Add `--verify` to rerun CPU evaluation over all 2,947 test windows in batches and compare all three saved artifacts. This does not train or change weights. Without local samples, CSV inference and metrics still work and the template has blank rows to fill. There is no synthetic fallback.

## Model and verified evaluation

- Input: `(batch, 9, 128)`. The notebook uses the UCI inertial signals directly, not the engineered 561-feature table. No extra normalization or scaling.
- Conv1d 9→32 (kernel 7, padding 3), ReLU, max pool 2; Conv1d 32→64 (kernel 5, padding 2), ReLU, max pool 2; adaptive average pool to one step, flatten, dropout 0.3 during training and linear 64→6. **12,742 parameters**. Adam, cross-entropy, lowest validation loss at epoch 15.
- Class indices 0–5: `WALKING`, `WALKING_UPSTAIRS`, `WALKING_DOWNSTAIRS`, `SITTING`, `STANDING`, `LAYING`. UCI labels are 1–6. The UI calls LAYING “Lying down”.
- Startup loads the trusted local checkpoint once on CPU using weights-only loading, checks metadata, state dictionary compatibility and finite weights, then enables evaluation mode. Inference uses one PyTorch compute thread and inference mode.
- Checkpoint SHA-256: `6b9dd3f39de0b6c1613f2f500f7fd37c4156f477bb15f307fe833308ec16c757`.

| Metric | Held-out result |
| --- | ---: |
| Accuracy | 90.74% (2,674 / 2,947) |
| Macro precision | 91.22% |
| Macro recall | 90.70% |
| Macro F1 | 90.75% |
| Weighted F1 | 90.66% |

Sources: [metrics](ml/results/metrics.json), [classification report](ml/results/classification_report.csv), [confusion matrix](ml/results/confusion_matrix.csv). The API and original prediction function produced identical class scores for all 18 selected examples. Two mistakes (#32 and #1414) are retained. These examples are for demonstration, not a separate benchmark.

**Limitations:** 137 of 491 sitting windows were predicted as standing; 68 of 532 standing windows were predicted as sitting. Both can involve little movement. The classifier always picks one of six labels, including for unfamiliar movements. Scores are relative softmax outputs, not calibrated correctness probabilities. Device placement, sampling, orientation and signal filtering matter. This is not live recognition or a medical or safety system.

## CSV contract

Upload one UTF-8 `.csv` (optional BOM), at most 64 KiB, with this exact header and **128 data rows**:

```csv
body_acc_x,body_acc_y,body_acc_z,total_acc_x,total_acc_y,total_acc_z,body_gyro_x,body_gyro_y,body_gyro_z
```

Each row is one synchronous 50 Hz reading. Use body acceleration without gravity (g), total acceleration including gravity (g), and body gyroscope angular velocity (rad/s). Match UCI preprocessing and axis orientation. A generic raw phone log is not interchangeable. No timestamp, index or label column. Use finite numeric values representable in float32; decimal or scientific notation is accepted. Missing, duplicate, reordered or extra columns, malformed rows, non-numeric values, NaN and infinity are rejected. No padding, resampling, filtering, interpolation or truncation. The service converts time-major CSV to the model's channel-major layout. Shape validation cannot verify sampling rate, orientation or physical units.

## API and configuration

Defaults work without environment files. Optionally copy [backend/.env.example](backend/.env.example) to `backend/.env` and [frontend/.env.example](frontend/.env.example) to `frontend/.env`. Restart after edits; rebuild for a changed production API URL.

| Variable | Location | Purpose |
| --- | --- | --- |
| CORS_ORIGINS | Backend | Comma-separated exact origins; defaults to localhost and 127.0.0.1 on port 5173. |
| GEMINI_API_KEY | Backend only | Optional. Never put credentials in Vite variables or commit them. |
| GEMINI_MODEL | Backend | Optional model identifier; defaults to gemini-flash-latest. |
| VITE_API_URL | Frontend | API base including /api, default http://127.0.0.1:8000/api. |

When configured, **Ask Gemini** sends only the six labeled scores and a fixed instruction. No raw readings, filenames or subjects. The SDK has a six-second timeout, one attempt and a bounded in-process response cache. Missing credentials, timeout, rate limits or SDK errors leave a local summary available. Explanations summarize outputs; they do not identify internal reasoning. Live Gemini was not exercised without credentials.

| Method | Path | Contract |
| --- | --- | --- |
| GET | /api/health | Model readiness and whether a Gemini key is configured, not a provider connectivity test |
| GET | /api/model/info | Class order, channel order, steps, frequency, parameter count, test accuracy |
| GET | /api/activities | Ordered class names |
| GET | /api/samples | Available test IDs, labels and subjects |
| GET | /api/samples/{sample_id} | Metadata and 9 × 128 window |
| GET | /api/samples/template | Downloadable CSV, populated with the first local sample if present |
| POST | /api/predict | JSON: exactly one of `{"sample_id":80}` or `{"window":[...]}` (nine arrays of 128 numbers) |
| POST | /api/predict/upload | Multipart field `file` containing one CSV |
| GET | /api/metrics | Saved metrics, report, matrix and history |
| POST | /api/explain | JSON `probabilities` mapping all six model labels to scores summing to one |

Predictions include activity, confidence, probabilities, inference_ms, window, optional sample metadata and a deterministic explanation. Uploads are processed in memory, not retained as prediction history. The server limits POST bodies to 72 KiB including multipart overhead and allows 15 s to receive them. Axios times out after 12 s. Errors use `detail`: 404 missing sample, 413 too large, 415 wrong extension, 422 invalid input, 503 unavailable model. The API is intended for local use; CORS is not authentication.

## QA and production build

Run from the project root after sample preparation. The browser tests use the two developer servers above by default (set `$env:APP_URL="http://127.0.0.1:8000"` for the launcher) and installed Chrome. For Edge set `$env:BROWSER_CHANNEL='msedge'`. Set `$env:SCREENSHOTS='1'` to refresh the three desktop screenshots. Tablet and mobile layouts are tested without saving images.

```powershell
.\.venv\Scripts\python.exe -m pytest backend\tests -q -s
.\.venv\Scripts\python.exe -m pip check
npm.cmd --prefix frontend test
npm.cmd --prefix frontend audit
npm.cmd --prefix frontend run build
```

The build goes to `frontend/dist/`. Stop the dev server before previewing on the same port:

```powershell
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5173 --strictPort
```

The browser suite covers the six classes, all chart groups, upload and download, navigation, loading, reset, API recovery and viewport widths from 320 to 1366 px. Inference timing is wall-clock time around the original prediction function, excluding HTTP, CSV parsing and chart rendering. It is machine-dependent. No deployment is performed.

### Troubleshooting

- **API offline:** confirm the API URL and health endpoint, exact browser origin and CORS list. Retry after starting Uvicorn.
- **Not ready:** check the checkpoint hash with `Get-FileHash ml\models\har_cnn.pth`, inspect server logs and restart. Do not load untrusted weights.
- **No samples:** run the preparation command, then Retry. A checksum error means the ZIP differs from the verified archive; inspect the source rather than bypassing verification.
- **CSV rejected:** start from the downloaded template. Check the delimiter, header order, finite values and 128 rows.
- **No Gemini button:** set the backend key and restart. No key is needed for predictions or local explanations.
- **Port in use:** stop the previous preview/dev process, or update ports and both environment files together. Static hosting would also require a history fallback for React Router.

## Credits and redistribution

Reyes-Ortiz, J., Anguita, D., Ghio, A., Oneto, L., & Parra, X. (2013). [Human Activity Recognition Using Smartphones](https://doi.org/10.24432/C54S4K). UCI Machine Learning Repository. See also Anguita et al., *A Public Domain Dataset for Human Activity Recognition Using Smartphones*, ESANN 2013.

The [UCI listing](https://archive.ics.uci.edu/dataset/240/human+activity+recognition+using+smartphones) states [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the archive's older README includes a noncommercial restriction. The raw ZIP and reformatted examples are local-only and Git-ignored. Review the applicable terms before making samples or the template publicly available. Preserve attribution and note the selection and CSV conversion. This repository does not declare a project-wide license. Third-party dependencies retain their own licenses, including [Inter](frontend/public/Inter-LICENSE.txt).

## Portfolio

MotionSense AI turns smartphone motion recordings into six activity predictions. A React dashboard pairs a CPU-based PyTorch classifier with interactive signal charts and a transparent comparison between predictions and real labels.

- Integrated a 12,742-parameter 1D CNN into FastAPI and reproduced 90.74% accuracy on 2,947 held-out windows.
- Built a responsive React dashboard for nine-channel sensor inspection, class scores, confusion analysis and training curves.
- Implemented validated CSV inference and checked exact probability parity against the original pipeline on 18 real examples.
- Automated backend and browser tests covering input errors, checkpoint failures, model output and mobile layouts.
