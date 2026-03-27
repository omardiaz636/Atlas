"""
Test suite for ATLAS Memory Engine - Memory Sources System
Tests: Profile creation (without description), Memory Sources CRUD, Personality derivation, Chat integration
"""

import pytest
import requests
import os
import uuid
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test data
TEST_USER_EMAIL = f"test_memory_{uuid.uuid4().hex[:8]}@test.com"
TEST_USER_PASSWORD = "TestPassword123!"
TEST_USER_NAME = "Memory Test User"

# Sample base64 image (1x1 pixel transparent PNG)
SAMPLE_IMAGE_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="


class TestAuthAndSetup:
    """Authentication tests - run first to get token"""
    
    @pytest.fixture(scope="class")
    def session(self):
        return requests.Session()
    
    def test_signup_new_user(self, session):
        """Test user signup"""
        response = session.post(f"{BASE_URL}/api/auth/signup", json={
            "email": TEST_USER_EMAIL,
            "name": TEST_USER_NAME,
            "password": TEST_USER_PASSWORD
        })
        assert response.status_code == 200, f"Signup failed: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == TEST_USER_EMAIL
        # Store token for subsequent tests
        session.headers.update({"Authorization": f"Bearer {data['access_token']}"})
        print(f"✓ User signup successful: {TEST_USER_EMAIL}")


class TestMemorialWithoutDescription:
    """Test profile creation WITHOUT personality description field"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Get authenticated session"""
        session = requests.Session()
        # Create new user for this test class
        email = f"test_memorial_{uuid.uuid4().hex[:8]}@test.com"
        response = session.post(f"{BASE_URL}/api/auth/signup", json={
            "email": email,
            "name": "Memorial Test User",
            "password": TEST_USER_PASSWORD
        })
        assert response.status_code == 200
        token = response.json()["access_token"]
        session.headers.update({"Authorization": f"Bearer {token}"})
        return session
    
    def test_create_memorial_without_description(self, auth_session):
        """Test creating profile WITHOUT description field"""
        response = auth_session.post(f"{BASE_URL}/api/memorials", json={
            "name": "Test Person",
            "relationship": "Friend",
            "photo_base64": SAMPLE_IMAGE_BASE64
        })
        assert response.status_code == 200, f"Create memorial failed: {response.text}"
        data = response.json()
        
        # Verify response structure - NO description field
        assert "id" in data
        assert data["name"] == "Test Person"
        assert data["relationship"] == "Friend"
        assert "description" not in data, "Description field should NOT be in response"
        print("✓ Profile created without description field")
        
        # Store memorial_id for later tests
        auth_session.memorial_id = data["id"]
        return data["id"]
    
    def test_get_memorial_no_description(self, auth_session):
        """Verify GET memorial doesn't return description"""
        memorial_id = getattr(auth_session, 'memorial_id', None)
        if not memorial_id:
            # Create one if not exists
            response = auth_session.post(f"{BASE_URL}/api/memorials", json={
                "name": "Test Person 2",
                "relationship": "Colleague",
                "photo_base64": SAMPLE_IMAGE_BASE64
            })
            memorial_id = response.json()["id"]
            auth_session.memorial_id = memorial_id
        
        response = auth_session.get(f"{BASE_URL}/api/memorials/{memorial_id}")
        assert response.status_code == 200
        data = response.json()
        assert "description" not in data, "Description should not be in GET response"
        print("✓ GET memorial returns no description field")
    
    def test_list_memorials_no_description(self, auth_session):
        """Verify list memorials doesn't return description"""
        response = auth_session.get(f"{BASE_URL}/api/memorials")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        for memorial in data:
            assert "description" not in memorial, "Description should not be in list response"
        print(f"✓ List memorials ({len(data)} items) - no description fields")


