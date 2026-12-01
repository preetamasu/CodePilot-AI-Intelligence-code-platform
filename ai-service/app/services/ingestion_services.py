from app.core.clients import *;
from fastapi import FastAPI,HTTPException
from pydantic import BaseModel
from langchain_text_splitters import (
    HTMLHeaderTextSplitter,
    Language,
    MarkdownHeaderTextSplitter,
    PythonCodeTextSplitter,
    RecursiveCharacterTextSplitter,
)
from langchain_core.documents import Document
import pickle
from pathlib import Path
import os
import tempfile


CACHE_DIR = (Path(tempfile.gettempdir()) / "emedding_cache"
             if os.getenv("AWS_LAMBDA_FUNCTION_NAME") else Path("emedding_cache"))
CACHE_DIR.mkdir(exist_ok=True)

app = FastAPI(title="Codepilot AI service")




def get_repo_files(repo_id:str):

    response = (
        supabase
        .table("repo_file")
        .select("id,repo_file_id,path,language,content,size_bytes")
        .eq("repo_file_id",repo_id)
        .order("path")
        .execute()
    )
    return response.data


LANGUAGE_MAPPING = {
    "java": Language.JAVA,
    "javascript": Language.JS,
    "typescript": Language.TS,
    "c": Language.C,
    "c++": Language.CPP,
    "c#": Language.CSHARP,
    "go": Language.GO,
    "kotlin": Language.KOTLIN,
    "rust": Language.RUST,
    "ruby": Language.RUBY,
    "php": Language.PHP,
    "swift": Language.SWIFT,
    "scala": Language.SCALA,
}

EXTENSION_MAPPING = {
    ".py": "python", ".pyi": "python",
    ".java": "java",
    ".js": "javascript", ".jsx": "javascript", ".mjs": "javascript", ".cjs": "javascript",
    ".ts": "typescript", ".tsx": "typescript",
    ".c": "c", ".h": "c",
    ".cpp": "c++", ".cc": "c++", ".cxx": "c++", ".hpp": "c++",
    ".cs": "c#", ".go": "go", ".kt": "kotlin", ".kts": "kotlin",
    ".rs": "rust", ".rb": "ruby", ".php": "php", ".swift": "swift", ".scala": "scala",
    ".md": "markdown", ".markdown": "markdown",
    ".html": "html", ".htm": "html",
}


def get_splitter(language: str, path: str = ""):
    lang = EXTENSION_MAPPING.get(Path(path).suffix.lower(), (language or "").lower())
    if lang == "markdown":
        return MarkdownHeaderTextSplitter(
            headers_to_split_on=[("#", "Heading 1"), ("##", "Heading 2"), ("###", "Heading 3")],
            strip_headers=False,
        )
    if lang == "html":
        return HTMLHeaderTextSplitter(
            headers_to_split_on=[("h1", "Heading 1"), ("h2", "Heading 2"), ("h3", "Heading 3")],
        )
    if lang == "python":
        return PythonCodeTextSplitter(
            chunk_size=1500, chunk_overlap=200, add_start_index=True,
        )
    if lang in LANGUAGE_MAPPING:
        return RecursiveCharacterTextSplitter.from_language(
            language=LANGUAGE_MAPPING.get(lang),
            chunk_size = 1500,
            chunk_overlap=200,
            add_start_index=True,
        )
    return RecursiveCharacterTextSplitter(
        chunk_size=1500,
        chunk_overlap=200,
        add_start_index=True,
    )

def chunking(files):
    all_documents = []
    for file in files:
        document = Document(
            page_content = file["content"],
            metadata = {
                "repository_id": file["repo_file_id"],
                "file_id": file["id"],
                "path": file["path"],
                "language": file.get("language") or "text",
            }
        )
        
        text_splitter = get_splitter(file.get("language"), file["path"])
        if isinstance(text_splitter, (MarkdownHeaderTextSplitter, HTMLHeaderTextSplitter)):
            sections = text_splitter.split_text(document.page_content)
            for section in sections:
                section.metadata.update(document.metadata)
            # Bound large sections without combining different heading groups.
            # No start_index here: HTML/Markdown extraction can change source formatting.
            size_splitter = RecursiveCharacterTextSplitter(chunk_size=1500, chunk_overlap=200)
            splitted_docs = size_splitter.split_documents(sections)
        else:
            splitted_docs = text_splitter.split_documents([document])
        all_documents.extend(splitted_docs)

    return all_documents


def generateEmbedding(chunks,batch_size=20):
    all_embeddings = []
    for index in range(0,len(chunks),batch_size):
        batch = chunks[index:index+batch_size]

        contents = [
            chunk.page_content for chunk in batch

        ]
        response = client.embeddings.create(
            model="openai/te3s",
            input=contents,
            encoding_format="float",
        )
        all_embeddings.extend(item.embedding for item in response.data)
    return all_embeddings

def save_embedding(repo_id,chunks,vectors):
    cache_file = CACHE_DIR / f"{repo_id}.pkl"

    with cache_file.open("wb+") as file:
        pickle.dump(
            {
                "chunks": chunks,
                "vectors": vectors
            },
            file
        )

    print("Saved")

def load_embedding(repo_id):
    cache_file = CACHE_DIR / f"{repo_id}.pkl"
    with cache_file.open("rb") as file:
        cached_data = pickle.load(file)

    return cached_data["chunks"],cached_data["vectors"]


def storingVectorDb(vectors,chunks):
   
    ids=[]
    embeddings=[]
    documents=[]
    metadatas=[]

    for index,(chunk,vector) in enumerate(zip(chunks,vectors)):
        ids.append(f"{chunk.metadata['file_id']}--{index}")
        embeddings.append(vector)
        documents.append(chunk.page_content)
        metadatas.append(dict(chunk.metadata))

    

    batch_size = 250

    for start in range(0, len(ids), batch_size):
        end = start + batch_size

        batch_ids = ids[start:end]
        batch_embeddings = embeddings[start:end]
        batch_documents = documents[start:end]
        batch_metadatas = metadatas[start:end]

        print("Uploading batch:", len(batch_ids))

        collection.upsert(
            ids=batch_ids,
            embeddings=batch_embeddings,
            documents=batch_documents,
            metadatas=batch_metadatas
        )

    print("Total stored:", collection.count())

def index_repository(repo_id: str):
    files = get_repo_files(repo_id)

    chunks = chunking(files)

    vectors = generateEmbedding(chunks)

    save_embedding(
        repo_id,
        chunks,
        vectors
    )

    storingVectorDb(
        
        vectors,
        chunks
    )

    return {
        "repository_id": repo_id,
        "files_processed": len(files),
        "chunks_stored": len(chunks)
    }
