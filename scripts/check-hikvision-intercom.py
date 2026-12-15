"""Listen to a pilot station or call an indoor monitor directly with the Hikvision SDK."""

import argparse
import ctypes as ct
from getpass import getpass
from ipaddress import IPv4Address
import json
import os
from pathlib import Path
from queue import Empty, Queue
from time import monotonic, sleep
from xml.etree import ElementTree


CALL_SIGNAL_PROCESS = 16032
GET_INTERCOM_DEVICE_ID = 16001
INDOOR_DEVICE_TYPE = 3  # ENUM_INDOOR_UINT in the bundled ClientDemo.
CALL_STATUS_CALLBACK = 0
CALL_DATA_CALLBACK = 2
SDK_PATH_OPTION = 2
SDK_DEVICE_FUNCTION_UNSUPPORTED = 23
IP_VIEW_DEV_ABILITY = 0x014
CALL_EVENTS = {
    0: "incoming request",
    1: "cancelled",
    2: "answered",
    3: "declined",
    4: "ring timeout",
    5: "ended",
    6: "device busy",
    7: "client busy",
    8: "indoor station offline",
}


class SdkPath(ct.Structure):
    _fields_ = [("path", ct.c_char * 256), ("reserved", ct.c_uint8 * 128)]


class LoginInfo(ct.Structure):
    # NET_DVR_USER_LOGIN_INFO from the Windows x64 V6.1.11.40 header.
    _fields_ = [
        ("address", ct.c_char * 129),
        ("use_transport", ct.c_uint8),
        ("port", ct.c_uint16),
        ("username", ct.c_char * 64),
        ("password", ct.c_char * 64),
        ("callback", ct.c_void_p),
        ("user_data", ct.c_void_p),
        ("async_login", ct.c_int32),
        ("proxy_type", ct.c_uint8),
        ("use_utc", ct.c_uint8),
        ("login_mode", ct.c_uint8),
        ("https", ct.c_uint8),
        ("proxy_id", ct.c_int32),
        ("verify_mode", ct.c_uint8),
        ("reserved_before_callback", ct.c_uint8 * 3),
        ("callback_v40", ct.c_void_p),
        ("reserved", ct.c_uint8 * 109),
    ]


class CallCondition(ct.Structure):
    _fields_ = [("size", ct.c_uint32), ("reserved", ct.c_uint8 * 128)]


class CallParameters(ct.Structure):
    # NET_DVR_VIDEO_CALL_PARAM from the V6.1.11.40 header.
    _fields_ = [
        ("size", ct.c_uint32), ("command", ct.c_uint32),
        ("community", ct.c_uint16), ("building", ct.c_uint16), ("unit", ct.c_uint16),
        ("floor", ct.c_int16), ("room", ct.c_uint16), ("device_index", ct.c_uint16),
        ("unit_type", ct.c_uint8), ("reserved", ct.c_uint8 * 115),
    ]


class PreviewInfo(ct.Structure):
    _fields_ = [
        ("channel", ct.c_int32), ("link_mode", ct.c_int32),
        ("window", ct.c_void_p), ("multicast_ip", ct.c_char_p),
    ]


class IndoorDeviceId(ct.Structure):
    # Indoor member of NET_DVR_VIDEO_INTERCOM_DEVICEID_CFG's device ID union.
    _fields_ = [
        ("size", ct.c_uint32), ("unit_type", ct.c_uint8), ("auto_register", ct.c_uint8),
        ("reserved", ct.c_uint8 * 2), ("floor", ct.c_int16), ("room", ct.c_uint16),
        ("device_index", ct.c_uint16), ("device_reserved", ct.c_uint8 * 122),
        ("reserved_tail", ct.c_uint8 * 128),
    ]


class IsapiInput(ct.Structure):
    _fields_ = [
        ("size", ct.c_uint32), ("url", ct.c_char_p), ("url_size", ct.c_uint32),
        ("body", ct.c_char_p), ("body_size", ct.c_uint32), ("receive_timeout", ct.c_uint32),
        ("flags", ct.c_uint8 * 4), ("send_timeout", ct.c_uint32),
        ("password", ct.c_char_p), ("reserved", ct.c_uint8 * 16),
    ]


