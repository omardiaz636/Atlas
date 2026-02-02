"""
Atlas AI - Advanced AI Assistant with Memory & Emotional Awareness
Phase 1 + 2: Core Chat, Memory System, and Emotional Awareness
"""

from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict
from datetime import datetime, timezone, timedelta
from textblob import TextBlob
import numpy as np
from motor.motor_asyncio import AsyncIOMotorClient
import uuid
import os
from emergentintegrations.llm.embeddings import create_embedding

# Use OpenAI embeddings via Emergent LLM Key instead of local models
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

def get_embedding(text: str) -> List[float]:
    """Get embedding using OpenAI API via Emergent LLM Key"""
    try:
        embedding = create_embedding(
            api_key=EMERGENT_LLM_KEY,
            provider="openai",
            model="text-embedding-3-small",
            text=text
        )
        return embedding
    except Exception as e:
        print(f"Embedding error: {e}")
        # Return a default zero vector if embedding fails
        return [0.0] * 1536  # text-embedding-3-small dimension

class EmotionalState(BaseModel):
    """Detected emotional state from user message"""
    sentiment: float  # -1.0 to 1.0
    emotion: str  # happy, sad, tired, stressed, excited, neutral, etc.
    confidence: float  # 0-100
    context: str  # brief description

class Memory(BaseModel):
    """Memory stored by Atlas AI"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    content: str  # The actual memory
    category: str  # fact, preference, habit, emotional_context
    confidence: float = 50.0  # 0-100
    emotional_weight: float = 0.0  # -1.0 to 1.0 (emotional significance)
    repetition_count: int = 1
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_accessed: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    embedding: Optional[List[float]] = None  # Vector embedding for semantic search

class AtlasMessage(BaseModel):
    """Atlas AI conversation message"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    role: str  # "user" or "assistant"
    content: str
    emotional_state: Optional[EmotionalState] = None
    referenced_memories: List[str] = []  # IDs of memories referenced
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Recommendation(BaseModel):
    """Proactive recommendation from Atlas"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    type: str  # reminder, suggestion, question, insight
    content: str
    confidence: float  # Must be ≥ 70% to be shown
    based_on_memories: List[str]  # Memory IDs this is based on
    status: str = "pending"  # pending, dismissed, completed, snoozed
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
    feedback_type: str  # accurate, inaccurate, outdated
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MemoryConnection(BaseModel):
    """Connection between related memories"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    memory_id_1: str
    memory_id_2: str
    similarity_score: float
    connection_type: str  # related, contradicts, updates
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MemoryCreate(BaseModel):
    content: str
    category: str
    confidence: Optional[float] = 50.0
    emotional_weight: Optional[float] = 0.0

