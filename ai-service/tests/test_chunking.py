import pytest
from langchain_text_splitters import PythonCodeTextSplitter


def make_file(path, content, language=None):
    return {
        "id": "file-1",
        "repo_file_id": "repo-1",
        "path": path,
        "language": language,
        "content": content,
    }


@pytest.mark.parametrize(
    "path, content",
    [
        ("guide.md", "# Guide\n\n## Upload\nSend a PDF.\n\n## Ask\nAsk a question."),
        ("guide.html", "<h1>Guide</h1><h2>Upload</h2><p>Send a PDF.</p>"
                       "<h2>Ask</h2><p>Ask a question.</p>"),
    ],
)
def test_heading_sections_keep_their_own_content_and_source(services, path, content):
    chunks = services.ingestion.chunking([make_file(path, content)])

    upload = next(chunk for chunk in chunks if "Send a PDF." in chunk.page_content)
    question = next(chunk for chunk in chunks if "Ask a question." in chunk.page_content)

    assert upload.metadata["Heading 2"] == "Upload"
    assert question.metadata["Heading 2"] == "Ask"
    assert "Ask a question." not in upload.page_content
    for chunk in (upload, question):
        assert chunk.metadata["Heading 1"] == "Guide"
        assert chunk.metadata["repository_id"] == "repo-1"
        assert chunk.metadata["file_id"] == "file-1"
        assert chunk.metadata["path"] == path


def test_python_extension_selects_code_splitter_and_preserves_source_offset(services):
    content = "def greet():\n    return 'hello'\n"

    splitter = services.ingestion.get_splitter("text", "greet.py")
    chunks = services.ingestion.chunking([make_file("greet.py", content)])

    assert isinstance(splitter, PythonCodeTextSplitter)
    assert len(chunks) == 1
    chunk = chunks[0]
    start = chunk.metadata["start_index"]
    assert content[start:start + len(chunk.page_content)] == chunk.page_content
    assert chunk.metadata["path"] == "greet.py"


def test_large_markdown_section_is_bounded_without_losing_headings(services):
    content = "# Guide\n\n## Upload\n\n" + "Upload one document at a time. " * 150

    chunks = services.ingestion.chunking([make_file("guide.md", content)])

    assert len(chunks) > 1
    assert all(len(chunk.page_content) <= 1500 for chunk in chunks)
    assert all(chunk.metadata["Heading 2"] == "Upload" for chunk in chunks)
    assert all(chunk.metadata["path"] == "guide.md" for chunk in chunks)
