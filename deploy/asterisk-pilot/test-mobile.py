"""Run inside the Linux pilot image with no network or mounted credentials."""
import runpy
import unittest
from pathlib import Path

render = runpy.run_path(str(Path(__file__).with_name("start-pilot.py")))["render_configs"]


class MobileTest(unittest.TestCase):
    def test_routes(self):
        args = ("/tmp", "/modules", "192.0.2.1", "a"*16, "b"*16)
        for browser, mobile, targets in [
            (None, None, "PJSIP/6200"),
            ("c"*32, None, "PJSIP/6200&PJSIP/6300"),
            ("c"*32, "d"*48, "PJSIP/6200&PJSIP/6300&PJSIP/6400"),
        ]:
            files = render(*args, browser, mobile_password=mobile)
            self.assertIn(f"Dial({targets},30)", files["extensions.conf"])
            self.assertEqual("[6400]" in files["pjsip.conf"], bool(mobile))
            if mobile:
                endpoint = files["pjsip.conf"].split("[6400]")[1]
                for setting in ("webrtc=yes", "transport=pilot-ws", "context=receiver-no-outbound", "h264"):
                    self.assertIn(setting, endpoint)
        with self.assertRaises(ValueError):
            render(*args, mobile_password="d"*48)
        with self.assertRaises(ValueError):
            render(*args, "c"*32, mobile_password="d"*16)


if __name__ == "__main__":
    unittest.main()
