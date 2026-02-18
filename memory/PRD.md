# ATLAS AI - Product Requirements Document

## Project Overview
ATLAS AI is a personalized AI chatbot application that allows users to create chatbot profiles for people they know. Users can upload a photo, describe the person's personality, and chat with an AI that responds in that person's style.

## User Story
As a user, I want to create AI personas of people I know (friends, family, etc.) so that I can have meaningful conversations that feel authentic to that person's personality.

## Branding
- **App Name:** ATLAS AI
- **Logo:** `/frontend/public/logos/atlas-logo.png` (main), `/frontend/public/logos/atlas-icon.png` (icon)
- **Color Palette:**
  - Primary: `#5FAF9F`
  - Accent: `#79C6B6`
  - Dark Accent: `#1F5A4E`
  - Light Background: `#F4FBF9`
  - Text Dark: `#0F2E29`
- **Gradient:** `linear-gradient(135deg, #79C6B6 0%, #5FAF9F 50%, #1F5A4E 100%)`
- **Font:** Inter (body), Poppins (headings)
- **Effects:** Glassmorphism panels with backdrop blur

## Tech Stack
- **Frontend:** React, Tailwind CSS, Shadcn/UI, Framer Motion
- **Backend:** FastAPI (Python)
- **Database:** MongoDB
- **Authentication:** JWT
- **AI:** Claude Sonnet 4.5 (via Emergent LLM Key)

## Core Features (MVP)

### ✅ Implemented

#### 1. User Authentication
- User signup with name, email, password
- User login with email, password
- JWT-based session management
- Logout functionality

#### 2. Profile Management
- Create profiles with photo, name, relationship, personality description
- View list of created profiles
- Delete profiles
- Profile cards with photo and info

#### 3. Chat Interface
- Per-profile chat functionality
- AI responds based on profile personality
- Chat history saved per profile
- Real-time message sending

#### 4. ATLAS AI Branding (Dec 2025)
- ATLAS logo on landing page, auth pages, dashboard header, chat interface
- Green gradient color scheme throughout
- Glassmorphism effects on cards and panels
- Modern UI with rounded corners and soft shadows
- ATLAS icon for chat navigation (replacing back arrow)
- Favicon updated

## Database Schema

### Users Collection
```json
{
  "_id": "ObjectId",
  "name": "string",
  "email": "string",
  "hashed_password": "string"
}
```

### Memorials Collection (Profiles)
```json
{
  "_id": "ObjectId",
  "user_id": "ObjectId",
  "name": "string",
  "relationship": "string",
  "description": "string",
  "photo_base64": "string"
}
```

### Messages Collection
```json
{
  "_id": "ObjectId",
  "memorial_id": "ObjectId",
  "user_id": "ObjectId",
  "role": "user|assistant",
  "content": "string",
  "timestamp": "datetime"
}
```

## API Endpoints
- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `GET /api/memorials` - List user's profiles
- `POST /api/memorials` - Create profile
- `GET /api/memorials/{id}` - Get profile
- `DELETE /api/memorials/{id}` - Delete profile
- `GET /api/messages/{memorial_id}` - Get chat history
- `POST /api/chat` - Send message and get AI response

## File Structure
```
/app/
├── backend/
│   ├── server.py         # FastAPI server
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── public/
│   │   └── logos/        # ATLAS logos
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Landing.js
│   │   │   ├── Auth.js
│   │   │   ├── Dashboard.js
│   │   │   └── Chat.js
│   │   ├── components/ui/
│   │   └── index.css     # Global styles with ATLAS colors
│   └── tailwind.config.js
└── memory/
    └── PRD.md
```

## Changelog

### December 2025
- **ATLAS AI Rebranding Complete**
  - Updated app name from "Memorial Chatbot" to "ATLAS AI"
  - Added ATLAS logo throughout app (landing, auth, dashboard, chat)
  - Implemented green gradient color scheme (#79C6B6 → #5FAF9F → #1F5A4E)
  - Added glassmorphism effects to cards and panels
  - Updated button styles with gradient
  - Changed chat back button from arrow to ATLAS icon
  - Updated favicon and page title

## Future Tasks (Backlog)

### P1 - High Priority
- Edit profile functionality
- Profile selection screen enhancement
- Advanced personality prompts

### P2 - Medium Priority
- Dark mode toggle
- Real-time typing indicator
- Voice messages

### P3 - Low Priority
- Share conversations
- Export chat history
- Multiple chat sessions per profile
