"""
Atlas AI - Memory-Driven AI Assistant
New System: Memory Sources based personality derivation
"""

from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from textblob import TextBlob
import numpy as np
from motor.motor_asyncio import AsyncIOMotorClient
import uuid
import os
import hashlib
import json

# Use simple text hashing for embeddings (lightweight alternative)
def get_embedding(text: str) -> List[float]:
    """Get a simple embedding using text hashing (deployment-friendly)"""
    text_lower = text.lower()
    embedding = [0.0] * 384
    
    for i, char in enumerate(text_lower[:100]):
        idx = ord(char) % 384
        embedding[idx] += 1.0 / (i + 1)
    
    words = text_lower.split()
    embedding[0] = len(words) / 100.0
    embedding[1] = len(text) / 1000.0
    
    norm = np.linalg.norm(embedding)
    if norm > 0:
        embedding = [x / norm for x in embedding]
    
    return embedding


# ===== NEW MEMORY SOURCES MODELS =====

class MemorySource(BaseModel):
    """Memory source for a profile"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    memorial_id: str  # Profile ID this source belongs to
    source_type: str  # contacts, chats, media, voice, events
    title: str  # User-given title
    content: Optional[str] = None  # Text content (for chats, events)
    file_data: Optional[str] = None  # Base64 encoded file (for media, voice)
    file_type: Optional[str] = None  # mime type
    metadata: Dict[str, Any] = Field(default_factory=dict)  # Additional data
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MemorySourceCreate(BaseModel):
    memorial_id: str
    source_type: str
    title: str
    content: Optional[str] = None
    file_data: Optional[str] = None
    file_type: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)

class ExtractedMemory(BaseModel):
    """Individual memory extracted from sources"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    memorial_id: str
    source_id: str  # Reference to memory_source
    content: str
    memory_type: str  # phrase, tone, emotion, fact, event
    emotional_tag: Optional[str] = None
    confidence: float = 50.0
    embedding: Optional[List[float]] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MemoryContributor(BaseModel):
    """Memory by Proxy - Allow others to contribute"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    memorial_id: str
    contributor_user_id: str
    relationship_type: Optional[str] = None  # friend, family, colleague
    status: str = "pending"  # pending, approved, rejected
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DerivedPersonality(BaseModel):
    """Personality traits derived from memory sources"""
    model_config = ConfigDict(extra="ignore")
    memorial_id: str
    communication_style: str  # formal, casual, humorous, etc.
    common_phrases: List[str] = []
    emotional_tone: str  # warm, reserved, energetic, etc.
    topics_of_interest: List[str] = []
    relationship_closeness: str  # close, moderate, distant
    last_updated: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# ===== EXISTING MODELS (kept for compatibility) =====

class EmotionalState(BaseModel):
    """Detected emotional state from user message"""
    sentiment: float
    emotion: str
    confidence: float
    context: str

class Memory(BaseModel):
    """Legacy memory model - kept for compatibility"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    content: str
    category: str
    confidence: float = 50.0
    emotional_weight: float = 0.0
    repetition_count: int = 1
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_accessed: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    embedding: Optional[List[float]] = None

class AtlasMessage(BaseModel):
    """Atlas AI conversation message"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    role: str
    content: str
    emotional_state: Optional[EmotionalState] = None
    referenced_memories: List[str] = []
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Recommendation(BaseModel):
    """Proactive recommendation from Atlas"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    type: str
    content: str
    confidence: float
    based_on_memories: List[str]
    status: str = "pending"
    trigger_time: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserPermissions(BaseModel):
    """User privacy settings and permissions"""
    model_config = ConfigDict(extra="ignore")
    user_id: str
    remember_preferences: bool = True
    remember_habits: bool = True
    remember_facts: bool = True
    remember_emotional_contexts: bool = True
    proactive_suggestions: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MemoryFeedback(BaseModel):
    """User feedback on memory accuracy"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    memory_id: str
    feedback_type: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MemoryConnection(BaseModel):
    """Connection between related memories"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    memory_id_1: str
    memory_id_2: str
    similarity_score: float
    connection_type: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MemoryCreate(BaseModel):
    content: str
    category: str
    confidence: Optional[float] = 50.0
    emotional_weight: Optional[float] = 0.0


