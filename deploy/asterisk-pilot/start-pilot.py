"""Configure and run the Sky Haven intercom pilot."""

from ipaddress import IPv4Address, IPv4Network
import os
from pathlib import Path
import re
import sys


RUNTIME = Path("/run/asterisk")
CONTAINER_IP = "172.30.231.2"
GATE_EXTENSION = "6100"
RECEIVER_EXTENSION = "6200"
BROWSER_EXTENSION = "6300"
MOBILE_EXTENSION = "6400"
PRIVATE_NETWORKS = tuple(IPv4Network(network) for network in (
    "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16",
))


def read_password(name):
    password = (Path("/run/secrets") / name).read_text(encoding="utf-8-sig").strip()
    if not re.fullmatch(r"[A-Za-z0-9]{16,64}", password):
        raise ValueError(f"The {name} file must contain a unique 16 to 64 character alphanumeric SIP password.")
    return password


def read_3cx_config():
    extension = os.environ.get("SIP_3CX_EXTENSION", "")
    gate_extension = os.environ.get("SIP_3CX_GATE_EXTENSION", "")
    auth_id = os.environ.get("SIP_3CX_AUTH_ID", "")
    registrar = os.environ.get("SIP_3CX_REGISTRAR", "")
    peer_ip = IPv4Address(os.environ.get("SIP_3CX_PEER_IP", ""))
    registrar_port = int(os.environ.get("SIP_3CX_REGISTRAR_PORT", "5060"))
    peer_port = int(os.environ.get("SIP_3CX_PEER_PORT", "5060"))
    if not all(re.fullmatch(r"[0-9]{1,10}", value) for value in (extension, gate_extension)) or extension == gate_extension:
        raise ValueError("Set different numeric 3CX extensions for the gateway and gate.")
    if not re.fullmatch(r"[A-Za-z0-9_.+@-]{1,100}", auth_id):
        raise ValueError("Set SIP_3CX_AUTH_ID to the gateway extension's authentication ID.")
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9.-]{0,252}", registrar):
        raise ValueError("Set SIP_3CX_REGISTRAR to the SIP server hostname or IPv4 address without its port.")
    if os.environ.get("SIP_3CX_DIRECT") == "1":
        # Keep the SIP domain in the registration URI. The outbound proxy below
        # routes the packet to this PBX directly, without a site SBC.
        if (peer_ip != IPv4Address("42.156.32.8") or peer_port != 5060 or registrar_port != 5060
                or registrar.lower() not in ("sm-myanmar.3cx.asia", str(peer_ip))):
            raise ValueError("Direct 3CX pilot requires sm-myanmar.3cx.asia at 42.156.32.8:5060.")
    elif not any(peer_ip in network for network in PRIVATE_NETWORKS):
        raise ValueError("Use the private LAN/VPN registrar or the private address of the 3CX SBC/router phone.")
    if not all(1 <= port <= 65535 for port in (registrar_port, peer_port)):
        raise ValueError("3CX SIP ports must be between 1 and 65535.")
    password = (Path("/run/secrets") / "threecx_password").read_text(encoding="utf-8-sig").strip("\r\n")
    if not re.fullmatch(r"[A-Za-z0-9_+@!#$%&*/=?^{}.,:~()-]{1,128}", password):
        raise ValueError("The 3CX SIP password cannot be represented safely in the Asterisk configuration.")
    return extension, gate_extension, auth_id, registrar, registrar_port, peer_ip, peer_port, password


def find_module_directory():
    base = Path("/usr/lib")
    candidates = [base / "asterisk/modules", *base.glob("*/asterisk/modules")]
    for candidate in candidates:
        if (candidate / "chan_pjsip.so").is_file():
            return candidate
    raise ValueError("The Asterisk package did not provide chan_pjsip.")


def sip_endpoint(extension, password, context, *, webrtc=False):
    transport = "pilot-ws" if webrtc else "pilot-udp"
    media = "webrtc=yes\ndtls_auto_generate_cert=yes\n" if webrtc else ""
    return f"""
[{extension}]
type=endpoint
transport={transport}
context={context}
disallow=all
allow=ulaw,alaw,h264
max_video_streams=1
{media}direct_media=no
rtp_symmetric=yes
force_rport=yes
rewrite_contact=yes
allow_subscribe=no
auth={extension}-auth
aors={extension}

[{extension}-auth]
type=auth
auth_type=userpass
username={extension}
password={password}

[{extension}]
type=aor
max_contacts=1
remove_existing=yes
"""


def render_3cx_config(config):
    extension, gate_extension, auth_id, registrar, registrar_port, peer, peer_port, password = config
    proxy = f"outbound_proxy=sip:{peer}:{peer_port}\\;lr" if (registrar, registrar_port) != (str(peer), peer_port) else ""
    pjsip = f"""
[sky-haven-3cx-registration]
type=registration
transport=pilot-udp
server_uri=sip:{registrar}:{registrar_port}
client_uri=sip:{extension}@{registrar}:{registrar_port}
contact_user={extension}
outbound_auth=sky-haven-3cx-auth
retry_interval=30
expiration=300
{proxy}

[sky-haven-3cx-auth]
type=auth
auth_type=userpass
username={auth_id}
password={password}

[sky-haven-3cx]
type=endpoint
transport=pilot-udp
context=3cx-to-browser
identify_by=ip
direct_media=no
disallow=all
allow=ulaw,alaw,h264
max_video_streams=1
rtp_symmetric=yes
force_rport=yes

[sky-haven-3cx-peer]
type=identify
endpoint=sky-haven-3cx
match={peer}/32
"""
    dialplan = f"""
[3cx-to-browser]
exten => {extension},1,GotoIf($["${{CALLERID(num)}}" = "{gate_extension}"]?ring)
 same => n,Log(WARNING,3CX pilot received a caller outside the configured gate extension)
 same => n,Hangup(21)
 same => n(ring),Dial(PJSIP/{BROWSER_EXTENSION},30)
 same => n,Hangup()
"""
    return pjsip, dialplan


