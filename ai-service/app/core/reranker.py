import requests
import os
from dotenv import load_dotenv
load_dotenv()

headers = {
    "Authorization": f"Bearer {os.environ['ASU_API_KEY']}",
    "Content-Type": "application/json"
}

def rerank(question,documents,top_n=3):
    dev_url = "https://api-main.aiml.asu.edu"
    endpoint = "/query"

    url = dev_url + endpoint
    payload = {
        "endpoint": "rerank",                                            # required
        "request_source": "override_params",                             # required if using project service token
        "query": question,           # required
        "model_provider": "aws",                                         # override (uses project default if omitted)
        "model_name": "amazon_reranker",                                  # override (uses project default if omitted)
        "model_params": {                                                 # required
            "top_n": top_n,
            "documents": documents
        }
    }

    response = requests.post(url, json=payload, headers=headers, timeout=60)
    if not response.ok:
        print("ASU reranker error:", response.text)
    response.raise_for_status()
    return response.json()["response"]
