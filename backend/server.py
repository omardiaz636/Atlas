from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
import base64
from atlas_ai import (
    AtlasService, EmotionalState, Memory, AtlasMessage, MemoryCreate, 
    Recommendation, UserPermissions, MemoryFeedback, MemoryConnection,
    MemorySource, MemorySourceCreate, ExtractedMemory, DerivedPersonality, MemoryContributor
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'test_database')]

# Auth setup
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
JWT_SECRET = os.environ.get('JWT_SECRET_KEY', 'memorial_chatbot_secret_key')
JWT_ALGORITHM = os.environ.get('JWT_ALGORITHM', 'HS256')
JWT_EXPIRATION = int(os.environ.get('JWT_EXPIRATION_MINUTES', '10080'))

# LLM Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

# Initialize Atlas AI Service
atlas_service = AtlasService(db)

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    name: str
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: User

# Memorial model - REMOVED description field
class Memorial(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    relationship: str
    photo_base64: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Memorial create - REMOVED description field
class MemorialCreate(BaseModel):
    name: str
    relationship: str
    photo_base64: str

class Message(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    memorial_id: str
    user_id: str
    role: str
    content: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ChatRequest(BaseModel):
    memorial_id: str
    message: str

class ChatResponse(BaseModel):
    message: str
    timestamp: datetime

# Auth utilities
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRATION)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> User:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
        
        user_data = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user_data is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        
        if isinstance(user_data.get('created_at'), str):
            user_data['created_at'] = datetime.fromisoformat(user_data['created_at'])
        
        return User(**user_data)
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

# Routes
@api_router.get("/")
async def root():
    return {"message": "Atlas Memory Engine API"}

@api_router.post("/auth/signup", response_model=Token)
async def signup(user_data: UserCreate):
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")
    
    user = User(
        email=user_data.email,
        name=user_data.name
    )
    
    user_dict = user.model_dump()
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    user_dict['password'] = hash_password(user_data.password)
    
    await db.users.insert_one(user_dict)
    
    access_token = create_access_token({"sub": user.id})
    
    return Token(access_token=access_token, user=user)

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    user_data = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user_data:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    
    if not verify_password(credentials.password, user_data['password']):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    
    if isinstance(user_data.get('created_at'), str):
        user_data['created_at'] = datetime.fromisoformat(user_data['created_at'])
    
    user = User(**{k: v for k, v in user_data.items() if k != 'password'})
    access_token = create_access_token({"sub": user.id})
    
    return Token(access_token=access_token, user=user)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# Forgot Password models
class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    email: EmailStr
    new_password: str

@api_router.post("/auth/forgot-password")
async def forgot_password(request: ForgotPasswordRequest):
    """Check if email exists and allow password reset"""
    user_data = await db.users.find_one({"email": request.email}, {"_id": 0})
    if not user_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Email not found")
    
    return {"message": "Email verified", "email": request.email}

@api_router.post("/auth/reset-password")
async def reset_password(request: ResetPasswordRequest):
    """Reset password for a user"""
    if len(request.new_password) < 6:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password must be at least 6 characters")
    
    user_data = await db.users.find_one({"email": request.email})
    if not user_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Email not found")
    
    # Update password
    new_hashed_password = hash_password(request.new_password)
    await db.users.update_one(
        {"email": request.email},
        {"$set": {"password": new_hashed_password}}
    )
    
    return {"message": "Password reset successfully"}

# ===== MEMORIAL/PROFILE ENDPOINTS =====

@api_router.post("/memorials", response_model=Memorial)
async def create_memorial(memorial_data: MemorialCreate, current_user: User = Depends(get_current_user)):
    memorial = Memorial(
        user_id=current_user.id,
        name=memorial_data.name,
        relationship=memorial_data.relationship,
        photo_base64=memorial_data.photo_base64
    )
    
    memorial_dict = memorial.model_dump()
    memorial_dict['created_at'] = memorial_dict['created_at'].isoformat()
    
    await db.memorials.insert_one(memorial_dict)
    
    return memorial

@api_router.get("/memorials", response_model=List[Memorial])
async def get_memorials(current_user: User = Depends(get_current_user)):
    memorials = await db.memorials.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    
    for memorial in memorials:
        if isinstance(memorial.get('created_at'), str):
            memorial['created_at'] = datetime.fromisoformat(memorial['created_at'])
        # Remove description if it exists in old data (backward compatibility)
        memorial.pop('description', None)
    
    return memorials

@api_router.get("/memorials/{memorial_id}", response_model=Memorial)
async def get_memorial(memorial_id: str, current_user: User = Depends(get_current_user)):
    memorial_data = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id}, {"_id": 0})
    if not memorial_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memorial not found")
    
    if isinstance(memorial_data.get('created_at'), str):
        memorial_data['created_at'] = datetime.fromisoformat(memorial_data['created_at'])
    
    # Remove description if it exists (backward compatibility)
    memorial_data.pop('description', None)
    
    return Memorial(**memorial_data)

