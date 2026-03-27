# ATLAS AI - Memory Engine

## Project Overview
ATLAS AI is a memory-driven AI companion that creates authentic personas based on real data. Users upload memory sources (chats, events, photos, voice notes) and the system automatically derives personality traits from this data - no manual personality descriptions needed.

## Core Philosophy
- **NO hardcoded personality traits** - Everything derived from real data
- **Memory companion, not chatbot** - Grounded in actual memories
- **Emotionally accurate** - Responses based on real interactions

## Tech Stack
- **Frontend:** React, Tailwind CSS, Shadcn/UI, Framer Motion
- **Backend:** FastAPI (Python)
- **Database:** MongoDB
- **Authentication:** JWT
- **AI:** Claude Sonnet 4.5 (via Emergent LLM Key)

## Database Schema

### Users Collection
```json
{
  "_id": "ObjectId",
  "id": "uuid",
  "name": "string",
  "email": "string",
  "password": "hashed_string"
}
```

### Memorials Collection (Profiles)
```json
{
  "_id": "ObjectId",
  "id": "uuid",
  "user_id": "uuid",
  "name": "string",
  "relationship": "string",
  "photo_base64": "string"
  // NOTE: description field REMOVED - personality derived from memory sources
}
```

### Memory Sources Collection (NEW)
```json
{
  "_id": "ObjectId",
  "id": "uuid",
  "user_id": "uuid",
  "memorial_id": "uuid",
  "source_type": "contacts|chats|media|voice|events",
  "title": "string",
  "content": "string|null",
  "file_data": "base64|null",
  "file_type": "mime_type|null",
  "metadata": "object",
  "created_at": "datetime",
  "updated_at": "datetime"
}
```

### Extracted Memories Collection (NEW)
```json
{
  "_id": "ObjectId",
  "id": "uuid",
  "user_id": "uuid",
  "memorial_id": "uuid",
  "source_id": "uuid",
  "content": "string",
  "memory_type": "phrase|tone|emotion|fact|event",
  "emotional_tag": "string|null",
  "confidence": "float",
  "embedding": "float[]",
  "created_at": "datetime"
}
```

### Derived Personalities Collection (NEW)
```json
{
  "_id": "ObjectId",
  "memorial_id": "uuid",
  "communication_style": "formal|casual|humorous|emotional|neutral",
  "common_phrases": ["string"],
  "emotional_tone": "warm|reserved|energetic|caring|nostalgic",
  "topics_of_interest": ["string"],
  "relationship_closeness": "close|moderate|building",
  "last_updated": "datetime"
}
```

### Memory Contributors Collection (NEW)
```json
{
  "_id": "ObjectId",
  "id": "uuid",
  "memorial_id": "uuid",
  "contributor_user_id": "uuid",
  "relationship_type": "string|null",
  "status": "pending|approved|rejected",
  "created_at": "datetime"
}
```

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Profiles (Memorials)
- `GET /api/memorials` - List user's profiles
- `POST /api/memorials` - Create profile (name, relationship, photo only)
- `GET /api/memorials/{id}` - Get profile
- `DELETE /api/memorials/{id}` - Delete profile (cascades)

### Memory Sources (NEW)
- `GET /api/memorials/{id}/sources` - Get all memory sources
- `POST /api/memorials/{id}/sources` - Add memory source
- `DELETE /api/memorials/{id}/sources/{sourceId}` - Delete source

### Personality & Memories (NEW)
- `GET /api/memorials/{id}/personality` - Get derived personality
- `GET /api/memorials/{id}/extracted-memories` - Get extracted memories
- `POST /api/memorials/{id}/analyze` - Trigger re-analysis

### Contributors (NEW)
- `GET /api/memorials/{id}/contributors` - List contributors
- `POST /api/memorials/{id}/contributors` - Add contributor
- `PUT /api/memorials/{id}/contributors/{cId}` - Update status

### Chat
- `GET /api/messages/{id}` - Get chat history
- `POST /api/chat` - Send message (uses memory-based personality)

## File Structure
```
/app/
├── backend/
│   ├── server.py           # FastAPI server with new endpoints
│   ├── atlas_ai.py         # Memory Sources system
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── public/logos/       # ATLAS logos
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Landing.js
│   │   │   ├── Auth.js
│   │   │   ├── Dashboard.js
│   │   │   ├── Chat.js
│   │   │   └── MemorySources.js  # NEW
│   │   ├── components/ui/
│   │   └── index.css
│   └── tailwind.config.js
└── memory/
    └── PRD.md
```

## Features

### ✅ Implemented (Dec 2025 - Mar 2025)

#### Core Features
- User authentication (signup/login/logout)
- Profile creation (name, relationship, photo)
- Profile management (list, view, delete)
- Chat with AI persona

#### Memory Sources in Profile Form (NEW - Mar 2025)
- Profile creation form includes all 5 memory source types:
  - **Contacts** - Add contact details, relationships
  - **Chats/Messages** - Paste conversations, text messages, emails
  - **Photos/Videos** - Upload media files
  - **Voice Notes** - Upload audio recordings
  - **Important Events** - Describe memories, milestones
- Accordion-style UI for easy organization
- "Content added" indicators on each section
- "What Atlas will learn" info box

#### Personality Derivation (Auto)
- Auto-analyze text content for:
  - Communication style (formal/casual/humorous)
  - Emotional tone (warm/caring/nostalgic)
  - Common phrases
  - Relationship closeness
- NLP-based emotion detection
- Semantic search for relevant memories

#### Memory-Based Chat
- Chat uses DerivedPersonality traits
- Retrieves relevant ExtractedMemories
- Detects user emotion in real-time (grief, stress, nostalgia, etc.)
- Responses grounded in real data
- Uses common phrases from memory sources

#### "How Atlas Works" Info Section
- Communication Style card
- Emotional Tone card
- Shared Memories card
- Common Phrases card

### Memory by Proxy (Partial)
- Database structure for contributors
- API endpoints for managing contributors
- UI for inviting contributors (TODO)

## Changelog

### March 2025 - Memory Sources Update
- **REMOVED** Personality Description field from profiles
- **ADDED** Memory Sources system with 5 source types
- **ADDED** MemorySources page (`/memories/:memorialId`)
- **ADDED** Auto-derived personality from real data
- **UPDATED** Chat to use memory-based personality
- **ADDED** Memory Contributors backend (proxy feature)

### December 2025 - ATLAS AI Branding
- Updated app name to ATLAS AI
- Added ATLAS logo throughout
- Implemented green gradient color scheme
- Added glassmorphism effects

## Future Tasks (Backlog)

### P1 - High Priority
- Memory Contributors UI (invite friends/family)
- Enhanced media analysis (photo descriptions)
- Voice note transcription and analysis

### P2 - Medium Priority
- Dark mode toggle
- Export memories
- Batch upload for sources

### P3 - Low Priority
- Real-time typing indicator
- Share profiles feature
- Mobile app version
