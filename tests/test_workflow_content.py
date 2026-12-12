import unittest

from app.rag.workflow import _content_to_text


class ContentToTextTests(unittest.TestCase):
    def test_preserves_string_content(self):
        self.assertEqual(_content_to_text("An answer"), "An answer")

    def test_joins_text_blocks_and_ignores_non_text_blocks(self):
        content = [
            {"type": "text", "text": "First "},
            {"type": "image", "url": "https://example.com/image.png"},
            {"type": "text", "text": "second"},
        ]

        self.assertEqual(_content_to_text(content), "First second")

    def test_converts_scalar_content_to_text(self):
        self.assertEqual(_content_to_text(42), "42")


if __name__ == "__main__":
    unittest.main()