class IsapiOutput(ct.Structure):
    _fields_ = [
        ("size", ct.c_uint32), ("body", ct.c_void_p), ("body_size", ct.c_uint32),
        ("returned_size", ct.c_uint32), ("status", ct.c_void_p), ("status_size", ct.c_uint32),
        ("multipart", ct.c_void_p), ("reserved", ct.c_uint8 * 24),
    ]


def bind(sdk, name, result_type, *arg_types):
    method = getattr(sdk, name)
    method.restype = result_type
    method.argtypes = arg_types
    return method


def decode_callback(kind, buffer, size):
    if not buffer:
        return None
    if kind == CALL_STATUS_CALLBACK and size >= 4:
        return ("status", ct.c_uint32.from_address(buffer).value)
    if kind == CALL_DATA_CALLBACK and size >= 8:
        # Both the current header and the developer guide put dwCmdType after dwSize.
        return ("call", ct.c_uint32.from_address(buffer + 4).value)
    return None


def report_video_call_capability(sdk, user_id, last_error):
    get_ability = bind(
        sdk, "NET_DVR_GetDeviceAbility", ct.c_int32,
        ct.c_int32, ct.c_uint32, ct.c_void_p, ct.c_uint32, ct.c_void_p, ct.c_uint32,
    )
    response = ct.create_string_buffer(64 * 1024)
    if not get_ability(user_id, IP_VIEW_DEV_ABILITY, None, 0, response, len(response)):
        print(f"SDK IP_VIEW_DEV_ABILITY query failed ({last_error()}).", flush=True)
        return
    try:
        root = ElementTree.fromstring(response.value)
    except ElementTree.ParseError:
        print("SDK IP_VIEW_DEV_ABILITY did not return readable XML.", flush=True)
        return
    if any(node.tag.rsplit("}", 1)[-1] == "VideoCall" for node in root.iter()):
        print("SDK capability XML includes <VideoCall>.", flush=True)
    else:
        print("SDK capability XML has no <VideoCall> node.", flush=True)


def next_event(events, timeout):
    kind, code = events.get(timeout=timeout)
    if kind == "call":
        print(f"Call signal {code}: {CALL_EVENTS.get(code, 'unknown')}", flush=True)
    elif 1002 <= code <= 1005:
        raise RuntimeError(f"SDK call channel failed (status {code})")
    else:
        print(f"SDK channel status {code}", flush=True)
    return kind, code


def call_media(sdk, monitor_id, video_id, args, remote_ended):
    import tkinter as tk

    start_preview = bind(sdk, "NET_DVR_RealPlay_V30", ct.c_int32,
                         ct.c_int32, ct.POINTER(PreviewInfo), ct.c_void_p, ct.c_void_p, ct.c_int32)
    stop_preview = bind(sdk, "NET_DVR_StopRealPlay", ct.c_int32, ct.c_int32)
    start_voice = bind(sdk, "NET_DVR_StartVoiceCom_V30", ct.c_int32,
                       ct.c_int32, ct.c_uint32, ct.c_int32, ct.c_void_p, ct.c_void_p)
    stop_voice = bind(sdk, "NET_DVR_StopVoiceCom", ct.c_int32, ct.c_int32)
    last_error = bind(sdk, "NET_DVR_GetLastError", ct.c_uint32)
    window = tk.Tk()
    window.title("Sky Haven Monitor Call")
    window.geometry("640x520")
    video = tk.Frame(window, bg="black")
    video.pack(fill="both", expand=True)
    tk.Button(window, text="End call", command=window.quit).pack(pady=8)
    window.protocol("WM_DELETE_WINDOW", window.quit)
    preview = voice = -1
    terminal_call = False
    channel_error = None

    def poll():
        nonlocal terminal_call, channel_error
        try:
            terminal_call = remote_ended()
        except RuntimeError as error:
            channel_error = error
        if terminal_call or channel_error is not None:
            window.quit()
        else:
            window.after(500, poll)

    try:
        window.update_idletasks()
        settings = PreviewInfo(channel=args.video_channel, window=video.winfo_id())
        preview = start_preview(video_id, ct.byref(settings), None, None, 1)
        if preview < 0:
            print(f"Video preview failed ({last_error()}).", flush=True)
        voice = start_voice(monitor_id, args.voice_channel, 0, None, None)
        if voice < 0:
            print(f"Two-way audio failed to start ({last_error()}).", flush=True)
        if preview < 0 and voice < 0:
            raise RuntimeError("Monitor answered, but neither media connection opened.")
        window.after(0, poll)
        window.after(args.seconds * 1000, window.quit)
        window.mainloop()
        if channel_error is not None:
            raise channel_error
        return terminal_call, 0 if preview >= 0 and voice >= 0 else 3
    finally:
        if voice >= 0:
            stop_voice(voice)
        if preview >= 0:
            stop_preview(preview)
        window.destroy()


