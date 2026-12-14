"""AI 의존성 누락이 일반 500 오류로 노출되지 않는지 확인합니다."""
import builtins
import unittest
from unittest.mock import patch

from app import ai
from app.images import InputError


class AIRuntimeTests(unittest.TestCase):
    def test_missing_torch_reports_service_unavailable(self):
        original_import = builtins.__import__

        def without_torch(name, *args, **kwargs):
            if name == 'torch':
                raise ModuleNotFoundError('torch is unavailable in this test')
            return original_import(name, *args, **kwargs)

        with patch('builtins.__import__', side_effect=without_torch):
            calls = [lambda: ai.text_vectors(('food',)),
                     lambda: ai.image_vector(b''),
                     lambda: ai.food_vectors([], 'siglip')]
            for call in calls:
                with self.subTest(call=call), self.assertRaises(InputError) as caught:
                    call()
                self.assertEqual(caught.exception.status, 503)


if __name__ == '__main__':
    unittest.main()
