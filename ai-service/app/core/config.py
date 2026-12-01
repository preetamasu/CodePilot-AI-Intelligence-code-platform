import os

from dotenv import load_dotenv

load_dotenv()

url = os.getenv("SUPABASE_URL")
key = os.getenv("SUPABASE_KEY")

api_key= os.getenv("api_key"),
tenant=os.getenv("tenet"),
database= os.getenv("database")

model_id = os.getenv("BEDROCK_MODEL")
region_name = os.getenv("BEDROCK_REGION")