class AtlasService:
    """Service for Atlas AI functionality"""
    
    def __init__(self, db):
        self.db = db
        self.memories_collection = db.atlas_memories
        self.messages_collection = db.atlas_messages
        self.recommendations_collection = db.atlas_recommendations
        self.permissions_collection = db.atlas_permissions
        self.feedback_collection = db.atlas_feedback
        self.connections_collection = db.atlas_connections
    
    def detect_emotion(self, text: str) -> EmotionalState:
        """Detect emotional state from text using sentiment analysis"""
        blob = TextBlob(text)
        sentiment = blob.sentiment.polarity  # -1 to 1
        
        # Determine emotion based on sentiment and keywords
        text_lower = text.lower()
        
        # Keyword-based emotion detection
        emotions_keywords = {
            'tired': ['tired', 'exhausted', 'sleepy', 'worn out', 'drained'],
            'stressed': ['stressed', 'overwhelmed', 'anxious', 'worried', 'pressure'],
            'happy': ['happy', 'great', 'wonderful', 'excited', 'amazing', 'love'],
            'sad': ['sad', 'down', 'depressed', 'upset', 'hurt', 'crying'],
            'angry': ['angry', 'mad', 'furious', 'annoyed', 'frustrated'],
            'confused': ['confused', 'unsure', 'don\'t know', 'uncertain'],
        }
        
        detected_emotion = 'neutral'
        max_matches = 0
        
        for emotion, keywords in emotions_keywords.items():
            matches = sum(1 for keyword in keywords if keyword in text_lower)
            if matches > max_matches:
                max_matches = matches
                detected_emotion = emotion
        
        # Fallback to sentiment if no keywords matched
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
    
    def calculate_confidence_decay(self, memory: Memory) -> float:
        """Calculate confidence decay based on time and access patterns"""
        days_since_created = (datetime.now(timezone.utc) - memory.created_at).days
        days_since_accessed = (datetime.now(timezone.utc) - memory.last_accessed).days
        
        # Decay less if accessed recently
        time_decay = max(0, 10 - (days_since_accessed * 0.5))
        
        # Boost from repetition
        repetition_boost = min(20, memory.repetition_count * 5)
        
        # Emotional significance boosts confidence
        emotional_boost = abs(memory.emotional_weight) * 10
        
        new_confidence = memory.confidence - time_decay + repetition_boost + emotional_boost
        return max(0, min(100, new_confidence))
    
    async def store_memory(self, user_id: str, content: str, category: str, 
                          emotional_weight: float = 0.0, confidence: float = 50.0) -> Memory:
        """Store a new memory or update existing similar memory"""
        
        # Generate embedding for semantic search
        embedding = embedding_model.encode(content).tolist()
        
        # Check for similar existing memories
        existing_memories = await self.memories_collection.find(
            {"user_id": user_id, "category": category},
            {"_id": 0}
        ).to_list(100)
        
        # Find similar memory using cosine similarity
        for mem_data in existing_memories:
            if mem_data.get('embedding'):
                similarity = np.dot(embedding, mem_data['embedding']) / (
                    np.linalg.norm(embedding) * np.linalg.norm(mem_data['embedding'])
                )
                
                # If very similar (>0.85), update instead of creating new
                if similarity > 0.85:
                    # Update existing memory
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
        
        # Create new memory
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
        
        # Phase 5: Discover connections with existing memories
        await self.discover_memory_connections(user_id, memory.id)
        
        return memory
    
    async def search_memories(self, user_id: str, query: str, top_k: int = 5, 
                             min_confidence: float = 30.0) -> List[Memory]:
        """Search memories using semantic similarity"""
        query_embedding = embedding_model.encode(query).tolist()
        
        memories_data = await self.memories_collection.find(
            {"user_id": user_id},
            {"_id": 0}
        ).to_list(1000)
        
        # Calculate similarities and filter by confidence
        memory_scores = []
        for mem_data in memories_data:
            if mem_data.get('embedding'):
                # Update confidence with decay
                if isinstance(mem_data.get('created_at'), str):
                    mem_data['created_at'] = datetime.fromisoformat(mem_data['created_at'])
                if isinstance(mem_data.get('last_accessed'), str):
                    mem_data['last_accessed'] = datetime.fromisoformat(mem_data['last_accessed'])
                
                temp_memory = Memory(**mem_data)
                current_confidence = self.calculate_confidence_decay(temp_memory)
                
                if current_confidence >= min_confidence:
                    similarity = np.dot(query_embedding, mem_data['embedding']) / (
                        np.linalg.norm(query_embedding) * np.linalg.norm(mem_data['embedding'])
                    )
                    
                    # Combine similarity with confidence for final score
                    score = similarity * 0.7 + (current_confidence / 100) * 0.3
                    memory_scores.append((score, mem_data))
        
        # Sort by score and return top_k
        memory_scores.sort(reverse=True, key=lambda x: x[0])
        
        result_memories = []
        for _, mem_data in memory_scores[:top_k]:
            # Update last_accessed
            await self.memories_collection.update_one(
                {"id": mem_data['id']},
                {"$set": {"last_accessed": datetime.now(timezone.utc).isoformat()}}
            )
            result_memories.append(Memory(**mem_data))
        
        return result_memories
    
    async def get_user_memories(self, user_id: str, category: Optional[str] = None) -> List[Memory]:
        """Get all memories for a user, optionally filtered by category"""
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
            # Update confidence with decay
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
        
        messages_data.reverse()  # Oldest first
        
        messages = []
        for msg_data in messages_data:
            if isinstance(msg_data.get('timestamp'), str):
                msg_data['timestamp'] = datetime.fromisoformat(msg_data['timestamp'])
            messages.append(AtlasMessage(**msg_data))
        
        return messages

    # ===== PHASE 3: PROACTIVE RECOMMENDATIONS =====
    
    async def generate_recommendations(self, user_id: str, emotional_state: EmotionalState) -> List[Recommendation]:
        """Generate proactive recommendations based on high-confidence memories"""
        
        # Check if user has proactive suggestions enabled
        permissions = await self.get_user_permissions(user_id)
        if not permissions.proactive_suggestions:
            return []
        
        # Get high-confidence memories
        all_memories = await self.get_user_memories(user_id)
        high_conf_memories = [m for m in all_memories if m.confidence >= 70]
        
        if not high_conf_memories:
            return []
        
        recommendations = []
        
        # Generate different types of recommendations
        # 1. Habit-based reminders
        habits = [m for m in high_conf_memories if m.category == 'habit']
        for habit in habits[:2]:  # Top 2 habits
            if 'gym' in habit.content.lower() or 'exercise' in habit.content.lower():
                # Don't suggest exercise if user is tired
                if emotional_state.emotion != 'tired':
                    rec = Recommendation(
                        user_id=user_id,
                        type='reminder',
                        content=f"Based on what I know about your habits: {habit.content}. Would you like a gentle reminder?",
                        confidence=habit.confidence,
                        based_on_memories=[habit.id]
                    )
                    recommendations.append(rec)
        
        # 2. Preference-based suggestions
        preferences = [m for m in high_conf_memories if m.category == 'preference']
        for pref in preferences[:1]:  # Top 1 preference
            rec = Recommendation(
                user_id=user_id,
                type='suggestion',
                content=f"I remember you mentioned: {pref.content}. Want to explore something related?",
                confidence=pref.confidence,
                based_on_memories=[pref.id]
            )
            recommendations.append(rec)
        
        # 3. Context-aware insights
        if emotional_state.emotion == 'stressed' and len(high_conf_memories) > 3:
            rec = Recommendation(
                user_id=user_id,
                type='insight',
                content="I notice you're feeling stressed. Based on what I know about you, taking a break might help. Would you like some suggestions?",
                confidence=75.0,
                based_on_memories=[m.id for m in high_conf_memories[:3]]
            )
            recommendations.append(rec)
        
        return recommendations
    
    async def save_recommendation(self, recommendation: Recommendation) -> Recommendation:
        """Save a recommendation to database"""
        rec_dict = recommendation.model_dump()
        rec_dict['created_at'] = rec_dict['created_at'].isoformat()
        if rec_dict.get('trigger_time'):
            rec_dict['trigger_time'] = rec_dict['trigger_time'].isoformat()
        
        await self.recommendations_collection.insert_one(rec_dict)
        return recommendation
    
    async def get_pending_recommendations(self, user_id: str) -> List[Recommendation]:
        """Get pending recommendations for user"""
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
        """Update recommendation status (dismissed, completed, snoozed)"""
        await self.recommendations_collection.update_one(
            {"id": rec_id},
            {"$set": {"status": status}}
        )
    
    # ===== PHASE 4: SECURITY & PERMISSIONS =====
    
    async def get_user_permissions(self, user_id: str) -> UserPermissions:
        """Get user's privacy permissions (create default if doesn't exist)"""
        perms_data = await self.permissions_collection.find_one(
            {"user_id": user_id},
            {"_id": 0}
        )
        
        if not perms_data:
            # Create default permissions (all enabled)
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
        """Delete a specific memory (user control)"""
        result = await self.memories_collection.delete_one({
            "id": memory_id,
            "user_id": user_id
        })
        return result.deleted_count > 0
    
    async def delete_all_memories(self, user_id: str, category: Optional[str] = None) -> int:
        """Delete all memories for a user (optionally by category)"""
        query = {"user_id": user_id}
        if category:
            query["category"] = category
        
        result = await self.memories_collection.delete_many(query)
        return result.deleted_count
    
    async def export_user_data(self, user_id: str) -> Dict:
        """Export all user data (GDPR compliance)"""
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

            {"_id": 0}

    # ===== PHASE 5: ADVANCED LEARNING =====
    
    async def provide_memory_feedback(self, user_id: str, memory_id: str, feedback_type: str):
        """User provides feedback on memory accuracy (Phase 5)"""
        feedback = MemoryFeedback(
            user_id=user_id,
            memory_id=memory_id,
            feedback_type=feedback_type
        )
        
        feedback_dict = feedback.model_dump()
        feedback_dict['created_at'] = feedback_dict['created_at'].isoformat()
        await self.feedback_collection.insert_one(feedback_dict)
        
        # Update memory confidence based on feedback
        memory_data = await self.memories_collection.find_one(
            {"id": memory_id, "user_id": user_id},
            {"_id": 0}
        )
        
        if memory_data:
            current_confidence = memory_data['confidence']
            
            if feedback_type == 'accurate':
                # Boost confidence
                new_confidence = min(100, current_confidence + 15)
            elif feedback_type == 'inaccurate':
                # Penalize confidence
                new_confidence = max(0, current_confidence - 25)
            elif feedback_type == 'outdated':
                # Mark for update
                new_confidence = max(0, current_confidence - 10)
            else:
                new_confidence = current_confidence
            
            await self.memories_collection.update_one(
                {"id": memory_id},
                {"$set": {"confidence": new_confidence}}
            )
        
        return feedback
    
    async def discover_memory_connections(self, user_id: str, new_memory_id: str):
        """Discover connections between memories (cross-context learning)"""
        new_memory = await self.memories_collection.find_one(
            {"id": new_memory_id, "user_id": user_id},
            {"_id": 0}
        )
        
        if not new_memory or not new_memory.get('embedding'):
            return []
        
        # Find similar memories
        all_memories = await self.memories_collection.find(
            {"user_id": user_id, "id": {"$ne": new_memory_id}},
            {"_id": 0}
        ).to_list(1000)
        
        connections = []
        for mem in all_memories:
            if mem.get('embedding'):
                # Calculate similarity
                similarity = np.dot(new_memory['embedding'], mem['embedding']) / (
                    np.linalg.norm(new_memory['embedding']) * np.linalg.norm(mem['embedding'])
                )
                
                # Create connection if highly similar (>0.75)
                if similarity > 0.75:
                    connection_type = 'related'
                    
                    # Check if they contradict (different categories with similar content)
                    if new_memory['category'] != mem['category']:
                        connection_type = 'related'
                    
                    # Check if it's an update (same category, high similarity)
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
        
        # Fetch connected memories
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
        """Update confidence scores based on interaction patterns (adaptive learning)"""
        # Get all memories
        memories = await self.get_user_memories(user_id)
        
        for memory in memories:
            # Get feedback count for this memory
            feedback_count = await self.feedback_collection.count_documents({
                "memory_id": memory.id,
                "feedback_type": "accurate"
            })
            
            # Get connection count (how integrated this memory is)
            connection_count = await self.connections_collection.count_documents({
                "$or": [{"memory_id_1": memory.id}, {"memory_id_2": memory.id}]
            })
            
            # Adaptive boost for well-connected and validated memories
            adaptive_boost = min(20, feedback_count * 5 + connection_count * 2)
            
            # Update confidence with adaptive learning
            new_confidence = min(100, memory.confidence + adaptive_boost)
            
            if new_confidence != memory.confidence:
                await self.memories_collection.update_one(
                    {"id": memory.id},
                    {"$set": {"confidence": new_confidence}}
                )

        ).sort("timestamp", -1).limit(limit).to_list(limit)
        
        messages_data.reverse()  # Oldest first
        
        messages = []
        for msg_data in messages_data:
            if isinstance(msg_data.get('timestamp'), str):
                msg_data['timestamp'] = datetime.fromisoformat(msg_data['timestamp'])
            messages.append(AtlasMessage(**msg_data))
        
        return messages