def read_indoor_device_id(sdk, user_id, last_error):
    get_config = bind(sdk, "NET_DVR_GetDVRConfig", ct.c_int32, ct.c_int32, ct.c_uint32,
                      ct.c_int32, ct.c_void_p, ct.c_uint32, ct.POINTER(ct.c_uint32))
    info = IndoorDeviceId(size=ct.sizeof(IndoorDeviceId))
    returned = ct.c_uint32()
    if not get_config(user_id, GET_INTERCOM_DEVICE_ID, 0, ct.byref(info), info.size, ct.byref(returned)):
        raise RuntimeError(f"Could not read the monitor's room from the SDK ({last_error()}). Use --room and --floor.")
    if info.unit_type != INDOOR_DEVICE_TYPE or not info.room:
        raise RuntimeError(
            f"The SDK did not return a valid indoor room (device type {info.unit_type}, "
            f"{returned.value} bytes). Use --room and --floor."
        )
    print(f"Monitor room {info.room}, floor {info.floor}, device index {info.device_index}.", flush=True)
    return info


def call_monitor(sdk, user_id, video_id, channel, args, events, last_error):
    send = bind(sdk, "NET_DVR_SendRemoteConfig", ct.c_int32,
                ct.c_int32, ct.c_uint32, ct.c_void_p, ct.c_uint32)
    parameters = CallParameters(
        size=ct.sizeof(CallParameters), community=args.community, building=args.building,
        unit=args.unit, floor=args.floor, room=args.room, device_index=args.device_index,
    )

    def signal(command):
        parameters.command = command
        return send(channel, 0, ct.byref(parameters), parameters.size)

    def remote_ended():
        try:
            while True:
                kind, code = next_event(events, 0)
                if kind == "call" and code in (1, 3, 4, 5, 6, 7, 8):
                    return True
        except Empty:
            return False

    print("Calling the indoor monitor. Press Answer on the monitor.", flush=True)
    if not signal(0):
        raise RuntimeError(f"SDK rejected the call request ({last_error()}).")
    end_command = 1  # Cancel until the monitor answers.
    try:
        deadline = monotonic() + args.seconds
        while monotonic() < deadline:
            try:
                kind, code = next_event(events, max(0, deadline - monotonic()))
            except Empty:
                break
            if kind == "call" and code == 2:
                end_command = 5
                ended_remotely, result = call_media(sdk, user_id, video_id, args, remote_ended)
                if ended_remotely:
                    end_command = None
                return result
            if kind == "call" and code in (1, 3, 4, 5, 6, 7, 8):
                end_command = None
                return 2
        print("No Answer signal received before timeout.", flush=True)
        return 2
    finally:
        if end_command is not None and not signal(end_command):
            print(f"SDK could not end the call ({last_error()}).", flush=True)


