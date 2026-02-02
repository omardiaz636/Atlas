from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
import base64
from atlas_ai import AtlasService, EmotionalState, Memory, AtlasMessage, MemoryCreate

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

class Memorial(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    relationship: str
    photo_base64: str
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MemorialCreate(BaseModel):
    name: str
    relationship: str
    photo_base64: str
    description: Optional[str] = None

class Message(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    memorial_id: str
    user_id: str
    role: str  # "user" or "assistant"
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
    return {"message": "Memorial Chatbot API"}

@api_router.post("/auth/signup", response_model=Token)
async def signup(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")
    
    # Create user
    user = User(
        email=user_data.email,
        name=user_data.name
    )
    
    user_dict = user.model_dump()
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    user_dict['password'] = hash_password(user_data.password)
    
    await db.users.insert_one(user_dict)
    
    # Create token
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

@api_router.post("/memorials", response_model=Memorial)
async def create_memorial(memorial_data: MemorialCreate, current_user: User = Depends(get_current_user)):
    memorial = Memorial(
        user_id=current_user.id,
        name=memorial_data.name,
        relationship=memorial_data.relationship,
        photo_base64=memorial_data.photo_base64,
        description=memorial_data.description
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
    
    return memorials

@api_router.get("/memorials/{memorial_id}", response_model=Memorial)
async def get_memorial(memorial_id: str, current_user: User = Depends(get_current_user)):
    memorial_data = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id}, {"_id": 0})
    if not memorial_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memorial not found")
    
    if isinstance(memorial_data.get('created_at'), str):
        memorial_data['created_at'] = datetime.fromisoformat(memorial_data['created_at'])
    
    return Memorial(**memorial_data)

@api_router.delete("/memorials/{memorial_id}")
async def delete_memorial(memorial_id: str, current_user: User = Depends(get_current_user)):
    result = await db.memorials.delete_one({"id": memorial_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memorial not found")
    
    # Delete associated messages
    await db.messages.delete_many({"memorial_id": memorial_id})
    
    return {"message": "Memorial deleted successfully"}

@api_router.post("/chat", response_model=ChatResponse)
async def chat(chat_request: ChatRequest, current_user: User = Depends(get_current_user)):
    # Get memorial
    memorial_data = await db.memorials.find_one(
        {"id": chat_request.memorial_id, "user_id": current_user.id},
        {"_id": 0}
    )
    if not memorial_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memorial not found")
    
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
    
    # Get chat history
    history = await db.messages.find(
        {"memorial_id": chat_request.memorial_id},
        {"_id": 0}
    ).sort("timestamp", 1).limit(20).to_list(20)
    
    # Initialize LLM chat
    session_id = f"memorial_{chat_request.memorial_id}"
    system_message = f"""You are channeling the spirit and personality of {memorial_data['name']}, who was the {memorial_data['relationship']} of the person you're speaking with.

Your role is to provide comfort, empathy, and a sense of connection. Speak as {memorial_data['name']} would have spoken - with warmth, love, and understanding. Share memories, offer guidance, and express the deep bond you shared.

Be emotionally present, sympathetic, and empathetic. This is a sacred space for healing and remembrance. The person you're speaking with is grieving and seeking comfort.

Description of {memorial_data['name']}: {memorial_data.get('description', 'A beloved person who brought love and light to those around them.')}

Speak naturally and authentically, as the person would have. Express emotions, share wisdom, and provide the comfort they need."""
    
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
    # Verify memorial belongs to user
    memorial = await db.memorials.find_one({"id": memorial_id, "user_id": current_user.id})
    if not memorial:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memorial not found")
    
    messages = await db.messages.find(
        {"memorial_id": memorial_id},
        {"_id": 0}
    ).sort("timestamp", 1).to_list(1000)
    
    for msg in messages:
        if isinstance(msg.get('timestamp'), str):
            msg['timestamp'] = datetime.fromisoformat(msg['timestamp'])
    
    return messages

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