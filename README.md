# Stride Marathon Event Portal

A FARM stack (FastAPI, React, MongoDB) portal for event-day registration lookup, volunteer check-in and finish-line scans, live attendance reporting, and finisher certificates.

## What it includes

- Separate administrator and volunteer sign-in experiences. Configure credentials using backend environment variables; accounts are not hard-coded into the UI.
- Admin overview with total registrations, check-ins, finish-line scans, arrivals still expected, and gender counts by 3M, 5KM, and 10KM. Attendance refreshes every 15 seconds.
- Paginated, searchable participant roster and CSV import.
- Volunteer scanner supports a camera on browsers with `BarcodeDetector`, or a USB/keyboard-wedge scanner. A barcode payload can be `UID,email`, `UID|email`, `UID;email`, `UID<TAB>email`, whitespace-separated `UID email`, or JSON such as `{"uid":"STR-20481","email":"runner@example.com"}`.
- Atomic MongoDB status updates prevent two stations from checking in the same runner or recording the same finish twice. A finish scan is only accepted after check-in.
- Admin certificate lookup, printable certificate template, and browser “Print / Save PDF”.

## Requirements

- Python 3.9+
- Node.js 20+
- MongoDB 6+ (local or hosted)

## Run locally

1. Start MongoDB, then open a terminal in `backend`.
2. Create `backend/.env` from `.env.example`. Set unique credentials and a long random `JWT_SECRET` before using this for an event. The example values are for local setup only.
3. Install and start the API:

   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```

4. In another terminal, install and start the web app:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

5. Open `http://localhost:5173`. API documentation is available at `http://localhost:8000/docs`.

If the API is hosted at a different address, set `VITE_API_URL` in the frontend environment before building/running Vite. Set `FRONTEND_ORIGIN` in the backend environment to the exact frontend origin.

## Import participant registrations

From the admin **Participants** view, import a UTF-8 CSV with these required headers:

```csv
uid,email,name,category,gender
STR-20481,runner@example.com,Jordan Lee,10KM,Female
```

Allowed categories: `3M`, `5KM`, `10KM`. Allowed gender values: `Male`, `Female`, `Other`. Import uses UID as the unique key; re-importing a UID updates its registration details and preserves its recorded check-in/finish timestamps. Imports are processed in MongoDB bulk batches. The upload limit is 10 MB.

## Operational and scale notes

- MongoDB creates unique UID and supporting email/category-gender indexes at API startup. Check-in writes are conditional atomic updates, so duplicate scans return HTTP 409 instead of incrementing attendance twice.
- The dashboard aggregates scans in MongoDB; it does not fetch the complete roster to calculate counts. Participant listing is paginated (50 per page, max 200).
- A 15,000-person event fits the indexed document model, but capacity also depends on the MongoDB host, volunteer device/network connectivity, and number of scan stations. Load-test with the actual expected station count and provision MongoDB appropriately before race day.
- The included role login uses one configured admin and one configured volunteer account. For multiple named volunteers, account lifecycle, password reset, audit trail, or participant email notifications, integrate an identity provider and notification service before production.
- The “date” and event name in the certificate preview are starter template text; customize `frontend/src/App.tsx` for the event branding/date.
