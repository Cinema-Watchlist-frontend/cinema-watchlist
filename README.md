# Cinema Watchlist — Frontend

Cinema Watchlist is a mobile-friendly web application designed to help users manage their movie activities in one place. Users can browse and search for movies, explore movie details and showtimes, book seats, manage personal watchlists, rate movies, and access ticket resale features.

This repository contains the frontend source code of the Cinema Watchlist project.

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Key Features](#2-key-features)
3. [Technology Stack](#3-technology-stack)
4. [Project Structure](#4-project-structure)
5. [Architecture and Responsibilities](#5-architecture-and-responsibilities)
6. [Prerequisites](#6-prerequisites)
7. [Installation and Setup](#7-installation-and-setup)
8. [Configuration](#8-configuration)
9. [Development](#9-development)
10. [Backend Integration](#10-backend-integration)
11. [Project Team](#11-project-team)
12. [Project Status](#12-project-status)
13. [Related Repository](#13-related-repository)

---

## 1. Project Overview

**Project Name:** Cinema Watchlist  
**Application Type:** Mobile-Friendly Website  
**Project Class:** Class B  
**Group:** Group 03  
**Generation:** 2027

### Purpose

Cinema Watchlist aims to provide users with a centralized platform for managing their movie activities.

Instead of using different platforms to find movie information, remember movies, check showtimes, and manage bookings, users can access these features through one website.

### Main Objectives

- Make movie discovery easier and faster.
- Help users find movie information, showtimes, and ticket prices.
- Allow users to book cinema seats.
- Help users organize movies they want to watch.
- Allow users to rate and review watched movies.
- Provide a platform for eligible users to resell unused tickets.

---

## 2. Key Features

The frontend is designed to support the following features:

| Feature | Description |
|---|---|
| User Authentication | Allow users to create accounts and log in. |
| Movie Browsing | Display available movies with posters, titles, genres, and durations. |
| Movie Search | Allow users to search for movies by title. |
| Movie Details | Display movie information, available showtimes, and ticket prices. |
| Seat Booking | Allow users to select showtimes and available seats. |
| Booking Information | Collect customer names and phone numbers and display booking details and confirmation codes. |
| Personal Watchlist | Allow users to save and view movies they want to watch. |
| Movie Rating | Allow users to rate watched movies from 1 to 5 stars. |
| Comments and Reviews | Allow users to write comments and submit movie reviews. |
| Website Feedback | Provide a form for users to submit website feedback. |
| Ticket Resale | Allow users to list eligible unused tickets and browse resale tickets. |

### Ticket Resale Commission

The proposed resale commission model is:

- 95% of the resale amount goes to the original ticket seller.
- 5% goes to the cinema owner as a commission.

**Note:** Real payment processing, ticket verification, and ticket ownership transfers require further integration and partnerships. These should not be considered available unless they have been implemented and tested.

---

## 3. Technology Stack

The frontend uses standard web technologies without requiring a frontend framework.

| Technology | Purpose |
|---|---|
| HTML5 | Define the website structure and content. |
| CSS3 | Handle styling, layouts, and responsive design. |
| Vanilla JavaScript | Implement frontend functionality and interactions. |
| DOM Manipulation | Update website content dynamically. |
| Fetch API | Communicate with the backend API. |
| Async/Await | Handle asynchronous JavaScript operations. |
| Git & GitHub | Version control and source code collaboration. |
| GitHub Projects | Manage tasks and track development progress. |

### Backend Technologies

The frontend is designed to communicate with a separate backend application.

| Technology | Purpose |
|---|---|
| Node.js | Backend JavaScript runtime. |
| Express.js | Backend web framework. |
| PostgreSQL | Relational database. |
| Postman | API testing. |

---

## 4. Project Structure

The following is the planned frontend directory structure:

```text
cinema-watchlist-frontend/
│
├── index.html
│
├── pages/
│   ├── movies.html
│   ├── movie-details.html
│   ├── showtimes.html
│   ├── booking.html
│   ├── watchlist.html
│   ├── login.html
│   ├── register.html
│   ├── resale.html
│   └── feedback.html
│
├── assets/
│   │
│   ├── css/
│   │   ├── style.css
│   │   ├── components.css
│   │   └── responsive.css
│   │
│   ├── js/
│   │   ├── config/
│   │   │   └── api.js
│   │   │
│   │   ├── services/
│   │   │   ├── auth.js
│   │   │   ├── movies.js
│   │   │   ├── watchlist.js
│   │   │   ├── bookings.js
│   │   │   └── resale.js
│   │   │
│   │   ├── components/
│   │   │   ├── navbar.js
│   │   │   ├── footer.js
│   │   │   └── movie-card.js
│   │   │
│   │   ├── pages/
│   │   │   ├── home.js
│   │   │   ├── movies.js
│   │   │   ├── movie-details.js
│   │   │   ├── booking.js
│   │   │   ├── watchlist.js
│   │   │   └── resale.js
│   │   │
│   │   └── main.js
│   │
│   └── images/
│       ├── movies/
│       ├── banners/
│       └── icons/
│
├── .gitignore
├── README.md
└── LICENSE
```

---

## 5. Architecture and Responsibilities

The frontend follows a modular structure to separate website content, styling, reusable components, and application logic.

### 5.1 HTML Pages

| File | Responsibility |
|---|---|
| `index.html` | Main landing page. |
| `movies.html` | Display available movies. |
| `movie-details.html` | Display detailed movie information. |
| `showtimes.html` | Display cinema showtimes and ticket prices. |
| `booking.html` | Provide the seat selection and booking interface. |
| `watchlist.html` | Display movies saved by users. |
| `login.html` | User login page. |
| `register.html` | User registration page. |
| `resale.html` | Display available resale tickets. |
| `feedback.html` | Provide the website feedback form. |

### 5.2 CSS Files

| File | Responsibility |
|---|---|
| `style.css` | Define global styles and website layouts. |
| `components.css` | Define reusable component styles. |
| `responsive.css` | Handle responsive layouts for different screen sizes. |

### 5.3 JavaScript Configuration

| File | Responsibility |
|---|---|
| `config/api.js` | Store and manage backend API configuration. |

### 5.4 JavaScript Services

The services directory separates API communication from page-specific functionality.

| File | Responsibility |
|---|---|
| `services/auth.js` | Handle authentication-related requests. |
| `services/movies.js` | Handle movie-related API requests. |
| `services/watchlist.js` | Handle watchlist-related API requests. |
| `services/bookings.js` | Handle booking-related API requests. |
| `services/resale.js` | Handle ticket resale-related API requests. |

### 5.5 Reusable Components

| File | Responsibility |
|---|---|
| `components/navbar.js` | Provide shared navigation functionality. |
| `components/footer.js` | Provide a shared website footer. |
| `components/movie-card.js` | Provide a reusable movie card component. |

### 5.6 Page-specific JavaScript

| File | Responsibility |
|---|---|
| `pages/home.js` | Handle homepage interactions. |
| `pages/movies.js` | Handle movie listing and search functionality. |
| `pages/movie-details.js` | Handle movie details page interactions. |
| `pages/booking.js` | Handle seat selection and booking interactions. |
| `pages/watchlist.js` | Handle watchlist interactions. |
| `pages/resale.js` | Handle ticket resale interactions. |
| `main.js` | Initialize shared frontend functionality. |

### 5.7 Images

| Directory | Responsibility |
|---|---|
| `images/movies/` | Store movie poster images. |
| `images/banners/` | Store website banner images. |
| `images/icons/` | Store website icons. |

### Architecture Principles

The project follows these principles:

- **Separation of Concerns:** Keep HTML, CSS, and JavaScript responsibilities separate.
- **Modularity:** Organize JavaScript into independent modules.
- **Reusability:** Reuse common components across different pages.
- **Maintainability:** Keep the code organized and easier to update.
- **Scalability:** Structure the frontend to support additional features in the future.

---

## 6. Prerequisites

Before starting frontend development, make sure the following tools are available:

| Software | Purpose |
|---|---|
| Visual Studio Code | Source code editor. |
| Git | Version control. |
| Modern Web Browser | Run and test the website. |

**Optional:** Visual Studio Code Live Server extension for local development.

No frontend package installation or framework setup is required for the planned HTML, CSS, and Vanilla JavaScript implementation.

---

## 7. Installation and Setup

### Step 1: Clone the Repository

```bash
git clone <https://github.com/Cinema-Watchlist-frontend>
```

Replace `<https://github.com/Cinema-Watchlist-frontend>` with the actual GitHub repository URL.

### Step 2: Navigate to the Project Directory

```bash
cd cinema-watchlist-frontend
```

### Step 3: Open the Project in Visual Studio Code

```bash
code .
```

### Step 4: Run the Website

Open `index.html` directly in your browser.

Alternatively, use the Visual Studio Code Live Server extension to launch the website through a local development server.

---

## 8. Configuration

### API Configuration

The frontend is planned to use the following configuration file:

```text
assets/js/config/api.js
```

This file will contain the backend API base URL and related configuration.

**Current configuration status:**

| Configuration | Status |
|---|---|
| Backend API Base URL | Not configured yet. |
| Environment Variables | Not configured yet. |
| Backend Connection | Pending backend integration. |
| API Endpoints | Pending backend API definition. |

Actual configuration values should be added when the backend environment and API contract are ready.

---

## 9. Development

### Frontend Development Approach

The frontend is developed using:

- HTML5 for page structure.
- CSS3 for styling and responsive layouts.
- Vanilla JavaScript for application functionality.
- DOM Manipulation for dynamic content updates.
- Fetch API for backend communication.
- Async/Await for asynchronous operations.

### Development Guidelines

To maintain code quality and consistency:

1. Keep HTML, CSS, and JavaScript in their designated directories.
2. Use reusable components for shared website elements.
3. Keep API communication inside the services directory.
4. Use meaningful file names and variable names.
5. Write readable and maintainable code.
6. Test functionality before committing changes.
7. Follow the team's GitHub workflow when submitting changes.

### Development Timeline

**Development Phase:** W53

---

## 10. Backend Integration

The frontend is designed to communicate with a separate backend repository.

### Backend Technology

- Node.js
- Express.js
- PostgreSQL

### Communication Method

The frontend will use the JavaScript Fetch API with Async/Await to send HTTP requests and receive responses from the backend.

### API Testing

Postman will be used to test backend API endpoints during development.

### Integration Status

The backend API base URL, endpoint definitions, request formats, and response formats have not yet been finalized in the current frontend documentation.

These details will be documented after the backend API contract is available.

---

## 11. Project Team

| Name | Role | Responsibilities |
|---|---|---|
| David Ya | Frontend Developer | Develop the Home, Movie List, Search, Movie Details, Watchlist, Rating, and Ticket Resale pages. Implement responsive layouts. |
| Chantrea Ny | Team Leader | Manage the GitHub Project Board, organize meetings, conduct API testing, prepare project documents and presentation slides, and test booking and resale transactions. |
| Somaly Ren | Backend Developer | Develop the Express server, manage the PostgreSQL database, build Movie, Watchlist, and Rating APIs, and develop resale APIs and ticket ownership management. |

All team members contribute to JavaScript development and GitHub collaboration.

---

## 12. Project Status

Cinema Watchlist is a team development project.

Features and integrations are developed progressively according to the project requirements and development plan.

The presence of a feature in this README describes the intended project functionality. It does not necessarily mean that the feature has already been implemented or deployed.

---

## 13. Related Repository

| Repository | Description |
|---|---|
| Cinema Watchlist — Frontend | This repository. |
| Cinema Watchlist — Backend | `<BACKEND_REPOSITORY_URL>` |

---

## License

This project is developed for educational purposes as part of the PNC coursework.

See the `LICENSE` file for licensing details, if applicable.