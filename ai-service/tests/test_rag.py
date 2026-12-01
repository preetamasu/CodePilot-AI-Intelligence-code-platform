from types import SimpleNamespace

from app.schemas import RetrieveRequest


def set_question_embedding(services):
    services.client.embeddings.create.return_value = SimpleNamespace(
        data=[SimpleNamespace(embedding=[0.1, 0.2])]
    )


def test_empty_retrieval_returns_no_sources_without_calling_chat(services):
    set_question_embedding(services)
    services.collection.query.return_value = {"documents": [[]], "metadatas": [[]]}

    result = services.rag.retrieveCode(RetrieveRequest(repo_id="repo-1", question="Upload?"))

    assert result == {"answer": "No relevant code was found.", "sources": []}
    services.client.chat.completions.create.assert_not_called()
    services.rerank.assert_not_called()


def test_chat_receives_retrieved_context_and_returns_unique_sources(services):
    set_question_embedding(services)
    services.collection.query.return_value = {
        "documents": [["def upload(): pass", "def download(): pass"]],
        "metadatas": [[{"path": "storage.py", "language": "python"}] * 2],
    }
    services.client.chat.completions.create.return_value = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content="storage.py handles files."))]
    )

    result = services.rag.retrieveCode(RetrieveRequest(repo_id="repo-1", question="Files?"))

    assert result == {"answer": "storage.py handles files.", "sources": ["storage.py"]}
    chat_args = services.client.chat.completions.create.call_args.kwargs
    context = chat_args["messages"][1]["content"]
    assert "Files?" in context
    assert "storage.py" in context
    assert "def upload(): pass" in context
    assert "def download(): pass" in context
    services.rerank.assert_not_called()


def test_agent_search_filters_by_repository_and_bypasses_reranking(services):
    set_question_embedding(services)
    retrieved = {
        "ids": [["chunk-1"]], "documents": [["repository code"]],
        "metadatas": [[{"path": "app.py", "language": "python"}]],
        "distances": [[0.2]],
    }
    services.collection.query.return_value = retrieved

    result = services.rag.search_repo({"repo_id": "repo-2", "question": "How does it work?"})

    assert result == retrieved
    services.client.embeddings.create.assert_called_once_with(
        model="openai/te3s", input="How does it work?", encoding_format="float"
    )
    services.collection.query.assert_called_once_with(
        query_embeddings=[[0.1, 0.2]], n_results=5,
        where={"repository_id": "repo-2"},
        include=["documents", "metadatas", "distances"],
    )
    services.rerank.assert_not_called()


def test_pending_rerank_helper_keeps_all_chunk_fields_aligned(services):
    # Test index mapping only; this does not establish live ASU reranker support.
    services.rerank.side_effect = None
    services.rerank.return_value = [{"index": 2}, {"index": 0}]
    retrieved = {
        "ids": [["a", "b", "c"]],
        "documents": [["first", "second", "third"]],
        "metadatas": [[{"path": "a.py"}, {"path": "b.py"}, {"path": "c.py"}]],
        "distances": [[0.1, 0.2, 0.3]],
    }

    result = services.rag._rerank_results("question", retrieved)

    assert result == {
        "ids": [["c", "a"]],
        "documents": [["third", "first"]],
        "metadatas": [[{"path": "c.py"}, {"path": "a.py"}]],
        "distances": [[0.3, 0.1]],
    }


def test_pending_rerank_helper_skips_empty_results(services):
    retrieved = {"documents": [[]]}

    assert services.rag._rerank_results("question", retrieved) == retrieved
    services.rerank.assert_not_called()
