from types import SimpleNamespace
from unittest.mock import call

from langchain_core.documents import Document


def test_embeddings_batch_text_and_preserve_vector_order(services):
    chunks = [Document(page_content=text) for text in ("first", "second", "third")]
    services.client.embeddings.create.side_effect = [
        SimpleNamespace(data=[SimpleNamespace(embedding=[1.0, 0.0]),
                              SimpleNamespace(embedding=[0.0, 1.0])]),
        SimpleNamespace(data=[SimpleNamespace(embedding=[0.5, 0.5])]),
    ]

    vectors = services.ingestion.generateEmbedding(chunks, batch_size=2)

    assert vectors == [[1.0, 0.0], [0.0, 1.0], [0.5, 0.5]]
    assert services.client.embeddings.create.call_args_list == [
        call(model="openai/te3s", input=["first", "second"], encoding_format="float"),
        call(model="openai/te3s", input=["third"], encoding_format="float"),
    ]


def test_empty_chunks_do_not_call_embedding_api(services):
    assert services.ingestion.generateEmbedding([]) == []
    services.client.embeddings.create.assert_not_called()


def test_vector_storage_keeps_heading_metadata_with_its_text_and_vector(services):
    metadata = {
        "file_id": "file-1", "repository_id": "repo-1", "path": "guide.md",
        "language": "markdown", "Heading 1": "Guide", "Heading 2": "Upload",
    }
    chunks = [Document(page_content="Upload a PDF.", metadata=metadata)]

    services.ingestion.storingVectorDb([[0.1, 0.2]], chunks)

    services.collection.upsert.assert_called_once_with(
        ids=["file-1--0"],
        embeddings=[[0.1, 0.2]],
        documents=["Upload a PDF."],
        metadatas=[metadata],
    )