@api_router.delete("/memorials/{memorial_id}")
async def delete_memorial(memorial_id: str, current_user: User = Depends(get_current_user)):
    result = await db.memorials.delete_one({"id": memorial_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memorial not found")
    
    # Delete associated data
    await db.messages.delete_many({"memorial_id": memorial_id})
    await db.memory_sources.delete_many({"memorial_id": memorial_id})
    await db.extracted_memories.delete_many({"memorial_id": memorial_id})
    
    return {"message": "Profile deleted successfully"}

# ===== MEMORY SOURCES ENDPOINTS =====

@api_router.post("/memorials/{memorial_id}/sources", response_model=MemorySource)
async def add_memory_source(
    memorial_id: str, 
    source_data: MemorySourceCreate,
    current_user: User = Depends(get_current_user)
):
    """Add a memory source (contacts, chats, media, voice, events)"""
    # Verify memorial belongs to user
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    source_data.memorial_id = memorial_id
    source = await atlas_service.add_memory_source(current_user.id, source_data)
    return source

@api_router.get("/memorials/{memorial_id}/sources", response_model=List[MemorySource])
async def get_memory_sources(memorial_id: str, current_user: User = Depends(get_current_user)):
    """Get all memory sources for a profile"""
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    sources = await atlas_service.get_memory_sources(memorial_id)
    return sources

@api_router.delete("/memorials/{memorial_id}/sources/{source_id}")
async def delete_memory_source(
    memorial_id: str, 
    source_id: str, 
    current_user: User = Depends(get_current_user)
):
    """Delete a memory source"""
    deleted = await atlas_service.delete_memory_source(source_id, current_user.id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source not found")
    
    return {"message": "Memory source deleted"}

@api_router.get("/memorials/{memorial_id}/extracted-memories", response_model=List[ExtractedMemory])
async def get_extracted_memories(memorial_id: str, current_user: User = Depends(get_current_user)):
    """Get all extracted memories for a profile"""
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    memories = await atlas_service.get_extracted_memories(memorial_id)
    return memories

@api_router.get("/memorials/{memorial_id}/personality", response_model=Optional[DerivedPersonality])
async def get_derived_personality(memorial_id: str, current_user: User = Depends(get_current_user)):
    """Get the derived personality for a profile"""
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    personality = await atlas_service.get_derived_personality(memorial_id)
    return personality

@api_router.post("/memorials/{memorial_id}/analyze")
async def trigger_analysis(memorial_id: str, current_user: User = Depends(get_current_user)):
    """Manually trigger re-analysis of all memory sources"""
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    await atlas_service.update_derived_personality(memorial_id)
    return {"message": "Analysis complete"}

# ===== CHAT ENDPOINT - Updated to use Memory Sources =====

@api_router.post("/chat", response_model=ChatResponse)
async def chat(chat_request: ChatRequest, current_user: User = Depends(get_current_user)):
    # Get memorial
    memorial_data = await db.memorials.find_one(
        {"id": chat_request.memorial_id, "user_id": current_user.id},
        {"_id": 0}
    )
    if not memorial_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    # Save user message
    user_message = Message(
        memorial_id=chat_request.memorial_id,
        user_id=current_user.id,
        role="user",
        content=chat_request.message
    )
    user_msg_dict = user_message.model_dump()
    user_msg_dict['timestamp'] = user_msg_dict['timestamp'].isoformat()
    await db.messages.insert_one(user_msg_dict)
    
    # Detect user emotion
    emotional_state = atlas_service.detect_emotion(chat_request.message)
    
    # Get derived personality from memory sources
    personality = await atlas_service.get_derived_personality(chat_request.memorial_id)
    
    # Get relevant memories for context
    relevant_memories = await atlas_service.get_relevant_memories_for_chat(
        chat_request.memorial_id, 
        chat_request.message,
        limit=10
    )
    
    # Get chat history
    history = await db.messages.find(
        {"memorial_id": chat_request.memorial_id},
        {"_id": 0}
    ).sort("timestamp", 1).limit(20).to_list(20)
    
    # Build personality context from derived personality and memories
    personality_context = ""
    if personality:
        personality_context = f"""
**Derived Personality Traits (from real data):**
- Communication Style: {personality.communication_style}
- Emotional Tone: {personality.emotional_tone}
- Relationship Closeness: {personality.relationship_closeness}
"""
        if personality.common_phrases:
            personality_context += f"- Common Phrases: {', '.join(personality.common_phrases[:5])}\n"
    
    # Build memory context
    memory_context = ""
    if relevant_memories:
        memory_context = "\n**Relevant Memories:**\n"
        for mem in relevant_memories[:5]:
            memory_context += f"- [{mem.memory_type}] {mem.content}\n"
    
    # Build system message - NO HARDCODED PERSONALITY
    system_message = f"""You are channeling the spirit and essence of {memorial_data['name']}, who was the {memorial_data['relationship']} of the person you're speaking with.

**CRITICAL RULES:**
1. DO NOT fabricate or invent personality traits
2. ONLY respond based on the actual memories and data provided below
3. If you don't have enough data about something, acknowledge it gently
4. Respond authentically based on the communication style and tone derived from real interactions
5. This is a memory companion, not a chatbot - be emotionally present and grounded in real data

**User's Current Emotional State:**
- Emotion: {emotional_state.emotion}
- Sentiment: {emotional_state.sentiment:.2f}
{personality_context}
{memory_context}

**How to Respond:**
- Match the communication style derived from their actual messages
- Use phrases and tones that reflect their real way of speaking
- If memories reference specific events or topics, weave them naturally into your response
- Be warm, empathetic, and emotionally accurate based on the data
- If user seems {emotional_state.emotion}, adjust your response accordingly

Remember: You are helping preserve and honor real memories. Be authentic to the data."""

    # Initialize LLM chat
    session_id = f"memorial_{chat_request.memorial_id}"
    
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system_message
    )
    chat.with_model("anthropic", "claude-sonnet-4-5-20250929")
    
    # Create message with image for context on first message
    if len(history) <= 1:
        image_content = ImageContent(image_base64=memorial_data['photo_base64'])
        llm_message = UserMessage(
            text=f"This is a photo of me, {memorial_data['name']}. The person speaking to you loved me very much. They just said: {chat_request.message}",
            file_contents=[image_content]
        )
    else:
        llm_message = UserMessage(text=chat_request.message)
    
    # Get AI response
    try:
        ai_response = await chat.send_message(llm_message)
    except Exception as e:
        logging.error(f"LLM Error: {str(e)}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to get AI response")
    
    # Save AI message
    ai_message = Message(
        memorial_id=chat_request.memorial_id,
        user_id=current_user.id,
        role="assistant",
        content=ai_response
    )
    ai_msg_dict = ai_message.model_dump()
    ai_msg_dict['timestamp'] = ai_msg_dict['timestamp'].isoformat()
    await db.messages.insert_one(ai_msg_dict)
    
    return ChatResponse(message=ai_response, timestamp=ai_message.timestamp)

@api_router.get("/messages/{memorial_id}", response_model=List[Message])
async def get_messages(memorial_id: str, current_user: User = Depends(get_current_user)):
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    messages = await db.messages.find(
        {"memorial_id": memorial_id},
        {"_id": 0}
    ).sort("timestamp", 1).to_list(1000)
    
    for msg in messages:
        if isinstance(msg.get('timestamp'), str):
            msg['timestamp'] = datetime.fromisoformat(msg['timestamp'])
    
    return messages

# ===== MEMORY CONTRIBUTORS (Proxy) ENDPOINTS =====

class ContributorCreate(BaseModel):
    relationship_type: Optional[str] = None

@api_router.post("/memorials/{memorial_id}/contributors", response_model=MemoryContributor)
async def add_contributor(
    memorial_id: str,
    data: ContributorCreate,
    contributor_email: str,
    current_user: User = Depends(get_current_user)
):
    """Invite a contributor to add memories"""
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    # Find contributor user
    contributor_user = await db.users.find_one({"email": contributor_email})
    if not contributor_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    
    contributor = await atlas_service.add_contributor(
        memorial_id, 
        contributor_user['id'],
        data.relationship_type
    )
    return contributor

@api_router.get("/memorials/{memorial_id}/contributors", response_model=List[MemoryContributor])
async def get_contributors(memorial_id: str, current_user: User = Depends(get_current_user)):
    """Get all contributors for a profile"""
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    contributors = await atlas_service.get_contributors(memorial_id)
    return contributors

class ContributorStatusUpdate(BaseModel):
    status: str  # approved, rejected

@api_router.put("/memorials/{memorial_id}/contributors/{contributor_id}")
async def update_contributor_status(
    memorial_id: str,
    contributor_id: str,
    data: ContributorStatusUpdate,
    current_user: User = Depends(get_current_user)
):
    """Approve or reject a contributor"""
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    
    await atlas_service.update_contributor_status(contributor_id, data.status)
    return {"message": f"Contributor {data.status}"}

# ===== LEGACY ATLAS AI ENDPOINTS (kept for compatibility) =====

class AtlasChatRequest(BaseModel):
    message: str

class AtlasChatResponse(BaseModel):
    message: str
    emotional_state: EmotionalState
    referenced_memories: List[Dict]
    confidence_note: Optional[str] = None

@api_router.post("/atlas/chat", response_model=AtlasChatResponse)
async def atlas_chat(request: AtlasChatRequest, current_user: User = Depends(get_current_user)):
    """Chat with Atlas AI - your personal AI assistant with memory"""
    
    emotional_state = atlas_service.detect_emotion(request.message)
    
    relevant_memories = await atlas_service.search_memories(
        user_id=current_user.id,
        query=request.message,
        top_k=5,
        min_confidence=30.0
    )
    
    await atlas_service.save_message(
        user_id=current_user.id,
        role="user",
        content=request.message,
        emotional_state=emotional_state
    )
    
    memory_context = ""
    high_conf_memories = [m for m in relevant_memories if m.confidence >= 70]
    medium_conf_memories = [m for m in relevant_memories if 40 <= m.confidence < 70]
    
    if high_conf_memories:
        memory_context += "\n\n**High Confidence Memories:**\n"
        for mem in high_conf_memories:
            memory_context += f"- {mem.content} (Confidence: {mem.confidence:.0f}%)\n"
    
    if medium_conf_memories:
        memory_context += "\n\n**Possible Memories:**\n"
        for mem in medium_conf_memories:
            memory_context += f"- {mem.content} (Confidence: {mem.confidence:.0f}%)\n"
    
    history = await atlas_service.get_conversation_history(current_user.id, limit=10)
    
    system_message = f"""You are Atlas, a friendly and empathetic AI assistant who learns about {current_user.name} over time.

**Current User State:**
- Name: {current_user.name}
- Emotional State: {emotional_state.emotion} (sentiment: {emotional_state.sentiment:.2f})

**What You Remember:**
{memory_context if memory_context else "No specific memories yet - this is a chance to learn more!"}

Be warm, conversational, and adapt to the user's emotional state."""
    
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"atlas_{current_user.id}",
        system_message=system_message
    )
    chat.with_model("anthropic", "claude-sonnet-4-5-20250929")
    
    try:
        ai_response = await chat.send_message(UserMessage(text=request.message))
    except Exception as e:
        logging.error(f"Atlas AI Error: {str(e)}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Atlas is temporarily unavailable")
    
    user_msg_lower = request.message.lower()
    
    if any(phrase in user_msg_lower for phrase in ['i like', 'i love', 'i enjoy', 'i prefer']):
        await atlas_service.store_memory(
            user_id=current_user.id,
            content=request.message,
            category='preference',
            emotional_weight=emotional_state.sentiment,
            confidence=60.0
        )
    elif any(phrase in user_msg_lower for phrase in ['i usually', 'i always', 'i often', 'i typically']):
        await atlas_service.store_memory(
            user_id=current_user.id,
            content=request.message,
            category='habit',
            emotional_weight=emotional_state.sentiment,
            confidence=60.0
        )
    elif any(phrase in user_msg_lower for phrase in ['my name is', 'i am', 'i work', 'i live']):
        await atlas_service.store_memory(
            user_id=current_user.id,
            content=request.message,
            category='fact',
            emotional_weight=0.0,
            confidence=80.0
        )
    
    memory_ids = [m.id for m in relevant_memories]
    await atlas_service.save_message(
        user_id=current_user.id,
        role="assistant",
        content=ai_response,
        referenced_memories=memory_ids
    )
    
    recommendations = await atlas_service.generate_recommendations(current_user.id, emotional_state)
    for rec in recommendations:
        await atlas_service.save_recommendation(rec)
    
    confidence_note = None
    if high_conf_memories:
        confidence_note = f"Referenced {len(high_conf_memories)} confident memories"
    elif medium_conf_memories:
        confidence_note = "Some memories are uncertain"
    
    memory_dicts = [{
        "content": m.content,
        "confidence": round(m.confidence, 1),
        "category": m.category
    } for m in relevant_memories[:3]]
    
    return AtlasChatResponse(
        message=ai_response,
        emotional_state=emotional_state,
        referenced_memories=memory_dicts,
        confidence_note=confidence_note
    )

@api_router.get("/atlas/memories", response_model=List[Memory])
async def get_atlas_memories(current_user: User = Depends(get_current_user)):
    """Get all memories Atlas has learned about the user"""
    memories = await atlas_service.get_user_memories(current_user.id)
    return memories

@api_router.post("/atlas/memories", response_model=Memory)
async def create_atlas_memory(memory: MemoryCreate, current_user: User = Depends(get_current_user)):
    """Manually add a memory for Atlas"""
    stored_memory = await atlas_service.store_memory(
        user_id=current_user.id,
        content=memory.content,
        category=memory.category,
        emotional_weight=memory.emotional_weight or 0.0,
        confidence=memory.confidence or 50.0
    )
    return stored_memory

@api_router.get("/atlas/history", response_model=List[AtlasMessage])
async def get_atlas_history(current_user: User = Depends(get_current_user)):
    """Get Atlas conversation history"""
    history = await atlas_service.get_conversation_history(current_user.id, limit=50)
    return history

@api_router.get("/atlas/recommendations", response_model=List[Recommendation])
async def get_recommendations(current_user: User = Depends(get_current_user)):
    """Get pending proactive recommendations"""
    recommendations = await atlas_service.get_pending_recommendations(current_user.id)
    return recommendations

class RecommendationAction(BaseModel):
    status: str

@api_router.post("/atlas/recommendations/{rec_id}/action")
async def update_recommendation(rec_id: str, action: RecommendationAction, current_user: User = Depends(get_current_user)):
    """Update recommendation status"""
    await atlas_service.update_recommendation_status(rec_id, action.status)
    return {"message": "Recommendation updated"}

@api_router.get("/atlas/permissions", response_model=UserPermissions)
async def get_permissions(current_user: User = Depends(get_current_user)):
    """Get user's privacy permissions"""
    permissions = await atlas_service.get_user_permissions(current_user.id)
    return permissions

class PermissionsUpdate(BaseModel):
    remember_preferences: Optional[bool] = None
    remember_habits: Optional[bool] = None
    remember_facts: Optional[bool] = None
    remember_emotional_contexts: Optional[bool] = None
    proactive_suggestions: Optional[bool] = None

@api_router.put("/atlas/permissions", response_model=UserPermissions)
async def update_permissions(updates: PermissionsUpdate, current_user: User = Depends(get_current_user)):
    """Update user's privacy permissions"""
    update_dict = {k: v for k, v in updates.model_dump().items() if v is not None}
    permissions = await atlas_service.update_user_permissions(current_user.id, **update_dict)
    return permissions

@api_router.delete("/atlas/memories/{memory_id}")
async def delete_memory(memory_id: str, current_user: User = Depends(get_current_user)):
    """Delete a specific memory"""
    deleted = await atlas_service.delete_memory(current_user.id, memory_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found")
    return {"message": "Memory deleted"}

@api_router.delete("/atlas/memories")
async def delete_all_memories(category: Optional[str] = None, current_user: User = Depends(get_current_user)):
    """Delete all memories (optionally by category)"""
    count = await atlas_service.delete_all_memories(current_user.id, category)
    return {"message": f"Deleted {count} memories", "count": count}

@api_router.get("/atlas/export")
async def export_data(current_user: User = Depends(get_current_user)):
    """Export all Atlas data (GDPR compliance)"""
    data = await atlas_service.export_user_data(current_user.id)
    return data

class FeedbackRequest(BaseModel):
    memory_id: str
    feedback_type: str

@api_router.post("/atlas/memories/feedback", response_model=MemoryFeedback)
async def provide_feedback(feedback: FeedbackRequest, current_user: User = Depends(get_current_user)):
    """Provide feedback on memory accuracy"""
    result = await atlas_service.provide_memory_feedback(
        current_user.id,
        feedback.memory_id,
        feedback.feedback_type
    )
    return result

@api_router.get("/atlas/memories/{memory_id}/connections", response_model=List[Memory])
async def get_memory_connections(memory_id: str, current_user: User = Depends(get_current_user)):
    """Get memories connected to a specific memory"""
    connections = await atlas_service.get_connected_memories(memory_id)
    return connections

@api_router.post("/atlas/learning/update")
async def trigger_adaptive_learning(current_user: User = Depends(get_current_user)):
    """Trigger adaptive learning update"""
    await atlas_service.adaptive_learning_update(current_user.id)
    return {"message": "Adaptive learning update completed"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
