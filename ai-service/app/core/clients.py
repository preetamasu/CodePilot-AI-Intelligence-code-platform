from app.core.config import *;
from supabase import create_client, Client
import chromadb
from openai import OpenAI

supabase: Client = create_client(url,key)

chroma_client = chromadb.CloudClient(
    api_key= os.getenv("CHROMA_API_KEY"),
    tenant=os.getenv("CHROMA_TENANT"),
    database= os.getenv("CHROMA_DATABASE")
)

collection = chroma_client.get_or_create_collection(name="codepilot-asu-te3s",embedding_function=None)


client = OpenAI(
    api_key=os.environ.get("ASU_API_KEY", "not-configured"),
    base_url=os.environ.get("ASU_BASE_URL", "https://api-main.aiml.asu.edu/v1"),
    timeout=90,
    max_retries=2,
)

CHAT_MODEL = os.getenv("ASU_CHAT_MODEL", "openai/gpt4o")