def isapi_json(sdk, user_id, last_error, endpoint, payload=None):
    query = bind(sdk, "NET_DVR_STDXMLConfig", ct.c_int32,
                 ct.c_int32, ct.POINTER(IsapiInput), ct.POINTER(IsapiOutput))
    method = "GET" if payload is None else "PUT"
    url = f"{method} /ISAPI/VideoIntercom/{endpoint}?format=json".encode("ascii")
    request = b"" if payload is None else json.dumps(payload).encode("utf-8")
    body = ct.create_string_buffer(16384)
    status = ct.create_string_buffer(2048)
    parameters = IsapiInput(size=ct.sizeof(IsapiInput), url=url, url_size=len(url),
                            body=request, body_size=len(request), receive_timeout=2000, send_timeout=2000)
    reply = IsapiOutput(size=ct.sizeof(IsapiOutput), body=ct.addressof(body), body_size=len(body),
                        status=ct.addressof(status), status_size=len(status))
    ok = query(user_id, ct.byref(parameters), ct.byref(reply))
    raw = body.value or status.value
    try:
        result = json.loads(raw)
    except ValueError:
        try:
            reason = ElementTree.fromstring(raw).findtext("{*}subStatusCode")
        except ElementTree.ParseError:
            reason = None
        raise RuntimeError(f"ISAPI {method} {endpoint} did not return JSON ({reason or last_error()}).") from None
    if not isinstance(result, dict):
        raise RuntimeError(f"ISAPI {method} {endpoint} returned an invalid result.")
    if not ok or result.get("statusCode", 1) != 1:
        reason = result.get("subStatusCode") or result.get("statusCode") or last_error()
        raise RuntimeError(f"ISAPI {method} {endpoint} failed ({reason}).")
    return result


def prepare_isapi_call(sdk, user_id, last_error):
    def query(endpoint, payload=None):
        return isapi_json(sdk, user_id, last_error, endpoint, payload)

    capability = query("callSignal/capabilities").get("CallSignal", {}).get("cmdType", {}).get("@opt", [])
    commands = [command.strip() for command in capability.split(",")] if isinstance(capability, str) else capability
    if not isinstance(commands, list) or "request" not in commands:
        raise RuntimeError("The monitor's ISAPI capabilities do not advertise outbound call requests.")

    def state():
        status = query("callStatus").get("CallStatus", {}).get("status")
        if status not in ("idle", "ring", "onCall"):
            raise RuntimeError("The monitor did not report a recognized ISAPI call state.")
        return status

    if state() != "idle":
        raise RuntimeError("The monitor is busy. End its current call before trying again.")
    return query, state


def call_monitor_isapi(sdk, user_id, video_id, args, query, state):
    target = {"unitType": "indoor", "periodNumber": args.community, "buildingNumber": args.building,
              "unitNumber": args.unit, "floorNumber": args.floor, "roomNumber": args.room,
              "devIndex": args.device_index}

    def signal(command):
        query("callSignal", {"CallSignal": {"cmdType": command, "target": target}})

    signal("request")
    print("ISAPI acknowledged the request. Waiting for the indoor monitor to ring.", flush=True)
    previous = "idle"
    end_command = "cancel"
    deadline = monotonic() + args.seconds
    ring_deadline = monotonic() + 6
    try:
        while monotonic() < deadline:
            current = state()
            if current != previous:
                print(f"ISAPI call status: {previous} -> {current}", flush=True)
            if current == "onCall":
                end_command = "hangUp"
                ended_remotely, result = call_media(sdk, user_id, video_id, args, lambda: state() == "idle")
                if ended_remotely:
                    end_command = None
                return result
            if current == "idle" and previous == "ring":
                end_command = None
                break
            if current == "idle" and monotonic() >= ring_deadline:
                break
            previous = current
            sleep(0.25)
        print("No answered call was observed through ISAPI.", flush=True)
        return 2
    finally:
        if end_command is not None:
            try:
                signal(end_command)
            except RuntimeError as error:
                print(error, flush=True)


