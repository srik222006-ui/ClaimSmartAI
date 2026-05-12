import requests
import time

API_URL = "http://127.0.0.1:8000/generate/"

def main():
    print("ClaimSmart API Test Client")
    print("Type 'exit' to quit.")
    
    while True:
        try:
            prompt = input("\\nYou: ")
            if prompt.strip().lower() == "exit":
                break
            if not prompt.strip():
                continue
                
            start_time = time.time()
            response = requests.post(API_URL, json={"prompt": prompt}, timeout=30)
            
            if response.status_code == 200:
                data = response.json()
                elapsed = time.time() - start_time
                print(f"\\nGemini: {data['response']}")
                print(f"\\n[Response time: {elapsed:.2f}s]")
            else:
                print(f"\\n[Error HTTP {response.status_code}]: {response.text}")
                
        except requests.exceptions.Timeout:
            print("\\n[ERROR] Request timed out after 30 seconds.")
        except Exception as e:
            print(f"\\n[ERROR] An unexpected error occurred: {e}")

if __name__ == "__main__":
    main()
