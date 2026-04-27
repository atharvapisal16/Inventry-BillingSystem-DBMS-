import requests
import threading
import time
import sys

def run_test(strategy='pessimistic', num_requests=15):
    url = f"http://localhost:5000/api/invoices?strategy={strategy}"
    # Assuming product 1 and customer 1 exist
    payload = {"customer_id": 1, "items": [{"product_id": 1, "quantity": 1}]}
    
    results = []
    
    def attempt():
        try:
            r = requests.post(url, json=payload, timeout=10)
            results.append((r.status_code, r.json()))
        except Exception as e:
            results.append((500, str(e)))

    print(f"\n--- Starting Concurrency Test ({strategy}) ---")
    print(f"Firing {num_requests} simultaneous requests...")
    
    threads = []
    for i in range(num_requests):
        t = threading.Thread(target=attempt)
        threads.append(t)
        t.start()

    for t in threads:
        t.join()

    successes = [r for r in results if r[0] == 201]
    failures = [r for r in results if r[0] != 201]

    print(f"Test Finished.")
    print(f"Total Successes: {len(successes)}")
    print(f"Total Failures: {len(failures)}")
    
    if len(failures) > 0:
        print(f"First error message: {failures[0][1]}")

if __name__ == "__main__":
    strategy = sys.argv[1] if len(sys.argv) > 1 else 'pessimistic'
    run_test(strategy)
