# CSC.289.26FA.G6--Capstone-project
Capstone project - Slicesync
# SliceSync

SliceSync is a pizza ordering application developed as a final capstone project for the **Associate in Applied Science (AAS) – Computer Programming and Development** program.

The goal of the project is to design and build a working software application that allows customers to browse a pizza menu, customize orders, place orders, and interact with the system through a simple and user-friendly interface.

## Project Overview

SliceSync is designed to simulate the ordering process for a pizza restaurant. The project gives our team practical experience with the full Software Development Life Cycle (SDLC), including planning, requirements analysis, design, development, testing, deployment, and documentation.

The team is using an Agile/Scrum workflow to organize and track project work.

## Main Features

Planned features for SliceSync include:

- User registration and login
- Pizza menu browsing
- Pizza size and topping customization
- Shopping cart
- Order checkout
- Order confirmation
- Order history
- Admin login
- Menu management
- Order management

> Features may be updated as the project requirements are refined during development.

## Project Management

The project is managed using **Agile Scrum**.

We use **Trello** to organize work into the following workflow:

`Product Backlog → Sprint Backlog → In Progress → Code Review → Testing → Done`

Each Trello card represents a feature, user story, development task, testing task, bug, or documentation task.

Sprint planning, regular Scrum meetings, testing, sprint reviews, and retrospectives are used throughout the project.

## Development Process

Our project follows the Software Development Life Cycle:

1. Planning
2. Requirements Analysis
3. Design
4. Implementation and Coding
5. Testing
6. Deployment
7. Maintenance / Improvement

GitHub is used for source control and team collaboration.

## Testing

Testing is performed throughout development rather than only at the end of the project.

Testing activities include:

- Functional testing
- User interface testing
- Input validation testing
- Integration testing
- Regression testing
- Bug reporting and retesting

Features are moved to the **Done** stage only after development, review, and testing are completed.

## Documentation

Project documentation may include:

- Project Development Plan
- Software Requirements Specification (SRS)
- User stories
- Use cases
- Wireframes
- Database / ER diagrams
- System design documentation
- Test plan
- Test cases and results
- Sprint documentation
- User documentation
- Final presentation

## Technology Stack

The final technology stack will be added as development progresses.

## Project Structure

*`frontend/` – HTML, CSS, and JavaScript frontend
* `backend/` – Flask API and backend logic
* **Database:** MySQL
* **Programming Language(s):** Python, JavaScript, HTML, CSS
* **Framework(s):** Flask
* **Frontend:** HTML, CSS, JavaScript
* **Version Control:** Git / GitHub
* **Project Management:** Trello
* **Communication:** Microsoft Teams



## Frontend setup

Frontend Setup and Running
Open the SliceSync project in any IDE
Open the frontend/ folder.
Find the index.html file.
Right-click index.html.
Select Open with Live Server.
The SliceSync frontend will open in your web browser.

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

- ## Local Database Setup

1. Install MySQL Server and MySQL Workbench.

2. Create the SliceSync database by running:

   database/schema.sql

3. Add sample data by running:

   database/sample_data.sql

4. Create a local environment file in the backend folder:

   backend/.env

5. Copy the variables from `.env.example` and add your local MySQL credentials:

   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=slicesync

6. Install backend dependencies:

   cd backend
   pip install -r requirements.txt

7. Run the Flask backend:

   python app.py

   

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
