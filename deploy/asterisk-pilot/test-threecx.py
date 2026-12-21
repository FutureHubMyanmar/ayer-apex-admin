"""Offline tests for 3CX routing. No SIP traffic or real passwords."""
import os
from pathlib import Path
import runpy
import unittest
from unittest.mock import patch

pilot = runpy.run_path(str(Path(__file__).with_name("start-pilot.py")))


def render(**overrides):
    env = dict(SIP_3CX_EXTENSION="630", SIP_3CX_GATE_EXTENSION="610",
               SIP_3CX_AUTH_ID="630", SIP_3CX_REGISTRAR="sm-myanmar.3cx.asia",
               SIP_3CX_PEER_IP="42.156.32.8")
    env.update(overrides)
    with patch.dict(os.environ, env, clear=True), patch.object(Path, "read_text", return_value="fake"):
        return pilot["render_3cx_config"](pilot["read_3cx_config"]())


class ThreeCxTest(unittest.TestCase):
    def test_direct(self):
        sip, dial = render(SIP_3CX_DIRECT="1")
        self.assertIn("server_uri=sip:sm-myanmar.3cx.asia:5060", sip)
        self.assertIn(r"outbound_proxy=sip:42.156.32.8:5060\;lr", sip)
        self.assertIn("match=42.156.32.8/32", sip)
        self.assertIn('exten => 630,1,GotoIf($["${CALLERID(num)}" = "610"]?ring)', dial)
        self.assertIn("Dial(PJSIP/6300,30)", dial)

    def test_direct_is_opt_in_and_pinned(self):
        with self.assertRaises(ValueError):
            render()
        for key, value in [("PEER_IP","192.0.2.1"), ("REGISTRAR","other.example"),
                           ("PEER_PORT","5061"), ("REGISTRAR_PORT","5061")]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                render(SIP_3CX_DIRECT="1", **{"SIP_3CX_"+key: value})

    def test_private_sbc(self):
        sip, _ = render(SIP_3CX_PEER_IP="192.168.1.10")
        self.assertIn("match=192.168.1.10/32", sip)


if __name__ == "__main__":
    unittest.main()