def render_configs(folder, modules, lan_ip, gate_password, receiver_password, browser_password=None, threecx=None, mobile_password=None):
    local_dial = f"PJSIP/{RECEIVER_EXTENSION}"
    if browser_password:
        local_dial += f"&PJSIP/{BROWSER_EXTENSION}"
    if mobile_password:
        if not browser_password or not re.fullmatch(r"[A-Za-z0-9]{32,64}", mobile_password):
            raise ValueError("Mobile requires the WebRTC overlay and a 32 to 64 character mobile password.")
        local_dial += f"&PJSIP/{MOBILE_EXTENSION}"
    configs = {
        "asterisk.conf": f"""[directories]
astetcdir => {folder}
astmoddir => {modules}
astvarlibdir => {folder}
astdbdir => {folder}
astdatadir => /usr/share/asterisk
astspooldir => {folder}
astrundir => {folder}
astlogdir => {folder}

[files]
astctlpermissions = 0600
""",
        "modules.conf": """[modules]
autoload=yes
noload=chan_sip.so
noload=chan_iax2.so
noload=chan_ooh323.so
noload=chan_mgcp.so
noload=chan_skinny.so
noload=res_pjsip_endpoint_identifier_anonymous.so
""",
        "pjsip.conf": f"""[pilot-udp]
type=transport
protocol=udp
bind={CONTAINER_IP}:5062
local_net={CONTAINER_IP}/32
external_signaling_address={lan_ip}
external_signaling_port=5062
external_media_address={lan_ip}

{sip_endpoint(GATE_EXTENSION, gate_password, 'gate-to-receiver')}
{sip_endpoint(RECEIVER_EXTENSION, receiver_password, 'receiver-no-outbound')}
""",
        "extensions.conf": f"""[gate-to-receiver]
exten => {RECEIVER_EXTENSION},1,NoOp(Sky Haven gate call to pilot receiver)
 same => n,Dial({local_dial},30)
 same => n,Hangup()

[receiver-no-outbound]
exten => _X.,1,Hangup(21)
""",
        "rtp.conf": "[general]\nrtpstart=16000\nrtpend=16031\nstrictrtp=yes\n",
        "http.conf": "[general]\nenabled=no\n",
        "manager.conf": "[general]\nenabled=no\n",
        "logger.conf": "[logfiles]\nconsole => notice,warning,error,verbose\n",
    }
    if browser_password:
        configs["http.conf"] = f"[general]\nenabled=yes\nbindaddr={CONTAINER_IP}\nbindport=8088\n"
        configs["pjsip.conf"] += f"""
[pilot-ws]
type=transport
protocol=ws
bind={CONTAINER_IP}
{sip_endpoint(BROWSER_EXTENSION, browser_password, 'receiver-no-outbound', webrtc=True)}
"""
        configs["rtp.conf"] += f"\n[ice_host_candidates]\n{CONTAINER_IP} => {lan_ip}\n"
    if mobile_password:
        configs["pjsip.conf"] += sip_endpoint(MOBILE_EXTENSION, mobile_password, "receiver-no-outbound", webrtc=True)
    if threecx:
        pjsip, dialplan = render_3cx_config(threecx)
        configs["pjsip.conf"] += pjsip
        configs["extensions.conf"] += dialplan
    return configs


def main():
    from pwd import getpwnam

    try:
        lan_ip = IPv4Address(os.environ.get("SIP_LAN_IP", ""))
        if not any(lan_ip in network for network in PRIVATE_NETWORKS):
            raise ValueError("SIP_LAN_IP must be a private Windows LAN IPv4 address.")
        gate_password = read_password("gate_password")
        receiver_password = read_password("receiver_password")
        browser_password = read_password("browser_password") if os.environ.get("SIP_WEBRTC") == "1" else None
        mobile_password = read_password("mobile_password") if os.environ.get("SIP_MOBILE") == "1" else None
        threecx = read_3cx_config() if os.environ.get("SIP_3CX_ENABLED") == "1" else None
        if threecx and not browser_password:
            raise ValueError("The 3CX bridge requires the WebRTC overlay.")
        passwords = [gate_password, receiver_password, *([browser_password] if browser_password else [])]
        if mobile_password:
            passwords.append(mobile_password)
        if len(set(passwords)) != len(passwords):
            raise ValueError("Use different SIP passwords for each pilot extension.")

        user = getpwnam("asterisk")
        modules = find_module_directory()
        os.umask(0o077)
        RUNTIME.mkdir(exist_ok=True)
        for name, config in render_configs(RUNTIME, modules, lan_ip, gate_password, receiver_password,
                                           browser_password, threecx, mobile_password).items():
            file = RUNTIME / name
            file.write_text(config, encoding="ascii")
            os.chown(file, user.pw_uid, user.pw_gid)
        os.chown(RUNTIME, user.pw_uid, user.pw_gid)
        os.setgroups([])
        os.setgid(user.pw_gid)
        os.setuid(user.pw_uid)
        ast = "/usr/sbin/asterisk"
        os.execv(ast, [ast, "-f", "-v", "-C", str(RUNTIME / "asterisk.conf")])
    except (ValueError, OSError) as error:
        print(f"Asterisk pilot: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
