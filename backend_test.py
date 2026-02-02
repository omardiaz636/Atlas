import requests
import sys
import base64
import io
from datetime import datetime
from PIL import Image

class MemorialChatbotAPITester:
    def __init__(self, base_url="https://beloved-connect-1.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.memorial_id = None
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}" if not endpoint.startswith('http') else endpoint
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                if response.headers.get('content-type', '').startswith('application/json'):
                    return success, response.json()
                else:
                    return success, response.text
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"Response: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def create_test_image(self):
        """Create a simple test image in base64 format"""
        # Create a simple colored image
        img = Image.new('RGB', (200, 200), color='lightblue')
        # Add some visual features (a simple cross pattern)
        for i in range(200):
            img.putpixel((i, 100), (255, 0, 0))  # Red horizontal line
            img.putpixel((100, i), (0, 255, 0))  # Green vertical line
        
        # Convert to base64
        buffer = io.BytesIO()
        img.save(buffer, format='JPEG')
        img_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')
        return img_base64

    def test_root_endpoint(self):
        """Test root API endpoint"""
        success, response = self.run_test(
            "Root API Endpoint",
            "GET",
            "",
            200
        )
        return success

    def test_signup(self, email, password, name):
        """Test user signup"""
        success, response = self.run_test(
            "User Signup",
            "POST",
            "auth/signup",
            200,
            data={"email": email, "password": password, "name": name}
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            print(f"✅ User registered with ID: {self.user_id}")
            return True
        return False

    def test_login(self, email, password):
        """Test user login"""
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data={"email": email, "password": password}
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            print(f"✅ User logged in with ID: {self.user_id}")
            return True
        return False

    def test_get_me(self):
        """Test get current user endpoint"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        return success

    def test_create_memorial(self, name, relationship, description="Test memorial description"):
        """Test memorial creation"""
        photo_base64 = self.create_test_image()
        success, response = self.run_test(
            "Create Memorial",
            "POST",
            "memorials",
            200,
            data={
                "name": name,
                "relationship": relationship,
                "description": description,
                "photo_base64": photo_base64
            }
        )
        if success and 'id' in response:
            self.memorial_id = response['id']
            print(f"✅ Memorial created with ID: {self.memorial_id}")
            return True
        return False

    def test_get_memorials(self):
        """Test get all memorials for user"""
        success, response = self.run_test(
            "Get User Memorials",
            "GET",
            "memorials",
            200
        )
        if success:
            print(f"✅ Found {len(response)} memorial(s)")
        return success

    def test_get_memorial_by_id(self, memorial_id):
        """Test get specific memorial"""
        success, response = self.run_test(
            "Get Memorial by ID",
            "GET",
            f"memorials/{memorial_id}",
            200
        )
        return success

    def test_chat_with_memorial(self, memorial_id, message):
        """Test chat functionality"""
        success, response = self.run_test(
            "Chat with Memorial",
            "POST",
            "chat",
            200,
            data={"memorial_id": memorial_id, "message": message}
        )
        if success and 'message' in response:
            print(f"✅ AI Response: {response['message'][:100]}...")
            return True
        return False

    def test_get_messages(self, memorial_id):
        """Test get chat messages"""
        success, response = self.run_test(
            "Get Chat Messages",
            "GET",
            f"messages/{memorial_id}",
            200
        )
        if success:
            print(f"✅ Found {len(response)} message(s)")
        return success

    def test_delete_memorial(self, memorial_id):
        """Test memorial deletion"""
        success, response = self.run_test(
            "Delete Memorial",
            "DELETE",
            f"memorials/{memorial_id}",
            200
        )
        return success

    def test_unauthorized_access(self):
        """Test unauthorized access to protected endpoints"""
        old_token = self.token
        self.token = None
        
        success, _ = self.run_test(
            "Unauthorized Get Memorials",
            "GET",
            "memorials",
            401
        )
        
        self.token = old_token
        return success

def main():
    # Setup
    tester = MemorialChatbotAPITester()
    timestamp = datetime.now().strftime('%H%M%S')
    test_email = f"test_user_{timestamp}@example.com"
    test_password = "TestPass123!"
    test_name = f"Test User {timestamp}"

    print("🚀 Starting Memorial Chatbot API Tests...")
    print(f"Backend URL: {tester.base_url}")

    # Test 1: Root endpoint
    if not tester.test_root_endpoint():
        print("❌ Root endpoint failed - stopping tests")
        return 1

    # Test 2: User signup
    if not tester.test_signup(test_email, test_password, test_name):
        print("❌ Signup failed - stopping tests")
        return 1

    # Test 3: Get current user
    if not tester.test_get_me():
        print("❌ Get current user failed")

    # Test 4: Create memorial
    if not tester.test_create_memorial("Beloved Grandmother", "Grandmother"):
        print("❌ Memorial creation failed - stopping tests")
        return 1

    # Test 5: Get all memorials
    if not tester.test_get_memorials():
        print("❌ Get memorials failed")

    # Test 6: Get specific memorial
    if tester.memorial_id and not tester.test_get_memorial_by_id(tester.memorial_id):
        print("❌ Get memorial by ID failed")

    # Test 7: Chat functionality (with some delay for AI processing)
    if tester.memorial_id:
        print("⏳ Testing chat functionality (may take a few seconds for AI response)...")
        if not tester.test_chat_with_memorial(tester.memorial_id, "Hello, I miss you so much. How are you?"):
            print("❌ Chat functionality failed")

    # Test 8: Get messages
    if tester.memorial_id and not tester.test_get_messages(tester.memorial_id):
        print("❌ Get messages failed")

    # Test 9: Unauthorized access
    if not tester.test_unauthorized_access():
        print("❌ Unauthorized access test failed")

    # Test 10: Delete memorial
    if tester.memorial_id and not tester.test_delete_memorial(tester.memorial_id):
        print("❌ Delete memorial failed")

    # Test 11: Test login with existing user
    if not tester.test_login(test_email, test_password):
        print("❌ Login test failed")

    # Print results
    success_rate = (tester.tests_passed / tester.tests_run) * 100 if tester.tests_run > 0 else 0
    print(f"\n📊 Final Results:")
    print(f"Tests passed: {tester.tests_passed}/{tester.tests_run}")
    print(f"Success rate: {success_rate:.1f}%")
    
    if success_rate >= 80:
        print("🎉 Backend API tests mostly successful!")
        return 0
    else:
        print("⚠️ Some backend API tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())