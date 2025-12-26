# Photo Sharing App

A full-stack photo sharing application built with the MERN stack (MongoDB, Express, React, Node.js). This application allows users to share photos, comment with rich text features like @mentions, like photos, and manage their profiles, all with real-time updates.

## Features

-   **User Authentication**: Secure login and registration system with session management.
-   **Photo Management**: Upload new photos and delete existing ones.
-   **Interactive Comments**:
    -   Add comments to photos.
    -   **@Mentions**: Tag other users in comments using `@`.
    -   **Real-time Updates**: Comments appear instantly for all users without refreshing (powered by Socket.io).
-   **Likes System**: Like/unlike photos with real-time counter updates.
-   **User Profiles**:
    -   View user details and their photo collections.
    -   "Highlights" section showing a user's most recent and most commented photos.
    -   See where a user has been mentioned.
-   **Account Management**: Option to delete user account (cascades to delete all user's photos and comments).
-   **Responsive Design**: Built with Material UI for a polished look.

## Tech Stack

-   **Frontend**: React, Vite, Material UI (@mui/material), Axios, TanStack Query, Zustand (State Management).
-   **Backend**: Node.js, Express.js.
-   **Database**: MongoDB with Mongoose ODM.
-   **Real-time**: Socket.io.
-   **Storage**: Local file storage for images (Multer).

## Prerequisites

-   Node.js LTS (>= 18)
-   npm (>= 9)
-   MongoDB running locally on `127.0.0.1:27017`

## Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/nikhilkondapalli5/Photo-Sharing-App.git
    cd Photo-Sharing-App
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

## Running the Application

1.  **Start MongoDB**: Ensure your local MongoDB instance is running.

2.  **Load Initial Data** (Optional but recommended for testing):
    ```bash
    node loadDatabase.js
    ```
    *This resets the `project4` database with sample users and photos.*

3.  **Start the App**:
    Run both client and server concurrently:
    ```bash
    npm run dev
    ```
    -   **Client**: http://localhost:3000
    -   **Server**: http://localhost:3001

## API Endpoints

### Authentication
-   `POST /admin/login`: Login user.
-   `POST /admin/logout`: Logout user.
-   `POST /user`: Register a new user.

### Users
-   `GET /user/list`: List all users (requires auth).
-   `GET /user/:id`: Get user details.
-   `GET /user/:id/highlights`: Get user's most recent and most commented photos.
-   `GET /user/:id/mentions`: Get photos where the user is mentioned.
-   `DELETE /user/:id`: Delete user account.

### Photos & Comments
-   `GET /photosOfUser/:id`: Get all photos for a user.
-   `POST /photos/new`: Upload a new photo.
-   `DELETE /photos/:photoId`: Delete a photo.
-   `POST /commentsOfPhoto/:photo_id`: Add a comment (supports `mentions` array).
-   `DELETE /comments/:commentId`: Delete a comment.
-   `POST /photos/like/:photoId`: Like/Unlike a photo.
