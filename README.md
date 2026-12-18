 
# 🎬 Cinema Watchlist

**A web-based platform for discovering movies, checking showtimes, booking tickets, managing watchlists, and rating watched movies.**

---

## 📌 1. Project Overview

Cinema Watchlist is a mobile-friendly website designed to help movie lovers manage their movie-watching activities in one place.

Users can browse and search for movies, check cinema showtimes and ticket prices, book seats, save movies to their watchlists, and rate movies after watching them.

The platform also introduces a ticket resale feature that allows users to resell eligible tickets when they can no longer attend a movie. This feature aims to reduce unused tickets and provide a more convenient experience for moviegoers.

This project is developed as part of the **JavaScript Team Project — WEP & SNAC Generation 2027**.

---

## 🎯 2. Project Objectives

The main objectives of Cinema Watchlist are:

- Make it easier for users to find movie showtimes and ticket prices.
- Allow users to discover and search for movies.
- Help users remember movies they want to watch.
- Allow users to keep records of movies they have watched.
- Provide an online movie ticket booking experience.
- Allow users to rate and review movies.
- Provide a ticket resale system for eligible tickets.
- Create a simple and user-friendly website that works on different screen sizes.

---

## ✨ 3. Main Features

### 3.1 User Authentication

- User registration.
- User login and logout.
- User profile management.
- Authentication to protect user-specific features.

### 3.2 Movie Discovery

- Browse available movies.
- Search for movies by title.
- View movie information.
- View movie details, descriptions, and ratings.

### 3.3 Movie Showtimes

- View available cinema showtimes.
- Check movie schedules.
- View ticket prices.
- Select a preferred movie session.

### 3.4 Movie Watchlist

- Add movies to a personal watchlist.
- View saved movies.
- Remove movies from the watchlist.
- Keep track of movies users want to watch.

### 3.5 Movie Booking

- Select a movie and showtime.
- View available seats.
- Select preferred seats.
- Review booking information.
- Confirm a booking.

### 3.6 Movie Ratings and Reviews

- Rate movies after watching them.
- Submit comments or reviews.
- View ratings and reviews from other users.
- Share opinions about movies.

### 3.7 Ticket Resale

- Allow users to list eligible tickets for resale.
- Browse available resale tickets.
- View ticket details.
- Allow interested users to purchase listed tickets.
- Manage resale transactions.

### 3.8 Ticket Resale Commission

The proposed business model distributes the resale amount as follows:

- **95%** goes to the ticket seller.
- **5%** goes to the cinema owner.

Example:

If a ticket is resold for **$12**:

| Recipient | Percentage | Amount |
|---|---:|---:|
| Ticket Seller | 95% | $11.40 |
| Cinema Owner | 5% | $0.60 |
| **Total** | **100%** | **$12.00** |

This commission model is a proposed concept for the project.

---

## 🛠️ 4. Technologies Used

### Frontend

- HTML5
- CSS3
- JavaScript
- DOM Manipulation
- Fetch API
- Async/Await

### Backend

- Node.js
- Express.js

### Database

- PostgreSQL

### Development Tools

- Visual Studio Code
- Postman
- Git
- GitHub
- GitHub Projects

### Future Technologies

- Cloud Hosting
- Online Payment Gateway
- Cinema or Ticket Provider API Integration

---

## 📂 5. Project Structure

