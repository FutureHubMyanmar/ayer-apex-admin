# HikCentral gate intercom → Sky Haven Mobile via sky-haven-admin

**Status:** The HikCentral Control Client pilot confirmed ringing, answering, and ending the call. In `sky-haven-admin`, `GET /api/mobile/intercom` can also report the gate's status to a resident of the configured pilot unit. See the [mobile gate bell pilot](HIKVISION_INTERCOM.md#mobile-gate-bell-pilot) and [Postman collection](Sky-Haven-Intercom.postman_collection.json) for the implemented test. Live mobile call handling is pending a supported interface to answer that same call and attach video and two-way audio. The [OpenAPI file](hikcentral-mobile-intercom.openapi.yaml) describes the proposed call routes.

**Mobile team ကို ပေးရန်** — Postman မှာသုံးခဲ့တဲ့ Sky Haven base URL၊ test unit ရဲ့ resident account နဲ့ [Flutter foreground test](HIKVISION_INTERCOM.md#flutter-foreground-test) ကို ပေးပါ။ ဂိတ် bell နှိပ်တဲ့အခါ `GET /api/mobile/intercom` မှာ `stationStatus: "ring"` ပြန်တာ အတည်ပြုပြီးပါပြီ။ App မှာ ဒီ field ကိုဖတ်ပြီး bell ဝင်တာ ပြပါ။ **Answer** နဲ့ video/audio အဆင့်အတွက် HikCentral call-control interface နဲ့ media ချိတ်ဆက်မှုကို အတည်ပြုဖို့ ကျန်ပါတယ်။

The visitor selects a room or presses the configured bell. HikCentral routes the call. Sky Haven rings the selected unit’s phones. The resident taps **Answer**, sees the gate camera, hears the visitor, and can speak through the gate station’s speaker. The pilot sends video from the gate and audio in both directions. A single-button station must have a configured destination.

## Current gate pilot

- **Door station:** `DS-KV6113-WPE1(C)` at `192.168.16.53`, firmware `V2.2.65 build 231213`. HikCentral uses **All-Day Call Schedule Template for Call Center**. The Control Client rang, answered, and ended a pilot call. Verify video, both audio directions, and the station recorded under **Video Intercom → Recents**. The `DS-K1T673TDWX` at `192.168.16.52` is a separate terminal. [Door station datasheet](https://assets.hikvision.com/prd/public/all/doc/m000058902/DS-KV6113-WPE1C_Datasheet_20241012.pdf#page=1) · [HikCentral call records guide](https://www.viakom.cz/fileshare/products/manual/hik-prf/hc%20web%20client%20manual%2829725%29.pdf#page=908)
- **Mobile routing:** The physical button uses a fixed Call Center destination. For the Sky Haven pilot, map this station’s HikCentral resource ID to one explicit test unit and record the separate HikCentral camera `cameraIndexCode` for its video. Verify that the tested bell and the recorded station match before enabling any resident notification.
- **Incoming event:** The Professional OpenAPI V3.1.1 guide lists `Door Bell Rang` as alarm category `80050` on printed page 870. Its `eventSubscriptionByEventTypes` parameter table on printed page 494 starts the supported range at `100000`. Verify the supported webhook event against the installed build. Record the actual `eventType`, source resource, and timestamp from one bench bell press, and record whether the payload has a vendor call ID. Treat a bell alarm as notification evidence. A call ID and supported answer/end operations are required to join the same incoming call. [Professional OpenAPI V3.1.1 guide](https://enpinfo.hikvision.com/hkwsen/unzip/20260723200832_95640_doc/index.html)
- **Media and control:** `cameras/previewURLs` and `cameras/talkURLs` are available in the Professional OpenAPI reference for video and two-way audio streaming. Ask Hikvision for the matching third-party call-control API or SDK for this model and installed Professional build, with the steps to receive, answer, and terminate the same call and bind the media. Confirm this with one test call before implementing the live adapter. [HikCentral Professional integration](https://tpp.hikvision.com/HCPIntegration)

### Direct device SDK test

The downloaded Windows x64 **Device Network SDK V6.1.11.40** includes `lib/ClientDemoEn.exe`, the call sample at `ClientDemo/DlgVideoIntercomCall.cpp`, and the **Device Network SDK (Video Intercom) Developer Guide**. The guide’s **Start Video Intercom** chapter describes login to the door station, the optional `<VideoCall>` capability check, and the call callback over `NET_DVR_StartRemoteConfig` with `NET_DVR_VIDEO_CALL_SIGNAL_PROCESS`. The sample shows incoming requests, answer and hang-up signaling, live preview, and voice talk. This is a direct connection to the door station. Using this package to control a call already being handled through HikCentral Professional remains unverified.

For the pilot, use the vendor demo from a Windows PC on the intercom LAN. Sign in to the `DS-KV6113-WPE1(C)` door station using its configured device port and a device account. The operator has confirmed live preview in the demo. Open **Others → Guard/Unguard**, select only the test station in the dialog, and click **Guard/Unguard** once to open its alarm callback channel. Check **Local Log** for a successful `NET_DVR_SetupAlarmChan_V50` before pressing the physical bell once. Record whether the demo receives a call and whether the HikCentral Control Client rings on the same press. If the demo rings, answer there, then check video, audio in both directions, and hang-up from either end. Record the device firmware, the client that received the call, and any SDK error. This result determines whether a direct SDK bridge is viable or whether the HikCentral-specific interface is still needed. For a direct SDK bridge, generate the public call UUID in Sky Haven and bind it to the device’s active call context.

If no popup appears, close the **Guard/Unguard** dialog and check **Alarm Info** after a single test press. The demo only opens its video-call dialog for its video-intercom alarm with type `8`. The [Windows SDK call probe](../scripts/check-hikvision-intercom.py) opens the documented call signal directly to diagnose that path without the demo’s popup trigger. With Windows x64 Python, run the following from the repository root and enter the device password at the prompt. Use the actual Private/SDK port if it differs from `8000`. Press the bell once when the prompt says it is listening. The probe observes signals for 45 seconds by default and closes its subscription. It sends no answer, hang-up, or configuration command.

```powershell
py -3 scripts/check-hikvision-intercom.py --sdk-lib 'C:\path\to\HCNetSDK\lib' --host 192.168.16.53 --port 8000
```

The probe uses the guide’s `NET_DVR_Login_V40` login and reports whether the SDK’s `IP_VIEW_DEV_ABILITY` response contains `<VideoCall>`. `Call signal 0: incoming request` confirms the SDK received an incoming request from the pilot door station. Confirm whether HikCentral rang on the same bell press. [SDK login reference](https://open.hikvision.com/hardware/definitions/NET_DVR_Login_V40.html) · [SDK device ability reference](https://open.hikvision.com/hardware/definitions/NET_DVR_GetDeviceAbility_INTERCOM.html)

The updated probe logged in to the DS-KV6113-WPE1(C) on SDK port `8000` with `NET_DVR_Login_V40`. Firmware `V2.2.65 build 231213` returned `<VideoCall>` in its SDK capability XML, then rejected opening the `16032` call channel with `NET_DVR_NOSUPPORT` (`23`). The earlier V30 test returned the same channel error. The authenticated, device-level `GET /ISAPI/VideoIntercom/callSignal/capabilities?format=json` returned HTTP 200 and advertised `answer` and `hangUp` on `192.168.16.53`. [SDK error definitions](https://open.hikvision.com/hardware/definitions/NET_DVR_GetErrorMsg.html) · [ISAPI intercom request definitions](https://support.wirenboard.com/uploads/short-url/38CCuiD1QmlNZx3GBCEmONd7GH.pdf#page=8)

On the same station, authenticated `GET /ISAPI/VideoIntercom/callStatus?format=json` returned `ring` with HTTP 200. Manual `answer` and `hangUp` requests to `PUT /ISAPI/VideoIntercom/callSignal?format=json` returned HTTP 200 and `statusCode: 1` (`OK`). In the scripted test, the station reported `idle → ring`, acknowledged the `answer` request, and stayed in `ring` for at least 15 seconds. In the observation-only comparison, a HikCentral Control Client answer and end produced `ring → onCall → idle`. The status endpoint reflects a connected HikCentral call on this station. The tested `answer` request with only `cmdType` left the call ringing. [ISAPI request definitions](https://support.wirenboard.com/uploads/short-url/38CCuiD1QmlNZx3GBCEmONd7GH.pdf#page=9) · [Call status schema](https://support.wirenboard.com/uploads/short-url/38CCuiD1QmlNZx3GBCEmONd7GH.pdf#page=26)

On the intercom LAN, run the [ISAPI call probe](../scripts/check-hikvision-isapi-call.ps1) from the repository root. It prompts once for the station password. Start while the station is idle, wait for `Ready`, then press the test bell once. Watch whether the HikCentral Control Client stops ringing after the script sends `answer`.

```powershell
& .\scripts\check-hikvision-isapi-call.ps1 -AnswerAndHangUp
```

The probe sends `hangUp` after it observes `onCall` and checks for `idle`. For comparison, run it without `-AnswerAndHangUp`. It observes an existing ring or waits for a new test call when idle. In the HikCentral Control Client, answer, check video and audio in both directions, then end the test call.

Check whether the station's read-only event stream emits the documented `voiceTalkEvent`. Start the stream, press the test bell once, then answer and end the call in the HikCentral Control Client. If present, record the `VoiceTalkEvent` objects' `cmdType`, `src`, and `target`. These fields can identify the actual route for a call-aware signaling request. If the stream does not emit that event, ask Hikvision for the supported method to get the call context and answer a call routed to the HikCentral Call Center on this model and firmware. [ISAPI event stream](https://enpinfo.hikvision.com/unzip/20210507165058_24612_doc/pdf.pdf#page=33) · [Video intercom event schema](https://support.wirenboard.com/uploads/short-url/38CCuiD1QmlNZx3GBCEmONd7GH.pdf#page=32)

```powershell
curl.exe --digest --user admin --no-buffer --connect-timeout 5 --max-time 40 -sS -w '\nHTTP %{http_code} | %{content_type} | %{size_download} bytes\n' 'http://192.168.16.53/ISAPI/Event/notification/alertStream'
```

The first pasted `alertStream` sample contains only an XML declaration and leaves event delivery unconfirmed. The door station returned `HTTP 404` with `invalidOperation` for the documented `GET /ISAPI/Event/notification/subscribeEventCap` request. That route did not supply an event list on the pilot firmware. [ISAPI event subscription capabilities](https://raw.githubusercontent.com/loozhengyuan/hikvision-sdk/master/resources/isapi.pdf#page=196)

```powershell
curl.exe --digest --user admin --max-time 10 -sS -w '\nHTTP %{http_code}\n' 'http://192.168.16.53/ISAPI/Event/notification/subscribeEventCap'
```

### Hikvision support case

Open a case under **My Account → Support → New Case → HikCentral Professional Integration** and include the installed server and OpenAPI build numbers from the system. [Hikvision support case instructions](https://tpp.hikvision.com/pd/GettingStartedGuide.pdf#page=18)

**Subject** — Third-party answer for an existing HikCentral Professional Call Center video intercom call

> Our Sky Haven Flutter resident app connects to our own application backend. We need it to receive and answer the same door-station call that HikCentral Professional V3.0.1.0 routes to its Call Center, then show the gate video, carry audio in both directions, and end the call. The deployment uses the on-premises HikCentral Professional Call Center and needs to retain that route. The site does not use Hik-Connect Team for this flow.
>
> The door station is a DS-KV6113-WPE1(C), firmware V2.2.65 build 231213, with the All-Day Call Schedule Template for Call Center. When the Control Client answers and ends a call, the station reports `ring → onCall → idle`. A direct device ISAPI `callSignal` request with `cmdType: answer` returns `statusCode: 1` while the station stays in `ring`. `callerInfo` remains `idle` during that ring. ISAPI `subscribeEventCap` returns HTTP 404 with `invalidOperation`. With HCNetSDK 6.1.11.40, `NET_DVR_Login_V40` succeeds and `IP_VIEW_DEV_ABILITY` includes `<VideoCall>`. Opening the `NET_DVR_VIDEO_CALL_SIGNAL_PROCESS` channel (`16032`) returns error `23`.
>
> We found media preview and talk URLs in our OpenAPI export and `intercom` in the V3.1.1 permission dictionary. Which supported interface can our backend use to subscribe to incoming Call Center calls and obtain their session IDs, answer or end a specific call, and connect the video and two-way audio for that session? Please provide a working sample for this flow and the minimum HikCentral Professional, OpenAPI, SDK, and device firmware versions, along with the required licenses and partner permissions. If this workflow is supported by a partner-only package, please include its official download location and installation requirements. Please confirm whether an on-premises third-party client is supported on this version.

**API package review** — The two supplied HikCentral Professional OpenAPI exports contain 36 and 246 unique paths. Both expose camera `previewURLs`, camera `talkURLs`, and device `talkURLs`. Neither lists an incoming intercom session, Answer, or End operation. In the V3.1.1 developer guide, `intercom` is a permission in the resource dictionary, and `80050` is the Door Bell Rang alarm category. The guide does not define how to use either value to answer a call. [HikCentral Professional OpenAPI V3.1.1 reference](https://enpinfo.hikvision.com/hkwsen/unzip/20260723200832_95640_doc/index.html)

**Acceptance test** — Press the configured physical bell once and correlate a single incoming call in HikCentral and the integration. Answer through the supported interface, confirm the same station moves to `onCall`, and check that a second client cannot also claim the call. Verify gate video plus microphone and speaker audio in both directions. End the call and confirm the station returns to `idle` and the media session closes.

For the media check, use `GET /ISAPI/System/TwoWayAudio/channels` to find the station's audio channel ID and codec. During a separate answered test call, verify that video plays and that the microphone and speaker work in both directions on the selected media path. The call-control responses leave these media checks pending. [ISAPI two-way audio channel list](https://vcentri.com/load/131/teach/1_01bcb27c9c5b05dc9d2d8e5ff801cf9b9b4e965a.pdf#page=215)

### OpenAPI video and audio checks

From `sky-haven-admin`, use the existing server-side HikCentral OpenAPI settings and an OpenAPI partner authorized for camera lookup, live preview, and two-way audio. Run the checks from a host that can reach HikCentral. For `--intercom-find-camera`, pass a short part of the camera name displayed in HikCentral Live View. The command uses the first 32 characters of longer input because HikCentral applies that limit to the search filter. Confirm the camera belongs to the pilot `DS-KV6113-WPE1(C)` door station and copy its `cameraIndexCode`. [HikCentral OpenAPI video and resource reference](https://enpinfo.hikvision.com/hkwsen/unzip/20260723200832_95640_doc/index.html)

```powershell
npm run hikcentral:check -- --intercom-find-camera "DS-KV6113"
npm run hikcentral:check -- --intercom-check-media "REPLACE_WITH_CAMERA_INDEX_CODE"
```

The **Door Station** call schedule shows a device name and IP address. If the device name
does not match a camera label, look up the camera by the station IP. This matches the IP
in the encoding and access control device inventories and prints camera rows linked to the
matching device IDs. The OpenAPI partner needs permissions to read these resource lists.

```powershell
npm run hikcentral:check -- --intercom-find-camera-ip "192.168.16.53"
```

If the IP is found without a linked camera, check whether the gate video is present in
**HikCentral → Video → Live View** and visible to the OpenAPI partner. The call schedule can
show the station even when that partner cannot see a camera resource for it.

On the pilot HikCentral V3.0.1.0 build, the OpenAPI partner did not see the station at
`192.168.16.53` in its encoding or access control inventory. Camera-name search returned no rows.
Copy an actual `cameraIndexCode` from a verified gate camera result before using `--intercom-check-media`.

`--intercom-check-media` requests the preview and audio URLs and prints whether HikCentral issues them. Stream URLs and authentication fields stay out of the output. Playback, audio in both directions, and joining the ringing Call Center session are separate verification steps. Ask Hikvision for an answer and hang-up operation bound to that session before wiring the mobile Answer button.

### Direct door station media check

While the gate camera ID is pending, check the door station directly from the intercom LAN.
The command prompts once for the station password and prints the video and audio channel IDs
and codecs. It reads the device configuration over ISAPI. [Door station RTSP support](https://www.hikvision.com/content/dam/hikvision/ca/product-tools/DS-KV6113-WPE1C_Datasheet_20250321.pdf#page=2) · [ISAPI audio reference](https://raw.githubusercontent.com/loozhengyuan/hikvision-sdk/master/resources/isapi.pdf#page=123)

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\check-hikvision-isapi-call.ps1 -MediaCapabilities
```

The pilot station returned HTTP 200 for both capability reads. It advertised H.264 on video
channels `101` and `102`, and G.711 μ-law on two-way audio channel `1`.

To verify actual video, open `rtsp://192.168.16.53:554/Streaming/channels/101` in VLC on a
PC on the intercom LAN. Use the station's configured RTSP port if it differs from `554`.
Enter credentials at the player prompt. Channel `102` is the substream. For a separate audio
check, answer a test bell in the HikCentral Control Client and verify that someone at each
end can hear the other. [Hikvision RTSP stream format](https://supportusa.hikvision.com/support/solutions/articles/17000129064-how-do-i-get-my-rtsp-stream-)

### Call context check

The same-session comparison observed `idle → ring` and confirmed `callStatus: ring` after
the caller information was read. Both `callerInfo` responses returned HTTP 200 with identical
values, including device number `88`, type `1`, and `status: idle`. This route returned the
same information before the bell and during the Call Center ring. An identifier for the
active call and a supported Answer operation are still pending for this setup.
[Hikvision caller information endpoint](https://support.wirenboard.com/uploads/short-url/38CCuiD1QmlNZx3GBCEmONd7GH.pdf#page=7)

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\check-hikvision-isapi-call.ps1 -CompareCallerInfo
```

## 1. Confirm the HikCentral call path first

1. For one test station and one test unit, record the door-station model and firmware, HikCentral Professional server and OpenAPI builds, and which target the bell uses. Map the station’s HikCentral resource ID and the configured room or button destination to one Sky Haven `unitId`. Use Sky Haven’s current unit membership to select recipients.
2. In HikCentral, link the station and test room or call recipient. Press the physical bell and use a HikCentral client to prove that the intended call rings, the gate video plays, both people can hear each other, and hanging up at either end terminates the session. Record the chosen call routing and the observed timeout. [HikCentral Professional 3.0 Web Client guide](https://enpinfo.hikvision.com/hkwsen/unzip/20250423135944_00464_doc/index.html)
3. In the **installed** HikCentral Professional OpenAPI portal, open the FutureHub partner’s **Authorized APIs** and compare them with the developer guide for that build. Ask Hikvision or the installer for the inbound call event and a sanitized sample with the vendor call ID, station ID, destination, and timeout. Also ask for the supported third-party actions to answer, receive video, send and receive audio, and terminate that same call, including required permissions, SDK, or license. Prove this against the pilot station. The public Professional OpenAPI overview documents general event and video capabilities. Availability of third-party control for this incoming call still needs confirmation for the installed build. [HikCentral Professional integration](https://tpp.hikvision.com/HCPIntegration)
4. Keep HikCentral Professional as the call source when answering its existing Call Center call is required. Use the following alternatives to test mobile reception or to evaluate a different call route.

### Alternative mobile call paths

- **HikCentral Mobile** uses the existing HikCentral server and Call Center schedule. Sign in on the intercom LAN with a HikCentral user assigned to receive that station's calls. In **System Configuration → Calling Settings → Call Recipients**, verify the user, station, and receiving schedule. Allow notifications and microphone access on the phone. Press the bell once and check Answer, video, audio in both directions, and End Call. Hikvision documents these functions for its mobile client. Availability on the installed build still needs a pilot. [မြန်မာလို ဖုန်းစမ်းသပ်နည်း](HIKCENTRAL_MOBILE_CALL_TEST_MY.md) · [HikCentral Mobile manual for V3.0.1](https://enpinfo.hikvision.com/hkwsen/unzip/20250919145029_79929_doc/index.html) · [Mobile client intercom features](https://www.hikvision.com/content/dam/hikvision/pt-br/data-sheets/HikCentral-Professional-Mobile-Client-_Feature_20200720.PDF#page=13) · [V3.0.1 Calling Settings](https://enpinfo.hikvision.com/hkwsen/unzip/20260306103729_84706_doc/index.html)
- **Hik-Connect** is a phone app that the DS-KV6113-WPE1(C) can call directly. For a test on this route, check the station's Hik-Connect platform access and app-call configuration. **Hik-Connect Team** also documents a partner integration for incoming calls, video, and two-way audio using its OpenAPI and Hikvision UIKit (WASM). Confirm the station, region, and intended Flutter integration with Hikvision before committing to this route. [Door station datasheet](https://www.hikvision.com/content/dam/hikvision/pl/firmware/DS-KV6113-WPE1C_Datasheet_20250321.pdf#page=1) · [Hik-Connect Team integration](https://tpp.hikvision.com/products/HC-Integration)
- **SIP and WebRTC** can route the station's button to a SIP PBX and then to Sky Haven Mobile through a gateway. The pilot station returned HTTP 200 with `Private` and `StandardSIP` protocol modes and a Standard SIP server capability on firmware `V2.2.65 build 231213`. The PBX handles its own call with this route. [Hikvision SIP capability reference](https://open.hikvision.com/hardware/v2/08%E5%8D%8F%E8%AE%AE%E9%80%8F%E4%BC%A0/%E5%8F%AF%E8%A7%86%E5%AF%B9%E8%AE%B2.html)

### Asterisk pilot on Windows Docker Desktop

The pilot uses Docker Desktop in Linux-container mode with its WSL2 backend. Docker binds UDP `5062` for SIP and `16000–16031` for media to the Windows LAN address. The Asterisk configuration advertises that address in SIP signaling and media offers. Keep the ports on the private LAN and use a stable Windows LAN IP stored in the pilot's own `.env`. [Docker Desktop networking](https://docs.docker.com/desktop/features/networking/) · [Asterisk PJSIP NAT configuration](https://docs.asterisk.org/Configuration/Channel-Drivers/SIP/Configuring-res_pjsip/Configuring-res_pjsip-to-work-through-NAT/)

From the repository root, create the pilot's local settings and two private password files. The project root `.env` serves the existing Next.js app, so put the Asterisk settings under `deploy/asterisk-pilot`. Open the copied `.env` and set `SIP_LAN_IP` to this Windows machine's LAN IPv4 address before starting the container.

```powershell
Set-Location .\deploy\asterisk-pilot
if (!(Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try {
    foreach ($secretFile in '.env.gate-password', '.env.receiver-password') {
        if (!(Test-Path -LiteralPath $secretFile)) {
            $secretBytes = New-Object byte[] 10
            $rng.GetBytes($secretBytes)
            $secret = 'A' + [Convert]::ToBase64String($secretBytes).TrimEnd('=').Replace('+', 'K').Replace('/', 'Z') + '9'
            [IO.File]::WriteAllText((Join-Path (Get-Location).Path $secretFile), $secret)
        }
    }
} finally {
    $rng.Dispose()
}
docker compose up --build -d --wait
docker compose exec --user asterisk pbx asterisk -C /run/asterisk/asterisk.conf -rx 'pjsip show contacts'
```

1. Register a video-capable LAN SIP client as `6200`, with the receiver password, the Windows LAN IP as its server, and UDP port `5062`. Confirm the contact appears. [MicroSIP desktop test client](https://www.microsip.org/)
2. Record the gate's call route and SIP settings for restoration. Configure its Standard SIP server with the same Windows LAN IP and `5062`, use `6100` as the extension and registration username, and enter the gate password. After `6100` registers, route the test button through the VoIP gateway to `6200`. The registration account identifies the gate, and the button number identifies the receiver. [Hikvision door station SIP example](https://cctvireland.ie/pdf/HIKVision_2nd_Villa_Door_Station_v2_Intercom_Doorbell.pdf#page=8)
3. Press the gate bell and answer on the registered client. Verify gate video, audio in both directions, and hang-up from both sides. Use `core show channels` through the same Asterisk console command to confirm that completed calls clear. Restore the recorded gate settings after the test window and verify the original HikCentral call.

This pilot verifies a SIP call from the gate through Asterisk. Sky Haven Mobile still needs a resident-authorized notification and media connection for that call. The pilot container has two authenticated SIP endpoints and one route from the gate to the test receiver.

### Outbound indoor call through HikCentral Web Client

The operator confirmed that the Web Client's **Call & Talk** page can call `Monitor` at location `1#1#1#1#201` by using the phone icon in the **Indoor Station** list. The row showed no linked person. The Web Client can start this call without a press of the gate bell. The pilot still needs a check of both audio directions after answering. The public Professional OpenAPI V3.1.1 endpoint list includes preview and talk URLs. An API to initiate the Web Client's outbound call and obtain its Answer and End state has yet to be identified. [HikCentral Call & Talk](https://enpinfo.hikvision.com/hkwsen/unzip/20230830144955_12918_doc/GUID-961AD027-7C4B-4E00-BCF3-1FE4D43883BF.html) · [HikCentral Professional OpenAPI](https://enpinfo.hikvision.com/hkwsen/unzip/20260723200832_95640_doc/index.html)

### One bell press to the indoor monitor and Sky Haven

The requested call starts at the DS-KV6113-WPE1(C) bell and rings both Room 201's DS-KH6320-WTE1 monitor and Sky Haven. The answering endpoint needs gate video and two-way audio with the visitor. The pilot assumes either endpoint can answer and the other ring clears when the call is answered. Confirm whether both endpoints also need to join the conversation together.

The current HikCentral schedule routes the button to the Call Center. HikCentral documents choosing an indoor station or Call Center by schedule. The Sky Haven status API can already read the pilot door station's ringing state. A supported interface to take the same call from Sky Haven is still needed. A Hik-Connect forwarding test can verify the vendor's phone and indoor monitor behavior. A SIP ring group is another candidate if Sky Haven must answer, subject to registering both devices and verifying their video and audio with the app. [HikCentral call schedules](https://enpinfo.hikvision.com/hkwsen/unzip/20230830144955_12918_doc/GUID-986A0FB3-C605-4114-8692-23FEA4AF6BB1.html) · [Hikvision indoor forwarding settings](https://www.hikvision.com/content/dam/hikvision/products/S000000001/S000000083/S000000129/S000000130/OFR000164/M000040060/Configuration_Manual/UD22939B-A_Baseline_Video-Intercom-Indoor-Station-R0-Platform_Configuration-Guide_V2.1.14_20221117.pdf#page=40) · [Asterisk Dial](https://docs.asterisk.org/Asterisk_22_Documentation/API_Documentation/Dialplan_Applications/Dial/)

For acceptance, make two separate calls with one bell press each. Answer the first on the monitor and the second in Sky Haven. In each call, verify that the other endpoint stops ringing, the answering endpoint shows the gate camera, each side can hear the other, and either side can end the call.

### Direct indoor monitor pilot on Windows

The [SDK probe](../scripts/check-hikvision-intercom.py) can place a call directly to an indoor monitor. Use the monitor's LAN IPv4 address, SDK port, configured room number and any configured building, unit or floor numbers. The probe prompts for the monitor password locally. The DS-KH6320-WTE1 has a microphone and speaker and requires a separate video source. For the pilot, use the existing gate camera as that source. [Monitor datasheet](https://assets.hikvision.com/prd/normal/all/doc/m000040060/DS-KH6320-WTE1_Datasheet_20260429.pdf#page=2) · [Hikvision SDK calling process](https://www.hikvisioneurope.com/eu/portal/portal/Technology%20Partner%20Program/02-Solutioins%20of%20Hikvision%20product%20integration/Video%20Intercom%20Integration%20Solution.pdf#page=10)

```powershell
python .\scripts\check-hikvision-intercom.py --sdk-lib 'C:\path\to\SDK\lib' `
  --host 192.168.16.54 --call-monitor --video-host 192.168.16.53 --isapi-fallback
```

`--call-monitor` reads the monitor's room number via the SDK. Supply `--room` and the configured `--floor` if that read fails. Add `--building` and `--unit` where the monitor has those values configured. Use Windows x64 Python with Tk support in an interactive Windows desktop session. Enter both device passwords locally, then press **Answer** on the monitor. The PC should open the gate video and start two-way audio with the monitor. Check both audio directions and end the call from either side. The SDK load and simulated call-state checks passed. Ring, Answer and media still require a physical monitor test before building the Sky Haven app integration.

On the DS-KH6320-WTE1 at `192.168.16.54` with firmware `V2.2.20 build 230601`, SDK login succeeded and read room `201`, floor `1`, device index `0`. The monitor reported `<VideoCall>` in its capability XML and rejected the SDK call channel `16032` with `NET_DVR_NOSUPPORT` (`23`). The monitor's ISAPI call capability response did not advertise `request`, so the probe sent no call command on that path. The hardware run ended before ringing, Answer or media. [SDK error definitions](https://open.hikvision.com/hardware/definitions/NET_DVR_GetErrorMsg.html) · [ISAPI call capability schema](https://support.wirenboard.com/uploads/short-url/38CCuiD1QmlNZx3GBCEmONd7GH.pdf#page=28)

### 3CX SIP pilot

The Admin receiver has been retired. See the [3CX mobile handoff](3CX_MOBILE_HANDOFF.md) for the current gate and receiver plan. The following Docker instructions describe a separate legacy pilot.

#### Direct UDP test for the Sky Haven browser

For the site test without an SBC, use the following overrides in `deploy/asterisk-pilot/.env` with the dedicated bridge credentials. The registrar stays in the SIP URI and the UDP destination is pinned to the PBX. The PBX must permit remote registration. This test does not change 3CX policy or configure NAT traversal.

```dotenv
SIP_3CX_DIRECT=1
SIP_3CX_REGISTRAR=sm-myanmar.3cx.asia
SIP_3CX_REGISTRAR_PORT=5060
SIP_3CX_PEER_IP=42.156.32.8
SIP_3CX_PEER_PORT=5060
SIP_3CX_GATE_EXTENSION=610
SIP_3CX_EXTENSION=630
```

Use the Docker launch commands in step 3 below. After registration, connect the local browser as 6300 and call 630 from gate 610. Test both audio directions and video separately. If the PBX rejects registration or media fails, switch back to `SIP_3CX_DIRECT=0`, set the private SBC peer and port, and recreate the pilot. Keep the router's inbound ports closed.

#### Test the 3CX phone and the Admin browser together

Use a test Ring Group with **Ring All**. For example, have gate extension 6100 dial group 6299. Add phone extension 6200 (signed in on the 3CX app) and a separate Sky Haven bridge extension 6250. Use unused numbers of the site's configured length. Preserve the current gate destination before changing it. The bridge expects the original gate extension as caller ID. The bridge uses UDP with a local PBX or a private SBC reachable from the pilot PC.

1. In `deploy/asterisk-pilot/.env`, set `SIP_3CX_GATE_EXTENSION=6100`, `SIP_3CX_EXTENSION=6250`, the **bridge** authentication ID, registrar and peer IP/ports from the 3CX provisioning screen. Put only the bridge SIP password in `deploy/asterisk-pilot/.env.3cx-password`. Keep the existing LAN and browser pilot settings. Extension 6300 belongs to the local Asterisk browser receiver.
2. In the Admin root `.env`, set `INTERCOM_3CX_BROWSER_ENABLED=1` and restart Admin. For optional call monitoring add the HTTPS origin, client ID and secret described below, `INTERCOM_3CX_GATE_EXTENSION=6100`, `INTERCOM_3CX_RECEIVER_EXTENSION=6200` and `INTERCOM_3CX_BROWSER_EXTENSION=6250`. Authorize both receiving extensions in Call Control. SIP can operate without these API credentials.
3. Start Docker Desktop on the bridge PC. From the repository root run the following in PowerShell. Starting the overlays may recreate the pilot PBX. If the existing pilot also serves the mobile overlay, keep `-f compose.mobile.yaml` before `up` to retain it. Use a test window with no active calls.

```powershell
npm ci --prefix deploy/asterisk-pilot/web
Push-Location deploy/asterisk-pilot
docker compose -f compose.yaml -f compose.webrtc.yaml -f compose.3cx.yaml up --build -d --wait
Pop-Location
npm run 3cx:receiver
```

4. On the same PC, open Admin → Video Communication → Open browser receiver, enter the local browser password and connect. Keep the tab open. Test two gate calls, answering once on each device. Verify the other stops ringing, audio works both ways, video moves and hang-up clears the call. The Admin monitor polls the PBX for calls from the configured gate only. Idle means no matching call was reported. It does not verify device registration or media. The camera preview in Admin tests the local webcam.

#### Test only the phone

The gate initiates a new SIP call via 3CX for this pilot. Set up a dedicated receiver and test it on 3CX before changing the bell destination.

For a fresh Windows installation, use the signed 3CX Windows PBX installer. In the 3CX customer portal choose an **On Premise** deployment and save its configuration file. The installer exposes a setup wizard on port `5015` for uploading that file. Use the resulting Admin Console to configure the extensions below. [3CX Windows installation guide](https://www.3cx.com/docs/manual/phone-system-installation-windows/)

1. In **3CX Admin → Users**, create two unused extensions for the gate and the pilot receiver. Use numbers that match the site's extension length. For the gate user go to **IP Phone → Configure a phone → I will configure the phone myself**. Use the local LAN or VPN option for an on-premises PBX. 3CX documents using a site SBC or router phone with a cloud PBX. Use the SIP host and port displayed by 3CX and copy the authentication ID and SIP password to the installer through a private channel. Sign in to the 3CX mobile app as the pilot receiver. [3CX manual phone configuration](https://www.3cx.com/docs/manual/create-extensions/)
2. In the door station web client, record the current call protocol, button destination and any VoIP settings for restoration. In **SIP/VoIP Gateway**, enter the 3CX SIP host and port. Enter the 3CX gate authentication ID in **Register User Name**, its SIP password in **Registration Password**, and the **gate extension number** in **Number**. Confirm the registration status before configuring the button to call the **receiver extension number** via VoIP. Menu names vary by firmware. [Hikvision SIP setup](https://cctvireland.ie/pdf/HIKVision_2nd_Villa_Door_Station_v2_Intercom_Doorbell.pdf#page=8)
3. Press the gate bell once. On the 3CX mobile app, answer and verify video, audio from gate to phone, and audio from phone to gate. Hang up and confirm the call clears. If voice works and video is missing, check that the SIP call offers H.264 and test the 3CX mobile app first. The installed door station exposes H.264 live channels, and SIP video negotiation needs its own test. Restore the recorded door settings after an evaluation window and verify the original HikCentral route with a second bell press. [DS-KV6113 3CX community report](https://www.3cx.com/community/threads/integrate-hikvision-doorbell-in-3cx.134808/)

For the optional `sky-haven-admin` API diagnostic, create a **Call Control** client in **3CX Admin → Integrations → API** and add the pilot receiver extension to its monitored extensions. The current 3CX guide requires AI Edition with at least eight simultaneous calls for Call Control. Set `INTERCOM_3CX_ORIGIN` to the console's HTTPS origin with its trusted certificate. Set `INTERCOM_3CX_CLIENT_ID`, `INTERCOM_3CX_CLIENT_SECRET`, `INTERCOM_3CX_GATE_EXTENSION` and `INTERCOM_3CX_RECEIVER_EXTENSION` in the local `.env`. [3CX Call Control configuration](https://www.3cx.com/docs/call-control-api/)

```powershell
node --env-file=.env --import tsx scripts/check-3cx-intercom.ts --watch
```

The [read-only diagnostic](../scripts/check-3cx-intercom.ts) observes 3CX call state for this gate and receiver. While it is watching, press the physical bell, then answer and end in 3CX Mobile. The API documents Answer for route points or devices reporting direct control. Its media endpoint carries PCM audio. Sky Haven Mobile video needs a separately validated SIP/WebRTC or gate video connection, along with resident authorization. [3CX Call Control endpoint reference](https://www.3cx.com/docs/call-control-api-endpoints/)

#### Sky Haven browser Answer test

The local [browser receiver](../deploy/asterisk-pilot/web/index.html) answers extension `6300` over WebRTC. Asterisk bridges the incoming SIP call and passes H.264 through when the caller offers a compatible profile. The microphone starts when the browser operator clicks **Answer**. Start with the loopback page on the same Windows PC as Docker. The browser test requires npm and Docker Desktop in Linux-container mode. [Asterisk WebRTC configuration](https://docs.asterisk.org/Configuration/WebRTC/Configuring-Asterisk-for-WebRTC-Clients/) · [Asterisk video capabilities](https://docs.asterisk.org/Operation/Asterisk-Audio-and-Video-Capabilities/)

1. In `deploy/asterisk-pilot`, use the existing LAN `.env` and SIP password files. Create `.env.browser-password` with a unique password of 16 to 64 letters or digits. To check only the local bridge, start `docker compose -f compose.yaml -f compose.webrtc.yaml up --build -d --wait`. The existing local gate route to `6200` will also ring `6300` while the WebRTC overlay is enabled.
2. To receive the real 3CX call, provision a **dedicated Sky Haven extension** and add it to the existing gate Ring Group with the monitor. In the pilot `.env`, set `SIP_3CX_EXTENSION`, `SIP_3CX_GATE_EXTENSION`, `SIP_3CX_AUTH_ID`, `SIP_3CX_REGISTRAR` and `SIP_3CX_PEER_IP`. `SIP_3CX_PEER_IP` is the fixed, private IPv4 address of the on-premises/VPN registrar or local SBC/router phone. For a remote proxy, use the 3CX SIP registrar hostname separately. Set the ports from manual provisioning when they differ from `5060`. Put the extension's SIP password in `.env.3cx-password` and start `docker compose -f compose.yaml -f compose.webrtc.yaml -f compose.3cx.yaml up --build -d --wait`. `pjsip show registrations` should show `sky-haven-3cx-registration` as `Registered`. The bridge accepts calls from the configured peer addressed to the pilot extension with the gate extension as caller ID. [3CX manual provisioning](https://www.3cx.com/docs/manual/create-extensions/)
3. In `deploy/asterisk-pilot/web`, run `npm ci` and `npm start`. Open `http://127.0.0.1:8090/` and connect with `.env.browser-password`. Press the bell and confirm that both the monitor and the Sky Haven browser receiver ring. Answer in Sky Haven. Verify moving gate video, audio in both directions, and that the monitor stops ringing. End the call and repeat with the monitor answering. Check that the browser returns to ready and the microphone closes.

The browser pilot establishes the media path independently of Sky Haven resident sign-in and Flutter push notifications. Treat a registered endpoint as a signaling check. Validate video playback and both audio directions separately on the real gate.

The local synthetic call registered extension `6300`, rang the browser, connected on **Answer**, passed audio RTP in both directions through Asterisk Echo, and negotiated H.264 as receive-only. **Hang Up** ended the SIP session and released the microphone. The test offered H.264 without sending video frames. Live gate video and the 3CX ring group remain to be tested with the site's dedicated Sky Haven extension.

### Sky Haven server relay

For the Sky Haven app, the phone uses the existing project HTTPS origin, `https://skyhaven.futurehubmyanmar.com`, documented in the [sky-haven-admin EC2 guide](EC2_DEPLOYMENT.md). With the proposed `/api/mobile/intercom/...` routes, the backend would handle resident authentication and call state, send the ring notification, and provide a WebRTC session through a media gateway. Keep the HikCentral connection and credentials at the backend or the site connector.

On EC2, Caddy forwards the project domain to the `sky-haven-admin` Next.js app. The backend and media gateway need a private network route to the relevant HikCentral services at the site. Use a site-to-site VPN or a connector running on the intercom LAN. Verify reachability for call control and media from the deployed backend and gateway. For the official HikCentral Mobile app test, use a reachable HikCentral address. [EC2 Caddy configuration](../deploy/ec2/Caddyfile) · [HikCentral WAN access](https://enpinfo.hikvision.com/hkwsen/unzip/20230830144955_12918_doc/GUID-E3A713A8-BC04-4E31-A287-C6E990E2F070.html)

The relay design still requires a supported upstream interface for answering and ending the same HikCentral Call Center call, and a verified video and audio connection for that call. The project domain and network route alone do not establish call control. The mobile API below is a proposed contract.

## 2. Give the mobile developer these API details

Send the **Sky Haven HTTPS staging base URL**, the OpenAPI file, and a test resident login for the pilot unit through your usual credential-sharing channel. Flutter can reuse the existing Dio `Api` client and its resident `Authorization: Bearer <token>` header. Generate a random UUID per app installation and persist it. Register at sign-in, update the registration when the push token changes, and unregister before clearing auth on logout. On the server, bind the installation to the authenticated resident and re-check membership when registering, ringing, answering, negotiating media, and ending calls. Keep HikCentral credentials, private addresses, and vendor identifiers on the server.

| Method and path under `/api/mobile/intercom` | When Flutter uses it |
| --- | --- |
| `PUT /devices/{installationId}` | Register the Android FCM token or iOS PushKit token. Repeat with the new token after rotation. |
| `DELETE /devices/{installationId}` | Stop ringing this installation on sign-out. |
| `GET /calls` | Recover eligible ringing calls and this installation’s current call at launch/resume. |
| `GET /calls/{callId}` | Read current call state during ringing, connecting, or an active call. |
| `POST /calls/{callId}/answer` | Claim the call for this installation and get short-lived WebRTC ICE/TURN settings. |
| `POST /calls/{callId}/media` | Exchange a WebRTC SDP offer for the gateway’s SDP answer. |
| `POST /calls/{callId}/end` | Dismiss this phone’s ring with `decline` or end the call from the answering phone with `hangup`. |

Send `X-Installation-Id: <installation UUID>` on call requests. Use a new UUID in `Idempotency-Key` for each intentional action and reuse the same key and body when retrying that request. If a claim request times out, retry with the original key.

| API result | Mobile behavior |
| --- | --- |
| `401 UNAUTHENTICATED` | End local call UI and return to the existing sign-in flow. |
| `403 INSTALLATION_NOT_REGISTERED` | Register the installation again using the current push token. |
| `403 NO_ASSIGNED_UNIT` or `404 CALL_NOT_FOUND` | Dismiss the ring. |
| `409 ANSWERED_ELSEWHERE` | Dismiss the ring and show “Answered on another device.” |
| `409 CALL_STATE_CONFLICT` or `409 IDEMPOTENCY_CONFLICT` | Read current call state before taking another action. |
| `410 CALL_ENDED` | Dismiss the ring or close media if already connected. |
| `503 INTERCOM_UNAVAILABLE` | Show the call as unavailable and refresh its state while the call UI is open. |

Both Android and iOS use this incoming push payload. `callId` is a Sky Haven UUID that can also be used for CallKit. Push expiry must match the call’s actual ring deadline.

```json
{
  "type": "intercom.incoming",
  "callId": "41298e8f-2f5e-4cba-8856-17bf091678ee",
  "stationLabel": "Main Gate",
  "expiresAt": "2026-12-14T10:30:30+06:30"
}
```

### Flutter call flow

1. Register the FCM token on Android (`platform: "android"`) and the VoIP PushKit token on iOS (`platform: "ios"`). Use a user-visible high-priority FCM message for the ring and Android Telecom for call integration. On iOS, report a VoIP push to CallKit promptly as required by PushKit and check call state asynchronously. Link the iOS call action to the Flutter session. [Android Telecom](https://developer.android.com/develop/connectivity/telecom/voip-app) · [FCM message priority](https://firebase.google.com/docs/cloud-messaging/android-message-priority) · [Apple PushKit and CallKit](https://developer.apple.com/documentation/pushkit/responding-to-voip-notifications-from-pushkit)
2. Deduplicate incoming pushes by `callId`. Check the server state after receiving the push. In the pilot, poll call detail about every two seconds while the call UI is open, including when it opened from the lock screen. Stop when the UI closes or the call ends. Let the server state dismiss calls answered on another device and calls cancelled by the station. Use PushKit for the initial incoming call and the existing network connection for later state updates. [Apple VoIP call state guidance](https://developer.apple.com/documentation/pushkit/responding-to-voip-notifications-from-pushkit)
3. On **Answer**, request microphone access if needed, then call `/answer` and show **Connecting**. Set up WebRTC with the returned ICE servers, local microphone audio in `sendrecv`, and gate video in `recvonly`. Gather local ICE candidates and send the complete SDP offer to `/media` within `connectBy`. Apply the returned SDP answer and render the remote video and audio. Show **Connected** once the backend is `active` and WebRTC is connected. This contract uses one complete SDP exchange per call. A network interruption that loses the session ends the pilot call.
4. On **Decline**, stop ringing on this phone. Other eligible phones can still answer. On **Hang up**, close the WebRTC connection and stop the microphone, then update the backend through `/end`. Also close the media session when the station ends the call, the backend reports a terminal state, or the user signs out.

## 3. Backend implementation handoff

- Implement the proposed call endpoints as Next.js route handlers under `src/app/api/mobile/intercom/`. Reuse `requireResident` and `requireUnit` from `src/lib/server/mobile-auth.ts` and the server-side HikCentral OpenAPI client where the vendor interface uses its signing scheme. The existing resident `POST /api/mobile/fcm-token` stores one token per resident. For the proposed multi-phone call flow, registration needs tokens scoped to each installation, including iOS VoIP tokens for PushKit. Keep the existing resident notification route available for its current callers. [Resident readiness route](../src/app/api/mobile/intercom/route.ts) · [Resident FCM route](../src/app/api/mobile/fcm-token/route.ts) · [HikCentral OpenAPI client](../src/lib/server/hikcentral/openapi.ts)
- Receive callbacks over a trusted server-to-server connection using the authentication supported by the installed vendor integration. Deduplicate the vendor call ID in the scope that owns it, map the station and destination to one unit, and expire ringing at the vendor’s deadline. Persist the call and notification dispatch so a retried callback cannot create multiple calls. Prioritize dispatch and drop expired rings.
- Use an atomic claim so one installation wins. State flows from `ringing` to `connecting` to `active`, and `ended` is terminal. While `connecting`, only the claimant may exchange SDP. Issue credentials scoped to that call. The media gateway bridges WebRTC to the verified HikCentral call and provides video downlink plus two-way audio. Mark `active` after the vendor confirms answer and the bridge has established its session. If the claim expires or provider outcome is uncertain, terminate the attempt or reconcile it with HikCentral before a retry can answer again. A repeated request with the same key returns its original outcome while valid. When the call ends, retries that could re-open media return `410`.
- Reject unauthorized call IDs with `404`. Keep SDP, TURN credentials and push tokens out of application logs. Return `Cache-Control: private, no-store` on call and media responses. End abandoned sessions on expiry and return the confirmed end reason to Flutter. Return `503` while intercom is unavailable. Deploy behind a pilot allowlist for one station and one unit.

## 4. Pilot tests

| Test | Pass condition |
| --- | --- |
| Bell press with app open, backgrounded, and phone locked | The mapped unit rings on both pilot platforms. An unrelated unit receives nothing. |
| Real call on Wi-Fi, then on mobile data | The resident sees the gate camera. Each side can hear the other. End from each side in separate calls. |
| Two phones for one unit | One phone can dismiss its ring while the other keeps ringing. On a separate call, simultaneous answers connect only one phone and clear the other’s ring. |
| Delayed push, repeated callback, timeout, and reconnect | A delayed push does not reopen an expired call. The same vendor call rings once per device. The UI and microphone close when the call expires or ends. |
| Wrong resident, signed-out device, invalid media attempt | A different unit cannot fetch the call or join media. A signed-out device stops receiving calls. An unclaimed device cannot exchange SDP. |

The vendor evidence needed to proceed is the exact station model and firmware, the installed HikCentral/OpenAPI version, and the permitted incoming-call/answer/media/termination interfaces or matching SDK documentation. Share those details and sanitized samples with the backend developer through the project’s normal handoff channel.