def run_probe(sdk, args, username, password):
    dword = ct.c_uint32
    handle = ct.c_int32
    pointer = ct.c_void_p
    callback_type = ct.WINFUNCTYPE(None, dword, pointer, dword, pointer)
    initialize = bind(sdk, "NET_DVR_Init", ct.c_int32)
    cleanup = bind(sdk, "NET_DVR_Cleanup", ct.c_int32)
    login = bind(sdk, "NET_DVR_Login_V40", handle, ct.POINTER(LoginInfo), pointer)
    logout = bind(sdk, "NET_DVR_Logout", ct.c_int32, handle)
    start = bind(sdk, "NET_DVR_StartRemoteConfig", handle, handle, dword, pointer, dword, callback_type, pointer)
    stop = bind(sdk, "NET_DVR_StopRemoteConfig", ct.c_int32, handle)
    last_error = bind(sdk, "NET_DVR_GetLastError", dword)
    events = Queue()

    @callback_type
    def on_event(kind, buffer, size, _):
        event = decode_callback(kind, buffer, size)
        if event is not None:
            events.put(event)

    if not initialize():
        raise RuntimeError(f"SDK initialization failed ({last_error()})")

    def login_device(address, port, device_username, device_password):
        login_info = LoginInfo(address=str(address).encode("ascii"), port=port,
                               username=device_username, password=device_password)
        # Aligned scratch space for NET_DVR_DEVICEINFO_V40. Its output is unused.
        device_info = (ct.c_uint32 * 128)()
        try:
            user_id = login(ct.byref(login_info), ct.byref(device_info))
        finally:
            ct.memset(ct.addressof(login_info) + LoginInfo.password.offset, 0, 64)
        if user_id < 0:
            raise RuntimeError(f"Device login failed ({last_error()})")
        return user_id

    def login_video_device():
        if args.video_host is None:
            return user_id
        video_username, video_password = read_credentials(args.video_username, "Gate camera", args.gui_password)
        return login_device(args.video_host, args.video_port, video_username, video_password)

    try:
        user_id = login_device(args.host, args.port, username, password)
        video_id = user_id
        try:
            print("Device login succeeded (NET_DVR_Login_V40).", flush=True)
            report_video_call_capability(sdk, user_id, last_error)
            if args.call_monitor and args.room is None:
                info = read_indoor_device_id(sdk, user_id, last_error)
                args.room = info.room
                args.floor = info.floor if args.floor is None else args.floor
                args.device_index = info.device_index if args.device_index is None else args.device_index
            args.floor = 0 if args.floor is None else args.floor
            args.device_index = 0 if args.device_index is None else args.device_index
            condition = CallCondition()
            condition.size = ct.sizeof(condition)
            channel = start(user_id, CALL_SIGNAL_PROCESS, ct.byref(condition), condition.size, on_event, None)
            if channel < 0:
                code = last_error()
                if args.call_monitor and args.isapi_fallback and code == SDK_DEVICE_FUNCTION_UNSUPPORTED:
                    print("The SDK call channel is unsupported (23). Checking ISAPI call capabilities.", flush=True)
                    query, state = prepare_isapi_call(sdk, user_id, last_error)
                    video_id = login_video_device()
                    return call_monitor_isapi(sdk, user_id, video_id, args, query, state)
                if code == SDK_DEVICE_FUNCTION_UNSUPPORTED:
                    raise RuntimeError("Device login succeeded, but the device rejected SDK call-signal command 16032 as unsupported (23).")
                raise RuntimeError(f"Video call subscription failed ({code})")
            try:
                if args.call_monitor:
                    video_id = login_video_device()
                    return call_monitor(sdk, user_id, video_id, channel, args, events, last_error)
                print(f"Press the pilot bell once. Listening for {args.seconds:g} seconds.", flush=True)
                deadline = monotonic() + args.seconds
                received = False
                while monotonic() < deadline:
                    try:
                        kind, code = next_event(events, max(0, deadline - monotonic()))
                    except Empty:
                        break
                    if kind == "call":
                        received |= code == 0
                print("Incoming call observed." if received else "No incoming call signal observed.")
                return 0 if received else 2
            finally:
                stop(channel)
        finally:
            if video_id != user_id:
                logout(video_id)
            logout(user_id)
    finally:
        cleanup()


