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

Instructions for starting the application will be added once the development stack is finalized.

## Team

This project is being completed as a group capstone project.

- **Project Manager / Scrum Master:** Krithika Krishnan
- **Developers:** Project Team Members
- **Testing:** Project Team Members
- **Documentation:** Project Team Members

All team members may contribute to development, testing, documentation, and project activities.

## Project Status
 **In Development**

SliceSync is currently being developed as part of the final capstone project. Features, documentation, and implementation details will continue to change throughout the project.
