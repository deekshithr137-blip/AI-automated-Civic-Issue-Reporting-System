# Automated Civic Issue Reporting System Using Deep Learning

Educational full-stack starter: React + Tailwind + Flask REST API + MySQL + TensorFlow CNN + Leaflet + Chart.js.

## Setup
1. Install Python 3.10/3.11, Node.js 18+, and MySQL 8.
2. The default local backend uses SQLite and creates `backend/civic_reporting.sqlite3` automatically. To use MySQL instead, set `DB_BACKEND=mysql` and configure the MySQL credentials in `backend/.env`, then create the database with `mysql -u root -p < database/schema.sql`.
3. Backend:
   - `cd backend`
   - `python -m venv .venv`
   - Windows: `.venv\\Scripts\\activate` | macOS/Linux: `source .venv/bin/activate`
   - `pip install -r requirements.txt`
   - Copy `.env.example` to `.env`, then set MySQL password and a strong SECRET_KEY.
   - `python seed.py`
   - Set ADMIN_EMAIL and ADMIN_PASSWORD in `.env`, then `python create_admin.py`
   - `python app.py` (API listens on port 5000; local address: http://localhost:5000)
4. Frontend:
   - `cd frontend`
   - `npm install`
   - Copy `.env.example` to `.env`
   - `npm run dev` (http://localhost:5173)

## Use from another computer on the same network
1. Keep the backend and frontend running on the host computer.
2. Connect both computers to the same trusted Wi-Fi/LAN. Open the Vite `Network` URL printed in the frontend terminal (for example, `http://192.168.1.47:5173`) on the other computer; do not use `localhost` there.
3. If Windows Firewall prompts, allow Python and Node/Vite on the **Private** network, or allow inbound TCP ports 5000 and 5173 on that trusted network.
4. The frontend uses the host name/IP from the page URL to reach the backend, so both computers use the same backend and database.
5. Browser GPS requires HTTPS on devices other than the host computer. On this local HTTP setup, users can enter an address and leave the optional latitude/longitude fields blank; enter both coordinates if map placement is needed.

Demo citizen: citizen@example.com / Citizen123!
Admin credentials are the values you configure in backend/.env.

## Train the actual CNN
Add correctly labelled, varied images to one folder per class in `deep_learning/dataset/`: `Pothole`, `Garbage`, `Water Leakage`, `Drainage Problem`, and `Streetlight Problem`. The training script requires at least 10 images in each folder and creates a deterministic, approximately stratified 70/20/10 train/validation/test split. Images are converted to RGB and resized to 224x224 during loading. The held-out test set is evaluated only after training; split counts and test metrics are written to `deep_learning/saved_model/evaluation.json`. Ten images per category only satisfies the script's minimum and is not enough to establish reliable real-world performance.

Dataset source findings, license cautions, and category gaps are documented in `deep_learning/dataset/README.txt`. No training images are included in this project, no datasets have been downloaded, and no model has been trained.
- From the project root, run `cd deep_learning`.
- Install the training dependencies with `pip install -r requirements.txt`.
- Train with `python train.py --data_dir dataset --epochs 15`.
Copy `deep_learning/saved_model/civic_cnn.keras` and `deep_learning/saved_model/class_names.json` into `backend/saved_model/`, then restart Flask. Keep `evaluation.json` with the experiment records; review the held-out results before using the model. The label file keeps predictions matched to their trained categories.
Image classification requires these trained files. Without them, the API reports that classification is unavailable; citizens can still submit a report using a manually selected category.

This is a college demonstration starter, not production government software. Add HTTPS, CSRF protection, rate limiting, stronger admin provisioning, audit logging, backups, file scanning, privacy notices and security testing before deployment.
