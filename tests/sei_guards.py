"""Protect PDF sampling and classification during the engineering update."""

import ast
import unittest


class Guards(unittest.TestCase):
    def test_pdf_sampling(self):
        tree = ast.parse(self.source)
        function = next(
            node
            for node in tree.body
            if isinstance(node, ast.FunctionDef) and node.name == "analyze_pdf_complexity"
        )
        calls = [
            node.func.id
            for node in ast.walk(function)
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
        ]
        for name in ("open_pdf", "pages_to_sample", "_page_text", "classify", "PdfComplexity"):
            self.assertEqual(calls.count(name), 1)
        self.assertLessEqual(len(ast.get_source_segment(self.source, function).splitlines()), 41)