class AtlasService:
    """Service for Atlas AI functionality with Memory Sources"""
    
    def __init__(self, db):
        self.db = db
        # New collections for memory sources
        self.memory_sources_collection = db.memory_sources
        self.extracted_memories_collection = db.extracted_memories
        self.contributors_collection = db.memory_contributors
        self.derived_personality_collection = db.derived_personalities
        
        # Legacy collections
        self.memories_collection = db.atlas_memories
        self.messages_collection = db.atlas_messages
        self.recommendations_collection = db.atlas_recommendations
        self.permissions_collection = db.atlas_permissions
        self.feedback_collection = db.atlas_feedback
        self.connections_collection = db.atlas_connections
    
    # ===== MEMORY SOURCES METHODS =====
    
    async def add_memory_source(self, user_id: str, data: MemorySourceCreate) -> MemorySource:
        """Add a new memory source (contacts, chats, media, voice, events)"""
        source = MemorySource(
            user_id=user_id,
            memorial_id=data.memorial_id,
            source_type=data.source_type,
            title=data.title,
            content=data.content,
            file_data=data.file_data,
            file_type=data.file_type,
            metadata=data.metadata
        )
        
        source_dict = source.model_dump()
        source_dict['created_at'] = source_dict['created_at'].isoformat()
        source_dict['updated_at'] = source_dict['updated_at'].isoformat()
        
        await self.memory_sources_collection.insert_one(source_dict)
        
        # Auto-analyze and extract memories from this source
        await self.analyze_memory_source(source)
        
        return source
    
    async def get_memory_sources(self, memorial_id: str) -> List[MemorySource]:
        """Get all memory sources for a profile"""
        sources_data = await self.memory_sources_collection.find(
            {"memorial_id": memorial_id},
            {"_id": 0}
        ).to_list(100)
        
        sources = []
        for data in sources_data:
            if isinstance(data.get('created_at'), str):
                data['created_at'] = datetime.fromisoformat(data['created_at'])
            if isinstance(data.get('updated_at'), str):
                data['updated_at'] = datetime.fromisoformat(data['updated_at'])
            sources.append(MemorySource(**data))
        
        return sources
    
    async def delete_memory_source(self, source_id: str, user_id: str) -> bool:
        """Delete a memory source and its extracted memories"""
        result = await self.memory_sources_collection.delete_one({
            "id": source_id,
            "user_id": user_id
        })
        
        # Also delete extracted memories from this source
        await self.extracted_memories_collection.delete_many({"source_id": source_id})
        
        return result.deleted_count > 0
    
    async def analyze_memory_source(self, source: MemorySource):
        """Analyze a memory source and extract personality-relevant memories"""
        extracted_memories = []
        
        if source.content:
            # Analyze text content (chats, events, contacts)
            memories = await self._analyze_text_content(source)
            extracted_memories.extend(memories)
        
        # Store extracted memories
        for memory in extracted_memories:
            memory_dict = memory.model_dump()
            memory_dict['created_at'] = memory_dict['created_at'].isoformat()
            await self.extracted_memories_collection.insert_one(memory_dict)
        
        # Update derived personality
        await self.update_derived_personality(source.memorial_id)
    
    async def _analyze_text_content(self, source: MemorySource) -> List[ExtractedMemory]:
        """Extract memories from text content using NLP analysis"""
        if not source.content:
            return []
        
        memories = []
        content = source.content
        
        # Analyze sentiment and emotion
        blob = TextBlob(content)
        sentiment = blob.sentiment.polarity
        
        # Detect communication style
        style_indicators = {
            'formal': ['dear', 'sincerely', 'regards', 'kindly', 'please find'],
            'casual': ['hey', 'lol', 'haha', 'gonna', 'wanna', 'btw', 'omg'],
            'humorous': ['haha', 'lol', 'lmao', 'joke', 'funny', 'kidding'],
            'emotional': ['love', 'miss', 'feel', 'heart', 'care', 'always']
        }
        
        content_lower = content.lower()
        detected_style = 'neutral'
        max_matches = 0
        
        for style, indicators in style_indicators.items():
            matches = sum(1 for ind in indicators if ind in content_lower)
            if matches > max_matches:
                max_matches = matches
                detected_style = style
        
        # Extract style as memory
        if detected_style != 'neutral':
            memories.append(ExtractedMemory(
                user_id=source.user_id,
                memorial_id=source.memorial_id,
                source_id=source.id,
                content=f"Communication style: {detected_style}",
                memory_type="tone",
                emotional_tag=detected_style,
                confidence=min(100, 50 + max_matches * 10),
                embedding=get_embedding(f"style {detected_style}")
            ))
        
        # Extract common phrases (sentences that appear meaningful)
        sentences = content.split('.')
        for sentence in sentences[:20]:  # Analyze first 20 sentences
            sentence = sentence.strip()
            if len(sentence) > 10 and len(sentence) < 200:
                # Check if it's a meaningful phrase
                words = sentence.split()
                if len(words) >= 3:
                    memories.append(ExtractedMemory(
                        user_id=source.user_id,
                        memorial_id=source.memorial_id,
                        source_id=source.id,
                        content=sentence,
                        memory_type="phrase",
                        emotional_tag="positive" if sentiment > 0.1 else ("negative" if sentiment < -0.1 else "neutral"),
                        confidence=50.0,
                        embedding=get_embedding(sentence)
                    ))
        
        # Detect emotional patterns
        emotion_keywords = {
            'happy': ['happy', 'joy', 'excited', 'wonderful', 'great', 'love'],
            'caring': ['care', 'worry', 'hope', 'wish', 'thinking of'],
            'nostalgic': ['remember', 'miss', 'used to', 'back then', 'those days'],
            'supportive': ['proud', 'believe', 'support', 'always here', 'count on']
        }
        
        for emotion, keywords in emotion_keywords.items():
            if any(kw in content_lower for kw in keywords):
                memories.append(ExtractedMemory(
                    user_id=source.user_id,
                    memorial_id=source.memorial_id,
                    source_id=source.id,
                    content=f"Emotional pattern: {emotion}",
                    memory_type="emotion",
                    emotional_tag=emotion,
                    confidence=60.0,
                    embedding=get_embedding(f"emotion {emotion}")
                ))
        
        return memories
    
    async def get_extracted_memories(self, memorial_id: str) -> List[ExtractedMemory]:
        """Get all extracted memories for a profile"""
        memories_data = await self.extracted_memories_collection.find(
            {"memorial_id": memorial_id},
            {"_id": 0}
        ).to_list(500)
        
        memories = []
        for data in memories_data:
            if isinstance(data.get('created_at'), str):
                data['created_at'] = datetime.fromisoformat(data['created_at'])
            memories.append(ExtractedMemory(**data))
        
        return memories
    
    async def update_derived_personality(self, memorial_id: str):
        """Update the derived personality based on all memory sources"""
        memories = await self.get_extracted_memories(memorial_id)
        
        if not memories:
            return
        
        # Analyze all memories to derive personality
        styles = []
        phrases = []
        emotions = []
        
        for mem in memories:
            if mem.memory_type == "tone":
                styles.append(mem.emotional_tag)
            elif mem.memory_type == "phrase":
                phrases.append(mem.content)
            elif mem.memory_type == "emotion":
                emotions.append(mem.emotional_tag)
        
        # Determine dominant communication style
        style_counts = {}
        for s in styles:
            style_counts[s] = style_counts.get(s, 0) + 1
        
        dominant_style = max(style_counts, key=style_counts.get) if style_counts else "conversational"
        
        # Determine emotional tone
        emotion_counts = {}
        for e in emotions:
            emotion_counts[e] = emotion_counts.get(e, 0) + 1
        
        dominant_emotion = max(emotion_counts, key=emotion_counts.get) if emotion_counts else "warm"
        
        # Create or update derived personality
        personality = DerivedPersonality(
            memorial_id=memorial_id,
            communication_style=dominant_style,
            common_phrases=phrases[:10],  # Top 10 phrases
            emotional_tone=dominant_emotion,
            topics_of_interest=[],  # Can be expanded later
            relationship_closeness="close" if len(memories) > 20 else ("moderate" if len(memories) > 5 else "building")
        )
        
        personality_dict = personality.model_dump()
        personality_dict['last_updated'] = personality_dict['last_updated'].isoformat()
        
        # Upsert
        await self.derived_personality_collection.update_one(
            {"memorial_id": memorial_id},
            {"$set": personality_dict},
            upsert=True
        )
    
    async def get_derived_personality(self, memorial_id: str) -> Optional[DerivedPersonality]:
        """Get derived personality for a profile"""
        data = await self.derived_personality_collection.find_one(
            {"memorial_id": memorial_id},
            {"_id": 0}
        )
        
        if not data:
            return None
        
        if isinstance(data.get('last_updated'), str):
            data['last_updated'] = datetime.fromisoformat(data['last_updated'])
        
        return DerivedPersonality(**data)
    
    async def get_relevant_memories_for_chat(self, memorial_id: str, user_message: str, limit: int = 10) -> List[ExtractedMemory]:
        """Get relevant memories for generating a response"""
        query_embedding = get_embedding(user_message)
        
        memories_data = await self.extracted_memories_collection.find(
            {"memorial_id": memorial_id},
            {"_id": 0}
        ).to_list(500)
        
        # Score memories by relevance
        scored_memories = []
        for data in memories_data:
            if data.get('embedding'):
                similarity = np.dot(query_embedding, data['embedding']) / (
                    np.linalg.norm(query_embedding) * np.linalg.norm(data['embedding']) + 0.0001
                )
                scored_memories.append((similarity, data))
        
        # Sort by similarity
        scored_memories.sort(reverse=True, key=lambda x: x[0])
        
        # Return top memories
        result = []
        for _, data in scored_memories[:limit]:
            if isinstance(data.get('created_at'), str):
                data['created_at'] = datetime.fromisoformat(data['created_at'])
            result.append(ExtractedMemory(**data))
        
        return result
    
    # ===== MEMORY CONTRIBUTORS (Proxy) =====
    
    async def add_contributor(self, memorial_id: str, contributor_user_id: str, 
                             relationship_type: Optional[str] = None) -> MemoryContributor:
        """Add a contributor for memory by proxy"""
        contributor = MemoryContributor(
            memorial_id=memorial_id,
            contributor_user_id=contributor_user_id,
            relationship_type=relationship_type
        )
        
        contributor_dict = contributor.model_dump()
        contributor_dict['created_at'] = contributor_dict['created_at'].isoformat()
        
        await self.contributors_collection.insert_one(contributor_dict)
        return contributor
    
    async def get_contributors(self, memorial_id: str) -> List[MemoryContributor]:
        """Get all contributors for a profile"""
        data_list = await self.contributors_collection.find(
            {"memorial_id": memorial_id},
            {"_id": 0}
        ).to_list(50)
        
        contributors = []
        for data in data_list:
            if isinstance(data.get('created_at'), str):
                data['created_at'] = datetime.fromisoformat(data['created_at'])
            contributors.append(MemoryContributor(**data))
        
        return contributors
    
    async def update_contributor_status(self, contributor_id: str, status: str):
        """Update contributor status (approve/reject)"""
        await self.contributors_collection.update_one(
            {"id": contributor_id},
            {"$set": {"status": status}}
        )
    
    # ===== EMOTION DETECTION =====
    
    def detect_emotion(self, text: str) -> EmotionalState:
        """Detect emotional state from text using sentiment analysis"""
        blob = TextBlob(text)
        sentiment = blob.sentiment.polarity
        
        text_lower = text.lower()
        
        emotions_keywords = {
            'tired': ['tired', 'exhausted', 'sleepy', 'worn out', 'drained'],
            'stressed': ['stressed', 'overwhelmed', 'anxious', 'worried', 'pressure'],
            'happy': ['happy', 'great', 'wonderful', 'excited', 'amazing', 'love'],
            'sad': ['sad', 'down', 'depressed', 'upset', 'hurt', 'crying', 'miss'],
            'angry': ['angry', 'mad', 'furious', 'annoyed', 'frustrated'],
            'nostalgic': ['remember', 'miss', 'memories', 'used to', 'back when'],
            'grateful': ['thank', 'grateful', 'appreciate', 'blessed'],
        }
        
        detected_emotion = 'neutral'
        max_matches = 0
        
        for emotion, keywords in emotions_keywords.items():
            matches = sum(1 for keyword in keywords if keyword in text_lower)
            if matches > max_matches:
                max_matches = matches
                detected_emotion = emotion
        
        if detected_emotion == 'neutral':
            if sentiment > 0.3:
                detected_emotion = 'happy'
            elif sentiment < -0.3:
                detected_emotion = 'sad'
        
        confidence = min(100, 50 + abs(sentiment) * 50 + max_matches * 10)
        
        return EmotionalState(
            sentiment=sentiment,
            emotion=detected_emotion,
            confidence=confidence,
            context=f"Detected {detected_emotion} state based on language patterns"
        )
    
    # ===== LEGACY METHODS (kept for compatibility) =====
    
    def calculate_confidence_decay(self, memory: Memory) -> float:
        """Calculate confidence decay based on time and access patterns"""
        days_since_created = (datetime.now(timezone.utc) - memory.created_at).days
        days_since_accessed = (datetime.now(timezone.utc) - memory.last_accessed).days
        
        time_decay = max(0, 10 - (days_since_accessed * 0.5))
        repetition_boost = min(20, memory.repetition_count * 5)
        emotional_boost = abs(memory.emotional_weight) * 10
        
        new_confidence = memory.confidence - time_decay + repetition_boost + emotional_boost
        return max(0, min(100, new_confidence))
    
    async def store_memory(self, user_id: str, content: str, category: str, 
                          emotional_weight: float = 0.0, confidence: float = 50.0) -> Memory:
        """Store a new memory (legacy method)"""
        embedding = get_embedding(content)
        
        existing_memories = await self.memories_collection.find(
            {"user_id": user_id, "category": category},
            {"_id": 0}
        ).to_list(100)
        
        for mem_data in existing_memories:
            if mem_data.get('embedding'):
                similarity = np.dot(embedding, mem_data['embedding']) / (
                    np.linalg.norm(embedding) * np.linalg.norm(mem_data['embedding']) + 0.0001
                )
                
                if similarity > 0.85:
                    mem_data['repetition_count'] += 1
                    mem_data['confidence'] = min(100, mem_data['confidence'] + 10)
                    mem_data['last_accessed'] = datetime.now(timezone.utc).isoformat()
                    mem_data['emotional_weight'] = (mem_data['emotional_weight'] + emotional_weight) / 2
                    
                    await self.memories_collection.update_one(
                        {"id": mem_data['id']},
                        {"$set": mem_data}
                    )
                    
                    if isinstance(mem_data.get('created_at'), str):
                        mem_data['created_at'] = datetime.fromisoformat(mem_data['created_at'])
                    if isinstance(mem_data.get('last_accessed'), str):
                        mem_data['last_accessed'] = datetime.fromisoformat(mem_data['last_accessed'])
                    
                    return Memory(**mem_data)
        
        memory = Memory(
            user_id=user_id,
            content=content,
            category=category,
            confidence=confidence,
            emotional_weight=emotional_weight,
            embedding=embedding
        )
        
        memory_dict = memory.model_dump()
        memory_dict['created_at'] = memory_dict['created_at'].isoformat()
        memory_dict['last_accessed'] = memory_dict['last_accessed'].isoformat()
        
        await self.memories_collection.insert_one(memory_dict)
        
        return memory
    
    async def search_memories(self, user_id: str, query: str, top_k: int = 5, 
                             min_confidence: float = 30.0) -> List[Memory]:
        """Search memories using semantic similarity"""
        query_embedding = get_embedding(query)
        
        memories_data = await self.memories_collection.find(
            {"user_id": user_id},
            {"_id": 0}
        ).to_list(1000)
        
        memory_scores = []
        for mem_data in memories_data:
            if mem_data.get('embedding'):
                if isinstance(mem_data.get('created_at'), str):
                    mem_data['created_at'] = datetime.fromisoformat(mem_data['created_at'])
                if isinstance(mem_data.get('last_accessed'), str):
                    mem_data['last_accessed'] = datetime.fromisoformat(mem_data['last_accessed'])
                
                temp_memory = Memory(**mem_data)
                current_confidence = self.calculate_confidence_decay(temp_memory)
                
                if current_confidence >= min_confidence:
                    similarity = np.dot(query_embedding, mem_data['embedding']) / (
                        np.linalg.norm(query_embedding) * np.linalg.norm(mem_data['embedding']) + 0.0001
                    )
                    
                    score = similarity * 0.7 + (current_confidence / 100) * 0.3
                    memory_scores.append((score, mem_data))
        
        memory_scores.sort(reverse=True, key=lambda x: x[0])
        
        result_memories = []
        for _, mem_data in memory_scores[:top_k]:
            await self.memories_collection.update_one(
                {"id": mem_data['id']},
                {"$set": {"last_accessed": datetime.now(timezone.utc).isoformat()}}
            )
            result_memories.append(Memory(**mem_data))
        
        return result_memories
    
    async def get_user_memories(self, user_id: str, category: Optional[str] = None) -> List[Memory]:
        """Get all memories for a user"""
        query = {"user_id": user_id}
        if category:
            query["category"] = category
        
        memories_data = await self.memories_collection.find(query, {"_id": 0}).to_list(1000)
        
        memories = []
        for mem_data in memories_data:
            if isinstance(mem_data.get('created_at'), str):
                mem_data['created_at'] = datetime.fromisoformat(mem_data['created_at'])
            if isinstance(mem_data.get('last_accessed'), str):
                mem_data['last_accessed'] = datetime.fromisoformat(mem_data['last_accessed'])
            
            memory = Memory(**mem_data)
            memory.confidence = self.calculate_confidence_decay(memory)
            memories.append(memory)
        
        return sorted(memories, key=lambda m: m.confidence, reverse=True)
    
    async def save_message(self, user_id: str, role: str, content: str,
                          emotional_state: Optional[EmotionalState] = None,
                          referenced_memories: List[str] = []) -> AtlasMessage:
        """Save a conversation message"""
        message = AtlasMessage(
            user_id=user_id,
            role=role,
            content=content,
            emotional_state=emotional_state,
            referenced_memories=referenced_memories
        )
        
        message_dict = message.model_dump()
        message_dict['timestamp'] = message_dict['timestamp'].isoformat()
        
        await self.messages_collection.insert_one(message_dict)
        
        return message
    
    async def get_conversation_history(self, user_id: str, limit: int = 20) -> List[AtlasMessage]:
        """Get recent conversation history"""
        messages_data = await self.messages_collection.find(
            {"user_id": user_id},
            {"_id": 0}
        ).sort("timestamp", -1).limit(limit).to_list(limit)
        
        messages_data.reverse()
        
        messages = []
        for msg_data in messages_data:
            if isinstance(msg_data.get('timestamp'), str):
                msg_data['timestamp'] = datetime.fromisoformat(msg_data['timestamp'])
            messages.append(AtlasMessage(**msg_data))
        
        return messages
    
    async def generate_recommendations(self, user_id: str, emotional_state: EmotionalState) -> List[Recommendation]:
        """Generate proactive recommendations"""
        permissions = await self.get_user_permissions(user_id)
        if not permissions.proactive_suggestions:
            return []
        
        all_memories = await self.get_user_memories(user_id)
        high_conf_memories = [m for m in all_memories if m.confidence >= 70]
        
        if not high_conf_memories:
            return []
        
        recommendations = []
        
        habits = [m for m in high_conf_memories if m.category == 'habit']
        for habit in habits[:2]:
            if 'gym' in habit.content.lower() or 'exercise' in habit.content.lower():
                if emotional_state.emotion != 'tired':
                    rec = Recommendation(
                        user_id=user_id,
                        type='reminder',
                        content=f"Based on what I know about your habits: {habit.content}",
                        confidence=habit.confidence,
                        based_on_memories=[habit.id]
                    )
                    recommendations.append(rec)
        
        return recommendations
    
    async def save_recommendation(self, recommendation: Recommendation) -> Recommendation:
        """Save a recommendation"""
        rec_dict = recommendation.model_dump()
        rec_dict['created_at'] = rec_dict['created_at'].isoformat()
        if rec_dict.get('trigger_time'):
            rec_dict['trigger_time'] = rec_dict['trigger_time'].isoformat()
        
        await self.recommendations_collection.insert_one(rec_dict)
        return recommendation
    
    async def get_pending_recommendations(self, user_id: str) -> List[Recommendation]:
        """Get pending recommendations"""
        recs_data = await self.recommendations_collection.find(
            {"user_id": user_id, "status": "pending"},
            {"_id": 0}
        ).to_list(10)
        
        recommendations = []
        for rec_data in recs_data:
            if isinstance(rec_data.get('created_at'), str):
                rec_data['created_at'] = datetime.fromisoformat(rec_data['created_at'])
            if rec_data.get('trigger_time') and isinstance(rec_data['trigger_time'], str):
                rec_data['trigger_time'] = datetime.fromisoformat(rec_data['trigger_time'])
            recommendations.append(Recommendation(**rec_data))
        
        return recommendations
    
    async def update_recommendation_status(self, rec_id: str, status: str):
        """Update recommendation status"""
        await self.recommendations_collection.update_one(
            {"id": rec_id},
            {"$set": {"status": status}}
        )
    
    async def get_user_permissions(self, user_id: str) -> UserPermissions:
        """Get user's privacy permissions"""
        perms_data = await self.permissions_collection.find_one(
            {"user_id": user_id},
            {"_id": 0}
        )
        
        if not perms_data:
            perms = UserPermissions(user_id=user_id)
            perms_dict = perms.model_dump()
            perms_dict['created_at'] = perms_dict['created_at'].isoformat()
            perms_dict['updated_at'] = perms_dict['updated_at'].isoformat()
            await self.permissions_collection.insert_one(perms_dict)
            return perms
        
        if isinstance(perms_data.get('created_at'), str):
            perms_data['created_at'] = datetime.fromisoformat(perms_data['created_at'])
        if isinstance(perms_data.get('updated_at'), str):
            perms_data['updated_at'] = datetime.fromisoformat(perms_data['updated_at'])
        
        return UserPermissions(**perms_data)
    
    async def update_user_permissions(self, user_id: str, **permissions) -> UserPermissions:
        """Update user's privacy permissions"""
        await self.permissions_collection.update_one(
            {"user_id": user_id},
            {
                "$set": {
                    **permissions,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            },
            upsert=True
        )
        
        return await self.get_user_permissions(user_id)
    
    async def delete_memory(self, user_id: str, memory_id: str) -> bool:
        """Delete a specific memory"""
        result = await self.memories_collection.delete_one({
            "id": memory_id,
            "user_id": user_id
        })
        return result.deleted_count > 0
    
    async def delete_all_memories(self, user_id: str, category: Optional[str] = None) -> int:
        """Delete all memories for a user"""
        query = {"user_id": user_id}
        if category:
            query["category"] = category
        
        result = await self.memories_collection.delete_many(query)
        return result.deleted_count
    
    async def export_user_data(self, user_id: str) -> Dict:
        """Export all user data"""
        memories = await self.get_user_memories(user_id)
        messages = await self.get_conversation_history(user_id, limit=1000)
        permissions = await self.get_user_permissions(user_id)
        
        return {
            "user_id": user_id,
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "memories": [m.model_dump() for m in memories],
            "conversation_history": [msg.model_dump() for msg in messages],
            "permissions": permissions.model_dump()
        }
    
    async def provide_memory_feedback(self, user_id: str, memory_id: str, feedback_type: str):
        """User provides feedback on memory accuracy"""
        feedback = MemoryFeedback(
            user_id=user_id,
            memory_id=memory_id,
            feedback_type=feedback_type
        )
        
        feedback_dict = feedback.model_dump()
        feedback_dict['created_at'] = feedback_dict['created_at'].isoformat()
        await self.feedback_collection.insert_one(feedback_dict)
        
        memory_data = await self.memories_collection.find_one(
            {"id": memory_id, "user_id": user_id},
            {"_id": 0}
        )
        
        if memory_data:
            current_confidence = memory_data['confidence']
            
            if feedback_type == 'accurate':
                new_confidence = min(100, current_confidence + 15)
            elif feedback_type == 'inaccurate':
                new_confidence = max(0, current_confidence - 25)
            elif feedback_type == 'outdated':
                new_confidence = max(0, current_confidence - 10)
            else:
                new_confidence = current_confidence
            
            await self.memories_collection.update_one(
                {"id": memory_id},
                {"$set": {"confidence": new_confidence}}
            )
        
        return feedback
    
    async def discover_memory_connections(self, user_id: str, new_memory_id: str):
        """Discover connections between memories"""
        new_memory = await self.memories_collection.find_one(
            {"id": new_memory_id, "user_id": user_id},
            {"_id": 0}
        )
        
        if not new_memory or not new_memory.get('embedding'):
            return []
        
        all_memories = await self.memories_collection.find(
            {"user_id": user_id, "id": {"$ne": new_memory_id}},
            {"_id": 0}
        ).to_list(1000)
        
        connections = []
        for mem in all_memories:
            if mem.get('embedding'):
                similarity = np.dot(new_memory['embedding'], mem['embedding']) / (
                    np.linalg.norm(new_memory['embedding']) * np.linalg.norm(mem['embedding']) + 0.0001
                )
                
                if similarity > 0.75:
                    connection_type = 'related'
                    
                    if new_memory['category'] == mem['category'] and similarity > 0.9:
                        connection_type = 'updates'
                    
                    connection = MemoryConnection(
                        user_id=user_id,
                        memory_id_1=new_memory_id,
                        memory_id_2=mem['id'],
                        similarity_score=float(similarity),
                        connection_type=connection_type
                    )
                    
                    conn_dict = connection.model_dump()
                    conn_dict['created_at'] = conn_dict['created_at'].isoformat()
                    await self.connections_collection.insert_one(conn_dict)
                    connections.append(connection)
        
        return connections
    
    async def get_connected_memories(self, memory_id: str) -> List[Memory]:
        """Get memories connected to a given memory"""
        connections = await self.connections_collection.find(
            {"$or": [{"memory_id_1": memory_id}, {"memory_id_2": memory_id}]},
            {"_id": 0}
        ).to_list(100)
        
        connected_memory_ids = []
        for conn in connections:
            if conn['memory_id_1'] == memory_id:
                connected_memory_ids.append(conn['memory_id_2'])
            else:
                connected_memory_ids.append(conn['memory_id_1'])
        
        memories_data = await self.memories_collection.find(
            {"id": {"$in": connected_memory_ids}},
            {"_id": 0}
        ).to_list(100)
        
        memories = []
        for mem_data in memories_data:
            if isinstance(mem_data.get('created_at'), str):
                mem_data['created_at'] = datetime.fromisoformat(mem_data['created_at'])
            if isinstance(mem_data.get('last_accessed'), str):
                mem_data['last_accessed'] = datetime.fromisoformat(mem_data['last_accessed'])
            memories.append(Memory(**mem_data))
        
        return memories
    
    async def adaptive_learning_update(self, user_id: str):
        """Update confidence scores based on interaction patterns"""
        memories = await self.get_user_memories(user_id)
        
        for memory in memories:
            feedback_count = await self.feedback_collection.count_documents({
                "memory_id": memory.id,
                "feedback_type": "accurate"
            })
            
            connection_count = await self.connections_collection.count_documents({
                "$or": [{"memory_id_1": memory.id}, {"memory_id_2": memory.id}]
            })
            
            adaptive_boost = min(20, feedback_count * 5 + connection_count * 2)
            new_confidence = min(100, memory.confidence + adaptive_boost)
            
            if new_confidence != memory.confidence:
                await self.memories_collection.update_one(
                    {"id": memory.id},
                    {"$set": {"confidence": new_confidence}}
                )
