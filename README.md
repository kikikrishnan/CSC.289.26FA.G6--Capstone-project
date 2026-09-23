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
- `POST /api/register` creates an account.
- `POST /api/login` validates credentials and returns a session token.
- `GET /api/me` validates the current session.
- `POST /api/logout` ends the current session.

## Pizza menu

The customer menu is displayed after a successful login. Pizza data is kept in
`frontend/src/pizzaMenu.js`, so adding another pizza only requires adding
another object to the `pizzas` array:

```js
{
  name: "Hawaiian Pizza",
  description: "Pizza Hawaiian pizza",
  price: "$13.99",
}
```

Change `name` to change the displayed pizza name, `description` to change its
description, and `price` to change its price. The temporary black image box is
rendered automatically for every pizza. Replace the `pizza-image` element in
`frontend/src/App.jsx` and its `.pizza-image` styles in `frontend/src/App.css`
when real pizza images are ready.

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