def read_credentials(username, device, gui_password=False):
    username = username.encode("utf-8")
    if gui_password:
        import tkinter as tk
        from tkinter import simpledialog

        parent = tk.Tk()
        parent.withdraw()
        parent.attributes("-topmost", True)
        try:
            value = simpledialog.askstring("Sky Haven Monitor Test", f"Enter the {device.lower()} password.", show="*", parent=parent)
        finally:
            parent.destroy()
        if value is None:
            raise KeyboardInterrupt
    else:
        value = getpass(f"{device} password: ")
    password = value.encode("utf-8")
    if any(not value or len(value) >= 64 or b"\0" in value for value in (username, password)):
        raise RuntimeError("SDK username and password must each be 1 to 63 UTF-8 bytes.")
    return username, password


def number_in_range(low, high):
    def parse(value):
        number = int(value)
        if not low <= number <= high:
            raise argparse.ArgumentTypeError(f"must be between {low} and {high}")
        return number
    return parse


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sdk-lib", required=True, type=Path, help="SDK lib folder containing HCNetSDK.dll")
    parser.add_argument("--host", required=True, type=IPv4Address, help="Door station or indoor monitor IPv4 address")
    parser.add_argument("--port", type=int, default=8000, choices=range(1, 65536), metavar="PORT")
    parser.add_argument("--username", default="admin")
    parser.add_argument("--seconds", type=int, default=45, choices=range(5, 121), metavar="SECONDS")
    parser.add_argument("--call-monitor", action="store_true", help="Call the monitor and read its room number via the SDK")
    parser.add_argument("--room", type=number_in_range(1, 65535), help="Call the monitor with its configured room number")
    parser.add_argument("--community", type=number_in_range(0, 65535), default=0)
    parser.add_argument("--building", type=number_in_range(0, 65535), default=0)
    parser.add_argument("--unit", type=number_in_range(0, 65535), default=0)
    parser.add_argument("--floor", type=number_in_range(-32768, 32767))
    parser.add_argument("--device-index", type=number_in_range(0, 65535))
    parser.add_argument("--voice-channel", type=number_in_range(1, 65535), default=1)
    parser.add_argument("--video-channel", type=number_in_range(1, 65535), default=1)
    parser.add_argument("--video-host", type=IPv4Address, help="Use a separate device for video after Answer")
    parser.add_argument("--video-port", type=number_in_range(1, 65535), default=8000)
    parser.add_argument("--video-username", default="admin")
    parser.add_argument("--gui-password", action="store_true", help="Prompt for device passwords in Windows dialogs")
    parser.add_argument("--isapi-fallback", action="store_true", help="Try ISAPI if the monitor rejects the SDK call channel")
    args = parser.parse_args()

    args.call_monitor = args.call_monitor or args.room is not None
    if args.video_host is not None and not args.call_monitor:
        parser.error("--video-host requires --call-monitor or --room.")
    if args.isapi_fallback and not args.call_monitor:
        parser.error("--isapi-fallback requires an outbound call.")
    if os.name != "nt" or ct.sizeof(ct.c_void_p) != 8:
        parser.error("Windows x64 Python is required for this SDK package.")
    sdk_dir = args.sdk_lib.resolve()
    if not (sdk_dir / "HCNetSDK.dll").is_file():
        parser.error("Pass the lib folder that contains HCNetSDK.dll.")
    try:
        sdk_path = SdkPath(os.fsencode(str(sdk_dir) + os.sep))
    except ValueError:
        parser.error("The SDK folder path must fit the SDK's 256-byte path field.")

    try:
        with os.add_dll_directory(str(sdk_dir)):
            sdk = ct.WinDLL(str(sdk_dir / "HCNetSDK.dll"))
            configure = bind(sdk, "NET_DVR_SetSDKInitCfg", ct.c_int32, ct.c_int32, ct.c_void_p)
            if not configure(SDK_PATH_OPTION, ct.byref(sdk_path)):
                raise RuntimeError("The SDK rejected its library folder.")
            device = "Indoor monitor" if args.call_monitor else "Door station"
            username, password = read_credentials(args.username, device, args.gui_password)
            return run_probe(sdk, args, username, password)
    except KeyboardInterrupt:
        return 130
    except (OSError, RuntimeError, AttributeError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    raise SystemExit(main())
