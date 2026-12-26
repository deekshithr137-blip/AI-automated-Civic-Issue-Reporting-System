# Automated Civic Issue Reporting System Using Deep Learning

Educational full-stack starter: React + Tailwind + Flask REST API + SQLite/MySQL + TensorFlow CNN + Leaflet + Chart.js.

## Setup
1. Install Python 3.10/3.11, Node.js 18+, and optionally MySQL 8.
2. The default local backend uses SQLite and creates `backend/civic_reporting.sqlite3` automatically. To use MySQL instead, set `DB_BACKEND=mysql` and configure the MySQL credentials in `backend/.env`, then create the database with `mysql -u root -p < database/schema.sql`.
3. Backend:
   - `cd automated-civic-issue-reporting/backend`
   - `python -m venv .venv`
   - Windows: `.venv\Scripts\activate` | macOS/Linux: `source .venv/bin/activate`
   - `pip install -r requirements.txt`
   - Copy `.env.example` to `.env`, then set a strong `SECRET_KEY` (and MySQL credentials if using MySQL).
   - `python seed.py`
   - Set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` in `.env`, then `python create_admin.py`
   - `python app.py` (API listens on port 5000; local address: http://localhost:5000)
4. Frontend:
   - `cd automated-civic-issue-reporting/frontend`
   - `npm install`
   - Copy `.env.example` to `.env`
   - `npm run dev` (http://localhost:8080)

## Use from another computer on the same network
1. Keep the backend and frontend running on the host computer.
2. Connect both computers to the same trusted Wi-Fi/LAN. Open the Vite `Network` URL printed in the frontend terminal (for example, `http://192.168.1.47:8080`) on the other computer; do not use `localhost` there.
3. If Windows Firewall prompts, allow Python and Node/Vite on the **Private** network, or allow inbound TCP ports 5000 and 8080 on that trusted network.
4. The frontend uses the host name/IP from the page URL to reach the backend, so both computers use the same backend and database.
5. Browser GPS requires HTTPS on devices other than the host computer. On this local HTTP setup, users can enter an address and leave the optional latitude/longitude fields blank; enter both coordinates if map placement is needed.

Demo citizen: `citizen@example.com` / `Citizen123!`
Admin credentials are the values you configure in `backend/.env`.

## Train the CNN
Labelled images are organized in `deep_learning/dataset/` across five active classes: `Pothole`, `Garbage`, `Water Leakage`, `Drainage Problem`, and `Streetlight Problem` (case-insensitive folder matching is supported by `train.py`). Two additional folders (`illegal_dumping/` and `public_property_damage/`) exist in the dataset directory but are not currently enabled in `train.py` or the web app.

The current saved model (`civic_cnn.keras`) was trained with an imbalanced dataset (50 images per class except `Water leakage`, which has only 10 images), achieving **52.4% accuracy** on 21 held-out test images (see `deep_learning/saved_model/evaluation.json`). Gather more balanced, properly licensed images (especially for `Water Leakage`) and retrain before relying on automated predictions.

To retrain:
- `cd automated-civic-issue-reporting/deep_learning`
- `pip install -r requirements.txt`
- `python train.py --data_dir dataset --epochs 15`
  - Uses a deterministic 70/20/10 train/validation/test split, class weighting for imbalance, and early stopping.
  - Saves `civic_cnn.keras`, `class_names.json`, and `evaluation.json` (including per-class precision/recall and a confusion matrix) in `deep_learning/saved_model/`.
- Copy `deep_learning/saved_model/civic_cnn.keras` and `deep_learning/saved_model/class_names.json` into `backend/saved_model/`, then restart Flask.
- Note: The saved Keras model includes a `Rescaling(1.0 / 255)` layer internally; inference code passes raw `[0, 255]` float32 pixels without dividing by 255 again.

This is a college demonstration project, not production government software. Add HTTPS, CSRF protection, rate limiting, authenticated/signed media access, stronger admin provisioning, audit logging, backups, file scanning, privacy notices, and security testing before deployment.
