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

The backend uses MySQL. Copy `backend/.env.example` to `backend/.env`, fill in
the MySQL credentials, and run `database/schema.sql` in MySQL before starting
the backend. Run `database/sample_data.sql` to add the initial pizza records.

## API endpoint

- `GET /api/health` returns backend health status.
- `POST /api/register` creates an account.
- `POST /api/login` validates credentials and returns a session token.
- `GET /api/me` validates the current session.
- `POST /api/logout` ends the current session.
- `GET /api/pizzas` returns the pizzas stored in MySQL.

## Pizza menu

The customer menu is displayed after a successful login. Pizza names,
descriptions, sizes, and prices are stored in the MySQL `pizzas` table and
loaded through `GET /api/pizzas`. Add or edit database records to change the
menu. Image paths are kept in `frontend/src/pizzaMenu.js`:

```js
export const pizzaImages = {
  "Cheese Pizza": "/images/Pizza_ProductTile_CHEESE.jpg",
  "Pepperoni Pizza": "",
};
```

The object key must exactly match the pizza's MySQL `name`.

To change a pizza image:

1. Put the image file in `frontend/public/images/`, such as
   `frontend/public/images/cheese-pizza.jpg`.
2. Set that pizza's `image` value to `/images/cheese-pizza.jpg`.
3. Save the file and refresh the browser.

You can use `.jpg`, `.png`, `.webp`, or an image URL. Set `image` to `""` to
show the black placeholder instead. If an image cannot load, the black
placeholder remains visible.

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
