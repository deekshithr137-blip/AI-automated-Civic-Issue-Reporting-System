# CivicPulse — AI-Automated Civic Issue Reporting System

> Full-stack civic issue reporting platform powered by **MobileNetV2 deep learning**, **React + Tailwind CSS**, **Flask REST API**, **Leaflet maps**, and **SQLite / MySQL**.

![Python](https://img.shields.io/badge/Python-3.10%2B-blue?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.1-black?logo=flask)
![TensorFlow](https://img.shields.io/badge/TensorFlow-2.18-orange?logo=tensorflow&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Database](https://img.shields.io/badge/Database-SQLite%20%7C%20MySQL%208-003B57?logo=mysql&logoColor=white)

---

## Project Introduction

**CivicPulse** is an AI-assisted web application that enables citizens to report everyday municipal problems—such as potholes, overflowing garbage, water leakage, drainage issues, broken streetlights, illegal dumping, and public property damage—using photos and precise location data.

When a citizen uploads an issue photo, a trained **MobileNetV2 transfer-learning image classifier** automatically suggests the issue category and routes the complaint to the appropriate municipal department. Administrators can review reports, update statuses with resolution remarks, view city-wide analytics, inspect issues on an interactive map, and archive/restore reports, while citizens receive notifications and track every update in real time.

---

## Project Objectives

- **Automate issue categorization:** Reduce manual sorting and misrouted complaints by predicting issue categories directly from uploaded photos using deep learning.
- **Simplify citizen reporting:** Provide a fast, mobile-friendly workflow with photo preview, GPS auto-detection, and an interactive map pin picker.
- **Improve transparency:** Give citizens live status tracking, a full status-change timeline, and notifications from submission through resolution.
- **Support data-driven operations:** Equip administrators with an interactive map of geocoded issues, category/monthly analytics charts, and CSV export.
- **Ensure secure session handling:** Generate unique per-login JWT tokens and destroy them server-side on logout via a database-backed revocation blocklist.

---

## Features

### Citizen Features
- **Account & Auth:** Registration, login, profile dialog, and secure **per-session JWT generation with server-side logout revocation**.
- **AI Photo Classification:** Upload PNG/JPG/JPEG/WEBP images (up to 8 MB) and run 7-class **MobileNetV2** prediction with confidence score and automatic department mapping.
- **GPS & Interactive Map Pin Picker:**
  - **Use my GPS location** works on phones and LAN devices over HTTPS (`@vitejs/plugin-basic-ssl` + Vite API proxy).
  - **Pick location on map** lets users click/tap anywhere on a Leaflet map to auto-fill latitude and longitude.
- **Report Tracking & Timeline:** Browse submitted reports, search/filter by status, view full photo evidence, and track every status update.
- **Issue Map & Analytics:** Explore geocoded complaints on an OpenStreetMap-powered Leaflet map and view live category distribution and 12-month reporting trends.
- **In-App Notifications & Quick-Help Assistant:** View status update notifications and use the built-in **Civic AI** helper for quick navigation and complaint summaries.

### Admin Features
- **Status Management:** Transition reports across `Submitted → Verified → Assigned → In Progress → Resolved / Rejected` with optional resolution notes (preserving prior notes when omitted).
- **Archive & Restore:** Soft-delete (archive) reports and restore them anytime.
- **CSV Export:** Download filtered complaints as a CSV file.
- **Full Evidence Inspection:** View full-size uploaded photos, reporter details, coordinates, and complete status history.

### Supported AI Categories & Department Routing
| Issue Category | Assigned Department |
| --- | --- |
| Pothole | Roads & Infrastructure |
| Garbage | Sanitation |
| Illegal Dumping | Sanitation |
| Water Leakage | Water Supply |
| Drainage Problem | Drainage |
| Streetlight Problem | Electrical |
| Public Property Damage | General Maintenance |

---

## Deep Learning Model Summary

- **Architecture:** `MobileNetV2` (ImageNet pretrained backbone, frozen) + data augmentation (`RandomFlip`, `RandomRotation`, `RandomZoom`) + `GlobalAveragePooling2D` + `Dropout` + `Dense(128, relu)` + `Dense(7, softmax)`.
- **Preprocessing:** Input resizing to `224 × 224` RGB. Pixel scaling (`Rescaling(1/127.5, offset=-1)`) is built directly into the saved `.keras` model.
- **Training Strategy:** Deterministic stratified **70% / 20% / 10%** train/validation/test split (`seed=42`), inverse-frequency **class weights**, and **EarlyStopping** (`val_loss`, patience 5, best weights restored).
- **Dataset (317 valid RGB images):** 50 Pothole, 50 Garbage, 50 Drainage Problem, 50 Streetlight Problem, 49 Public Property Damage, 48 Illegal Dumping, 20 Water Leakage.
- **Held-out Test Accuracy:** **`81.25%`** (`loss: 0.5606`, 32 held-out test images)

| Category | Test Correct / Total | Precision | Recall |
| --- | --- | --- | --- |
| Pothole | 5 / 5 | 100.0% | 100.0% |
| Garbage | 5 / 5 | 100.0% | 100.0% |
| Illegal Dumping | 5 / 5 | 100.0% | 100.0% |
| Drainage Problem | 4 / 5 | 100.0% | 80.0% |
| Water Leakage | 1 / 2 | 100.0% | 50.0% |
| Public Property Damage | 3 / 5 | 60.0% | 60.0% |
| Streetlight Problem | 3 / 5 | 42.9% | 60.0% |

> Detailed metrics, class weights, and the confusion matrix are stored in [`automated-civic-issue-reporting/deep_learning/saved_model/evaluation.json`](automated-civic-issue-reporting/deep_learning/saved_model/evaluation.json).

---

## Technology Used

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 3.4, React Router 7, Axios, Lucide React |
| **Maps & Charts** | Leaflet, React-Leaflet (OpenStreetMap tiles), Chart.js, React-Chartjs-2 |
| **HTTPS Dev Proxy** | `@vitejs/plugin-basic-ssl` (enables browser GPS on LAN/mobile devices) |
| **Backend API** | Python 3.10+, Flask 3.1, Flask-CORS, Flask-JWT-Extended 4.7, Werkzeug, python-dotenv |
| **Image & AI / ML** | TensorFlow 2.18, Keras (MobileNetV2), NumPy 2.0.2, Pillow 11 |
| **Database** | SQLite (default local setup) & MySQL 8 (`mysql-connector-python`) |
| **Version Control** | Git & GitHub |

---

## Project Structure

```text
AI-automated-Civic-Issue-Reporting-System/
├── .gitignore
├── README.md
└── automated-civic-issue-reporting/
    ├── README.md
    ├── backend/
    │   ├── app.py              # Flask REST API, auth & JWT revocation, uploads
    │   ├── ai_service.py       # MobileNetV2 model loader & prediction service
    │   ├── db.py               # SQLite/MySQL connection, schema init & migrations
    │   ├── seed.py             # Creates demo citizen account
    │   ├── create_admin.py     # Creates/updates admin account from .env
    │   ├── requirements.txt
    │   ├── .env.example
    │   └── saved_model/        # Deployed civic_cnn.keras & class_names.json
    ├── database/
    │   └── schema.sql          # MySQL 8 database schema
    ├── deep_learning/
    │   ├── train.py            # MobileNetV2 / custom CNN training & evaluation
    │   ├── predict.py          # CLI single-image prediction tool
    │   ├── requirements.txt
    │   ├── dataset/            # Labelled images across 7 civic categories
    │   └── saved_model/        # civic_cnn.keras, class_names.json, evaluation.json
    └── frontend/
        ├── index.html
        ├── package.json
        ├── vite.config.js      # HTTPS + proxy (/api, /uploads -> :5000)
        └── src/
            ├── App.jsx         # Routing, auth context, sidebar, notifications
            ├── WorkflowPages.jsx # Landing, Login, Report (+ map picker/GPS), Reports, Detail
            ├── Pages.jsx       # Register, Dashboard, Admin, Analytics, IssueMap, Civic AI
            ├── api.js          # Axios client & auth/401 interceptors
            ├── index.css       # Consolidated dark theme stylesheet
            └── main.jsx
```

---

## Installation Steps

### Prerequisites
- **Python 3.10 or 3.11**
- **Node.js 18+** (with `npm`)
- **Git**
- *(Optional)* **MySQL 8** — SQLite works out of the box with zero database setup.

### 1. Clone the repository
```bash
git clone https://github.com/deekshithr137-blip/AI-automated-Civic-Issue-Reporting-System.git
cd AI-automated-Civic-Issue-Reporting-System
```

### 2. Backend setup (Flask API — port `5000`)
```bash
cd automated-civic-issue-reporting/backend

# Create & activate virtual environment
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
```

Edit `backend/.env` and set:
- `SECRET_KEY` — a long random string
- `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (replacing the placeholder)
- Leave `DB_BACKEND=sqlite` for instant local setup (or switch to `DB_BACKEND=mysql` and fill in `MYSQL_*` credentials after running `mysql -u root -p < ../database/schema.sql`)

Seed the demo citizen account, create the admin account, and start the server:
```bash
python seed.py
python create_admin.py
python app.py
```
Backend runs at **`http://localhost:5000`** (check **`http://localhost:5000/api/health`** and **`http://localhost:5000/api/ai/status`**).

### 3. Frontend setup (React + Vite HTTPS — port `8080`)
Open a second terminal:
```bash
cd automated-civic-issue-reporting/frontend
npm install
cp .env.example .env
npm run dev
```
Open **`https://localhost:8080/`** in your browser.
> Because local HTTPS uses a self-signed dev certificate (`@vitejs/plugin-basic-ssl`), click **Advanced → Proceed to localhost (unsafe)** once. This enables real GPS on phones and other devices on the same Wi-Fi via `https://<YOUR-PC-IP>:8080/`.

### 4. Demo accounts
- **Citizen:** `citizen@example.com` / `Citizen123!` *(created by `seed.py`)*
- **Admin:** values configured in `backend/.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`)

### 5. Retrain the AI model *(optional)*
```bash
cd automated-civic-issue-reporting/deep_learning
pip install -r requirements.txt
python train.py --data_dir dataset --epochs 20 --arch mobilenetv2
```
Copy `deep_learning/saved_model/civic_cnn.keras` and `class_names.json` into `backend/saved_model/`, then restart `python app.py`.

---

## Screenshots

> Add your captured screenshots inside a `docs/screenshots/` folder using the filenames below, and they will render automatically on GitHub.

| Screen | Preview |
| --- | --- |
| **Landing Page** | ![Landing Page](docs/screenshots/landing.png) |
| **Citizen Dashboard** | ![Citizen Dashboard](docs/screenshots/dashboard.png) |
| **Report Issue & AI Classification** | ![Report Issue](docs/screenshots/report-issue.png) |
| **Interactive Map Pin Picker & Issue Map** | ![Issue Map](docs/screenshots/issue-map.png) |
| **Admin Dashboard** | ![Admin Dashboard](docs/screenshots/admin-dashboard.png) |
| **Analytics Dashboard** | ![Analytics Dashboard](docs/screenshots/analytics.png) |

---

## Security & Academic Disclaimer

This project is built as an **academic / college demonstration**, not production government software. Before any public deployment, add a valid CA-signed TLS certificate, CSRF protection, rate limiting, authenticated/signed media URLs, audit logging, backups, file malware scanning, and security testing. Never commit `.env` files, secrets, or personal database dumps.

---

## Developer Information

- **Developer:** `deekshithr137-blip` *(replace with your full name)*
- **Email:** deekshithr137@gmail.com
- **GitHub:** [github.com/deekshithr137-blip](https://github.com/deekshithr137-blip)
- **Repository:** [AI-automated-Civic-Issue-Reporting-System](https://github.com/deekshithr137-blip/AI-automated-Civic-Issue-Reporting-System)
- **College / Department:** `[SEA COLLAGE OF ENIGINERRING AND TECHNOLOGY]`
- **Academic Year:** `[2026–2027]`