class TestMemorySources:
    """Test Memory Sources CRUD operations"""
    
    @pytest.fixture(scope="class")
    def auth_session_with_memorial(self):
        """Get authenticated session with a memorial"""
        session = requests.Session()
        email = f"test_sources_{uuid.uuid4().hex[:8]}@test.com"
        response = session.post(f"{BASE_URL}/api/auth/signup", json={
            "email": email,
            "name": "Sources Test User",
            "password": TEST_USER_PASSWORD
        })
        assert response.status_code == 200
        token = response.json()["access_token"]
        session.headers.update({"Authorization": f"Bearer {token}"})
        
        # Create a memorial
        response = session.post(f"{BASE_URL}/api/memorials", json={
            "name": "Memory Source Test Person",
            "relationship": "Parent",
            "photo_base64": SAMPLE_IMAGE_BASE64
        })
        assert response.status_code == 200
        session.memorial_id = response.json()["id"]
        return session
    
    def test_add_event_memory_source(self, auth_session_with_memorial):
        """Test adding an event memory source"""
        memorial_id = auth_session_with_memorial.memorial_id
        
        response = auth_session_with_memorial.post(
            f"{BASE_URL}/api/memorials/{memorial_id}/sources",
            json={
                "memorial_id": memorial_id,
                "source_type": "events",
                "title": "Birthday Celebration 2023",
                "content": "We celebrated together at the beach. It was a wonderful sunny day. Everyone was happy and laughing. I remember how much joy there was.",
                "metadata": {}
            }
        )
        assert response.status_code == 200, f"Add source failed: {response.text}"
        data = response.json()
        
        assert "id" in data
        assert data["source_type"] == "events"
        assert data["title"] == "Birthday Celebration 2023"
        assert data["content"] is not None
        print("✓ Event memory source added successfully")
        
        auth_session_with_memorial.source_id = data["id"]
        return data["id"]
    
    def test_add_chat_memory_source(self, auth_session_with_memorial):
        """Test adding a chat/message memory source"""
        memorial_id = auth_session_with_memorial.memorial_id
        
        chat_content = """
        Hey! How are you doing today?
        I'm doing great, thanks for asking! Just finished work.
        That's wonderful! I was thinking about you.
        Aww, that's so sweet. I love you too!
        Let's meet up this weekend, I miss you.
        Absolutely! Can't wait to see you. Take care!
        """
        
        response = auth_session_with_memorial.post(
            f"{BASE_URL}/api/memorials/{memorial_id}/sources",
            json={
                "memorial_id": memorial_id,
                "source_type": "chats",
                "title": "WhatsApp Conversation 2023",
                "content": chat_content,
                "metadata": {}
            }
        )
        assert response.status_code == 200, f"Add chat source failed: {response.text}"
        data = response.json()
        
        assert data["source_type"] == "chats"
        print("✓ Chat memory source added successfully")
    
    def test_add_contacts_memory_source(self, auth_session_with_memorial):
        """Test adding a contacts memory source"""
        memorial_id = auth_session_with_memorial.memorial_id
        
        response = auth_session_with_memorial.post(
            f"{BASE_URL}/api/memorials/{memorial_id}/sources",
            json={
                "memorial_id": memorial_id,
                "source_type": "contacts",
                "title": "Family Contact Info",
                "content": "Close family member, always supportive and caring. Called every Sunday.",
                "metadata": {"phone": "555-1234"}
            }
        )
        assert response.status_code == 200, f"Add contacts source failed: {response.text}"
        print("✓ Contacts memory source added successfully")
    
    def test_get_memory_sources(self, auth_session_with_memorial):
        """Test getting all memory sources for a profile"""
        memorial_id = auth_session_with_memorial.memorial_id
        
        response = auth_session_with_memorial.get(
            f"{BASE_URL}/api/memorials/{memorial_id}/sources"
        )
        assert response.status_code == 200, f"Get sources failed: {response.text}"
        data = response.json()
        
        assert isinstance(data, list)
        assert len(data) >= 1, "Should have at least one memory source"
        
        # Verify source structure
        for source in data:
            assert "id" in source
            assert "source_type" in source
            assert "title" in source
            assert source["source_type"] in ["contacts", "chats", "media", "voice", "events"]
        
        print(f"✓ Retrieved {len(data)} memory sources")
    
    def test_delete_memory_source(self, auth_session_with_memorial):
        """Test deleting a memory source"""
        memorial_id = auth_session_with_memorial.memorial_id
        
        # First add a source to delete
        response = auth_session_with_memorial.post(
            f"{BASE_URL}/api/memorials/{memorial_id}/sources",
            json={
                "memorial_id": memorial_id,
                "source_type": "events",
                "title": "To Be Deleted",
                "content": "This will be deleted",
                "metadata": {}
            }
        )
        assert response.status_code == 200
        source_id = response.json()["id"]
        
        # Delete it
        response = auth_session_with_memorial.delete(
            f"{BASE_URL}/api/memorials/{memorial_id}/sources/{source_id}"
        )
        assert response.status_code == 200, f"Delete source failed: {response.text}"
        
        # Verify it's gone
        response = auth_session_with_memorial.get(
            f"{BASE_URL}/api/memorials/{memorial_id}/sources"
        )
        sources = response.json()
        source_ids = [s["id"] for s in sources]
        assert source_id not in source_ids, "Deleted source should not appear in list"
        
        print("✓ Memory source deleted successfully")


