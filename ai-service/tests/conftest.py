import importlib
import sys
from types import ModuleType, SimpleNamespace
from unittest.mock import Mock

import pytest


@pytest.fixture
def services(monkeypatch, tmp_path):
    """Load real service code with cloud clients replaced before import."""
    clients = ModuleType("app.core.clients")
    clients.client = Mock()
    clients.collection = Mock()
    clients.supabase = Mock()
    clients.CHAT_MODEL = "test-chat-model"

    reranker = ModuleType("app.core.reranker")
    reranker.rerank = Mock(side_effect=AssertionError("Reranking is bypassed"))

    monkeypatch.setitem(sys.modules, "app.core.clients", clients)
    monkeypatch.setitem(sys.modules, "app.core.reranker", reranker)
    # Keep the ingestion cache inside pytest's temporary directory.
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("AWS_LAMBDA_FUNCTION_NAME", raising=False)

    names = ("app.services.ingestion_services", "app.services.rag_service")
    for name in names:
        monkeypatch.delitem(sys.modules, name, raising=False)

    try:
        yield SimpleNamespace(
            ingestion=importlib.import_module(names[0]),
            rag=importlib.import_module(names[1]),
            client=clients.client,
            collection=clients.collection,
            rerank=reranker.rerank,
        )
    finally:
        for name in names:
            sys.modules.pop(name, None)