```text
cinema-watchlist/
│
├── frontend/
│   │
│   ├── index.html
│   │
│   ├── pages/
│   │   ├── movies.html
│   │   ├── movie-details.html
│   │   ├── watchlist.html
│   │   ├── booking.html
│   │   ├── resale-tickets.html
│   │   ├── ticket-details.html
│   │   ├── login.html
│   │   ├── register.html
│   │   └── profile.html
│   │
│   ├── css/
│   │   ├── main.css
│   │   ├── variables.css
│   │   ├── reset.css
│   │   ├── components.css
│   │   ├── layout.css
│   │   ├── responsive.css
│   │   │
│   │   └── pages/
│   │       ├── movies.css
│   │       ├── movie-details.css
│   │       ├── watchlist.css
│   │       ├── booking.css
│   │       └── resale.css
│   │
│   ├── js/
│   │   ├── main.js
│   │   │
│   │   ├── config/
│   │   │   └── api.js
│   │   │
│   │   ├── services/
│   │   │   ├── auth.service.js
│   │   │   ├── movie.service.js
│   │   │   ├── watchlist.service.js
│   │   │   ├── rating.service.js
│   │   │   ├── booking.service.js
│   │   │   └── resale.service.js
│   │   │
│   │   ├── components/
│   │   │   ├── navbar.js
│   │   │   ├── footer.js
│   │   │   ├── movie-card.js
│   │   │   ├── star-rating.js
│   │   │   └── modal.js
│   │   │
│   │   ├── pages/
│   │   │   ├── movies.js
│   │   │   ├── movie-details.js
│   │   │   ├── watchlist.js
│   │   │   ├── booking.js
│   │   │   ├── resale-tickets.js
│   │   │   └── profile.js
│   │   │
│   │   └── utils/
│   │       ├── validation.js
│   │       ├── storage.js
│   │       └── helpers.js
│   │
│   └── assets/
│       ├── images/
│       │   ├── movies/
│       │   ├── icons/
│       │   └── logo/
│       └── fonts/
│
├── backend/
│   │
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   │
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   └── environment.js
│   │   │
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── auth.routes.js
│   │   │   │   ├── auth.controller.js
│   │   │   │   ├── auth.service.js
│   │   │   │   └── auth.validation.js
│   │   │   │
│   │   │   ├── movies/
│   │   │   │   ├── movie.routes.js
│   │   │   │   ├── movie.controller.js
│   │   │   │   ├── movie.service.js
│   │   │   │   └── movie.validation.js
│   │   │   │
│   │   │   ├── watchlist/
│   │   │   │   ├── watchlist.routes.js
│   │   │   │   ├── watchlist.controller.js
│   │   │   │   └── watchlist.service.js
│   │   │   │
│   │   │   ├── ratings/
│   │   │   │   ├── rating.routes.js
│   │   │   │   ├── rating.controller.js
│   │   │   │   └── rating.service.js
│   │   │   │
│   │   │   ├── bookings/
│   │   │   │   ├── booking.routes.js
│   │   │   │   ├── booking.controller.js
│   │   │   │   └── booking.service.js
│   │   │   │
│   │   │   └── resale/
│   │   │       ├── resale.routes.js
│   │   │       ├── resale.controller.js
│   │   │       └── resale.service.js
│   │   │
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js
│   │   │   ├── error.middleware.js
│   │   │   └── not-found.middleware.js
│   │   │
│   │   ├── utils/
│   │   │   ├── async-handler.js
│   │   │   └── api-error.js
│   │   │
│   │   └── routes/
│   │       └── index.js
│   │
│   ├── tests/
│   │   ├── auth.test.js
│   │   ├── movies.test.js
│   │   ├── watchlist.test.js
│   │   ├── bookings.test.js
│   │   └── resale.test.js
│   │
│   ├── package.json
│   └── .env.example
│
├── database/
│   ├── migrations/
│   │   ├── 001_create_users.sql
│   │   ├── 002_create_movies.sql
│   │   ├── 003_create_watchlists.sql
│   │   ├── 004_create_ratings.sql
│   │   ├── 005_create_showtimes.sql
│   │   ├── 006_create_bookings.sql
│   │   ├── 007_create_tickets.sql
│   │   └── 008_create_resale_transactions.sql
│   │
│   └── seeds/
│       ├── users.sql
│       ├── movies.sql
│       └── showtimes.sql
│
├── .gitignore
└── README.md
```

---

## 🚀 6. Installation and Setup

Follow these steps to run the project locally.

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- PostgreSQL
- Visual Studio Code
- Git