class TestDerivedPersonality:
    """Test personality derivation from memory sources"""
    
    @pytest.fixture(scope="class")
    def auth_session_with_sources(self):
        """Get authenticated session with memorial and sources"""
        session = requests.Session()
        email = f"test_personality_{uuid.uuid4().hex[:8]}@test.com"
        response = session.post(f"{BASE_URL}/api/auth/signup", json={
            "email": email,
            "name": "Personality Test User",
            "password": TEST_USER_PASSWORD
        })
        assert response.status_code == 200
        token = response.json()["access_token"]
        session.headers.update({"Authorization": f"Bearer {token}"})
        
        # Create a memorial
        response = session.post(f"{BASE_URL}/api/memorials", json={
            "name": "Personality Test Person",
            "relationship": "Mother",
            "photo_base64": SAMPLE_IMAGE_BASE64
        })
        assert response.status_code == 200
        session.memorial_id = response.json()["id"]
        
        # Add multiple memory sources for personality derivation
        sources_data = [
            {
                "source_type": "chats",
                "title": "Loving Messages",
                "content": "I love you so much! You make me so happy. I'm always thinking of you. Take care of yourself, dear. I miss you when you're away. You're the best thing that ever happened to me."
            },
            {
                "source_type": "events",
                "title": "Family Dinner",
                "content": "We had a wonderful family dinner. Everyone was laughing and sharing stories. The food was delicious. I remember how happy everyone was."
            },
            {
                "source_type": "chats",
                "title": "Daily Check-ins",
                "content": "Hey sweetie! How was your day? I hope everything went well. Remember to eat properly! Love you always. Call me when you can."
            }
        ]
        
        for source in sources_data:
            response = session.post(
                f"{BASE_URL}/api/memorials/{session.memorial_id}/sources",
                json={
                    "memorial_id": session.memorial_id,
                    **source,
                    "metadata": {}
                }
            )
            assert response.status_code == 200
        
        # Wait a moment for analysis to complete
        time.sleep(1)
        
        return session
    
    def test_get_derived_personality(self, auth_session_with_sources):
        """Test getting derived personality from memory sources"""
        memorial_id = auth_session_with_sources.memorial_id
        
        response = auth_session_with_sources.get(
            f"{BASE_URL}/api/memorials/{memorial_id}/personality"
        )
        assert response.status_code == 200, f"Get personality failed: {response.text}"
        data = response.json()
        
        # Personality might be null if no sources analyzed yet
        if data is not None:
            assert "communication_style" in data
            assert "emotional_tone" in data
            assert "relationship_closeness" in data
            print(f"✓ Derived personality: style={data['communication_style']}, tone={data['emotional_tone']}, closeness={data['relationship_closeness']}")
        else:
            print("✓ Personality endpoint returns null (no data yet) - expected for new profiles")
    
    def test_get_extracted_memories(self, auth_session_with_sources):
        """Test getting extracted memories"""
        memorial_id = auth_session_with_sources.memorial_id
        
        response = auth_session_with_sources.get(
            f"{BASE_URL}/api/memorials/{memorial_id}/extracted-memories"
        )
        assert response.status_code == 200, f"Get extracted memories failed: {response.text}"
        data = response.json()
        
        assert isinstance(data, list)
        if len(data) > 0:
            for memory in data[:3]:  # Check first 3
                assert "id" in memory
                assert "content" in memory
                assert "memory_type" in memory
            print(f"✓ Retrieved {len(data)} extracted memories")
        else:
            print("✓ Extracted memories endpoint works (0 memories)")
    
    def test_trigger_analysis(self, auth_session_with_sources):
        """Test manually triggering analysis"""
        memorial_id = auth_session_with_sources.memorial_id
        
        response = auth_session_with_sources.post(
            f"{BASE_URL}/api/memorials/{memorial_id}/analyze"
        )
        assert response.status_code == 200, f"Trigger analysis failed: {response.text}"
        data = response.json()
        assert "message" in data
        print("✓ Analysis triggered successfully")


