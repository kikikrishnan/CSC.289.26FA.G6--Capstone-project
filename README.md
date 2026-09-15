# SliceSync

Single-repo web app with React frontend and Flask backend.

## Project structure

- `frontend/` - React app (Vite)
- `backend/` - Flask API

## Frontend setup

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

## Backend setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Backend runs at `http://localhost:5000`.

## API endpoint

- `GET /api/health` returns backend health status.