### Step 1: Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
```

Navigate to the project folder:

```bash
cd cinema-watchlist
```

### Step 2: Backend Setup

Navigate to the backend folder:

```bash
cd backend
```

Install the required dependencies:

```bash
npm install
```

Create a `.env` file based on `.env.example` and configure your environment variables.

Example:

```env
PORT=5000
DATABASE_URL=your_postgresql_connection_string
```

### Step 3: Database Setup

1. Open PostgreSQL or pgAdmin.
2. Create a database for Cinema Watchlist.
3. Configure the database connection in the backend environment file.
4. Run the SQL migration files to create the required tables.
5. Run the seed files to insert sample data when available.

### Step 4: Run the Backend

From the backend folder, run:

```bash
npm start
```

The backend will run on the configured port.

### Step 5: Run the Frontend

Open the `frontend` folder in Visual Studio Code.

Run the frontend using a local development server, such as the VS Code Live Server extension.

Open the local frontend URL in your browser.

---

## 🔄 7. How the System Works

The general user workflow is:

1. User opens the Cinema Watchlist website.
2. User registers or logs in.
3. User browses or searches for movies.
4. User selects a movie to view its details.
5. User checks available showtimes and ticket prices.
6. User saves movies to their watchlist or proceeds to booking.
7. User selects available seats and confirms the booking.
8. After watching a movie, the user can submit a rating or review.
9. If a user cannot attend a movie, they can list an eligible ticket for resale.

The backend processes requests from the frontend and communicates with the PostgreSQL database to store and retrieve information.

---

## 💰 8. Business Model

Cinema Watchlist proposes a ticket resale commission model.

When a user successfully resells an eligible ticket:

- The seller receives 95% of the resale amount.
- The cinema owner receives 5% of the resale amount.

This model is intended to provide value to ticket sellers while creating a potential revenue source for cinema partners.

Actual commission collection and payment distribution would require an agreed payment and ticket-transfer system.

---

## 🔐 9. Security and Transaction Management

The project aims to consider important security and transaction requirements:

- Validate user input.
- Protect user authentication information.
- Restrict access to user-specific data.
- Check ticket information before resale.
- Prevent duplicate or invalid ticket listings.
- Track booking and resale transaction information.
- Handle failed or incomplete transactions.

Real ticket verification and secure ownership transfer would require cooperation with cinemas or authorized ticket providers.

---

## ⚠️ 10. Project Scope and Limitations

The initial version of Cinema Watchlist is an academic project developed for learning and demonstration purposes.

### Initial Project Scope

- Movie browsing and searching.
- Movie details.
- Sample cinema showtimes and ticket prices.
- User watchlists.
- Movie ratings and reviews.
- Seat selection and booking demonstration.
- Ticket resale demonstration.

### Limitations

- Initial movie and showtime information may use sample data.
- Real-time cinema showtime integration is not guaranteed.
- Real ticket verification requires cinema or ticket-provider cooperation.
- Actual ticket ownership transfer requires an authorized system.
- Real payment processing requires a suitable payment gateway.
- Some transactions may be simulated during the demonstration.

---

## 📅 11. Development Timeline

| Week | Development Phase | Main Activities |
|---|---|---|
| W52 | Planning and Research | Project research, requirements, proposal, and UI/UX design |
| W53 | Development Phase | Frontend and backend development, database setup, and feature implementation |
| W1 | Integration and Testing | System integration, API testing, bug fixing, final demonstration, and presentation |

---

## 👥 12. Team Members and Responsibilities

**Class:** B  
**Group:** 03  
**Project:** Cinema Watchlist

| Member | Role | Responsibilities |
|---|---|---|
| Chantrea Ny | Team Leader & Tester | Manage the project board, organize meetings, coordinate tasks, test APIs and features, prepare documentation and presentation |
| David Ya | Front-end Developer | Develop website pages, user interfaces, responsive layouts, and frontend functionality |
| Somaly Ren | Back-end Developer | Develop backend APIs, implement business logic, connect the database, and support backend testing |

**Teacher:** Poleak Theng

---

## 🤝 13. Team Collaboration

The team uses GitHub and GitHub Projects to manage development activities.

### Collaboration Tools

- **GitHub:** Source code management and version control.
- **GitHub Projects:** Task planning and progress tracking.
- **Postman:** API testing.
- **Visual Studio Code:** Code development.

### Team Workflow

1. Divide project tasks among team members.
2. Create and assign tasks using GitHub Projects.
3. Develop features according to assigned responsibilities.
4. Commit and push code to GitHub.
5. Review and integrate team members' work.
6. Test the integrated system.
7. Fix bugs and prepare the final demonstration.

---

## 🔮 14. Future Improvements

Possible future improvements include:

- Integrate real-time movie and cinema APIs.
- Add real online payment gateway integration.
- Implement real ticket verification.
- Improve ticket ownership transfer.
- Add notifications for bookings and showtimes.
- Improve movie recommendations.
- Add more cinema partners.
- Deploy the website to a cloud hosting platform.
- Improve system security and performance.

---

## 🎓 15. Academic Project

Cinema Watchlist is developed as part of the **JavaScript Team Project — WEP & SNAC Generation 2027**.

The project provides an opportunity for team members to practice and apply their knowledge of:

- HTML, CSS, and JavaScript.
- DOM manipulation and Fetch API.
- Node.js and Express.js.
- PostgreSQL database management.
- REST API development and testing.
- Git and GitHub collaboration.
- Project planning and teamwork.

---

## 📄 16. License

This project is developed for educational purposes as part of an academic team assignment.

---

## 🙏 17. Acknowledgements

We would like to express our appreciation to our teacher, **Poleak Theng**, for guidance and support throughout this project.

We also thank everyone who participated in our survey and provided feedback to help us understand users' needs and improve the Cinema Watchlist concept.

**Thank you for supporting Cinema Watchlist!** 🎬