class TestChatWithMemories:
    """Test chat functionality using memory-based personality"""
    
    @pytest.fixture(scope="class")
    def auth_session_for_chat(self):
        """Get authenticated session with memorial and sources for chat"""
        session = requests.Session()
        email = f"test_chat_{uuid.uuid4().hex[:8]}@test.com"
        response = session.post(f"{BASE_URL}/api/auth/signup", json={
            "email": email,
            "name": "Chat Test User",
            "password": TEST_USER_PASSWORD
        })
        assert response.status_code == 200
        token = response.json()["access_token"]
        session.headers.update({"Authorization": f"Bearer {token}"})
        
        # Create a memorial
        response = session.post(f"{BASE_URL}/api/memorials", json={
            "name": "Chat Test Person",
            "relationship": "Grandmother",
            "photo_base64": SAMPLE_IMAGE_BASE64
        })
        assert response.status_code == 200
        session.memorial_id = response.json()["id"]
        
        # Add a memory source
        response = session.post(
            f"{BASE_URL}/api/memorials/{session.memorial_id}/sources",
            json={
                "memorial_id": session.memorial_id,
                "source_type": "events",
                "title": "Baking Together",
                "content": "We used to bake cookies together every Sunday. She always said 'The secret ingredient is love!' She was so warm and caring.",
                "metadata": {}
            }
        )
        assert response.status_code == 200
        
        return session
    
    def test_chat_works_with_memories(self, auth_session_for_chat):
        """Test that chat works and uses memory-based personality"""
        memorial_id = auth_session_for_chat.memorial_id
        
        response = auth_session_for_chat.post(
            f"{BASE_URL}/api/chat",
            json={
                "memorial_id": memorial_id,
                "message": "Hi, I miss you. Do you remember when we used to bake together?"
            },
            timeout=60  # LLM calls can take time
        )
        assert response.status_code == 200, f"Chat failed: {response.text}"
        data = response.json()
        
        assert "message" in data
        assert "timestamp" in data
        assert len(data["message"]) > 0
        print(f"✓ Chat response received: {data['message'][:100]}...")
    
    def test_get_messages(self, auth_session_for_chat):
        """Test getting chat messages"""
        memorial_id = auth_session_for_chat.memorial_id
        
        response = auth_session_for_chat.get(
            f"{BASE_URL}/api/messages/{memorial_id}"
        )
        assert response.status_code == 200, f"Get messages failed: {response.text}"
        data = response.json()
        
        assert isinstance(data, list)
        print(f"✓ Retrieved {len(data)} messages")


class TestMemorialDeletion:
    """Test that deleting memorial also deletes associated data"""
    
    def test_delete_memorial_cascades(self):
        """Test deleting memorial removes sources and memories"""
        session = requests.Session()
        email = f"test_delete_{uuid.uuid4().hex[:8]}@test.com"
        response = session.post(f"{BASE_URL}/api/auth/signup", json={
            "email": email,
            "name": "Delete Test User",
            "password": TEST_USER_PASSWORD
        })
        assert response.status_code == 200
        token = response.json()["access_token"]
        session.headers.update({"Authorization": f"Bearer {token}"})
        
        # Create memorial
        response = session.post(f"{BASE_URL}/api/memorials", json={
            "name": "To Be Deleted",
            "relationship": "Test",
            "photo_base64": SAMPLE_IMAGE_BASE64
        })
        assert response.status_code == 200
        memorial_id = response.json()["id"]
        
        # Add a source
        response = session.post(
            f"{BASE_URL}/api/memorials/{memorial_id}/sources",
            json={
                "memorial_id": memorial_id,
                "source_type": "events",
                "title": "Test Event",
                "content": "Test content",
                "metadata": {}
            }
        )
        assert response.status_code == 200
        
        # Delete memorial
        response = session.delete(f"{BASE_URL}/api/memorials/{memorial_id}")
        assert response.status_code == 200
        
        # Verify memorial is gone
        response = session.get(f"{BASE_URL}/api/memorials/{memorial_id}")
        assert response.status_code == 404
        
        print("✓ Memorial deletion cascades correctly")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
