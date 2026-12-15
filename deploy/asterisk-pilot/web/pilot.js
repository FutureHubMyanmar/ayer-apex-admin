import { Web } from "/sipjs/index.js";

const form = document.querySelector("#registration");
const password = document.querySelector("#password");
const connect = document.querySelector("#connect");
const answer = document.querySelector("#answer");
const end = document.querySelector("#end");
const status = document.querySelector("#status");
const media = document.querySelector("#media");
const video = document.querySelector("#gate-video");
let client;
let callState = "idle";

async function registrationFailed(registration, message) {
  if (client !== registration) return;
  client = undefined;
  connect.disabled = false;
  updateCall("idle", message);
  await registration.disconnect().catch(() => {});
}

function updateCall(state, message) {
  callState = state;
  status.textContent = message;
  answer.disabled = state !== "ringing";
  end.disabled = state !== "active" && state !== "ringing";
  end.textContent = state === "ringing" ? "Decline" : "Hang Up";
  if (state !== "active") media.textContent = "";
}

function showMedia(stream) {
  const audio = stream?.getAudioTracks().some((track) => !track.muted && track.readyState === "live");
  const picture = video.videoWidth > 0;
  media.textContent = `${audio ? "Remote audio active" : "Waiting for remote audio"} · ${picture ? "Gate video playing" : "Waiting for gate video"}`;
}

async function receiveGateVideo(description) {
  if (description.type !== "answer" || !description.sdp) return description;
  const sections = description.sdp.split(/(?=^m=)/m);
  const sdp = sections.map((section) => {
    if (!section.startsWith("m=video ")) return section;
    return section.replace(/^a=(sendrecv|sendonly)(?=\r?$)/gm, (_, direction) => (
      direction === "sendrecv" ? "a=recvonly" : "a=inactive"
    ));
  }).join("");
  return { ...description, sdp };
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (client) return;
  connect.disabled = true;
  updateCall("idle", "Connecting to the local intercom gateway…");
  const registration = new Web.SimpleUser("ws://127.0.0.1:8088/ws", {
    aor: "sip:6300@127.0.0.1",
    media: { constraints: { audio: true, video: false }, remote: { video } },
    userAgentOptions: {
      authorizationUsername: "6300",
      authorizationPassword: password.value,
      logLevel: "warn",
    },
    delegate: {
      onCallReceived: () => updateCall("ringing", "Incoming gate call"),
      onCallAnswered: () => {
        updateCall("active", "Call connected");
        const stream = registration.remoteMediaStream;
        showMedia(stream);
        stream?.getTracks().forEach((track) => {
          track.addEventListener("unmute", () => {
            if (callState === "active") showMedia(stream);
          });
        });
        video.play().catch(() => { media.textContent = "Press Play on the video to start playback."; });
      },
      onCallHangup: () => updateCall("idle", "Call ended. Ready for the next gate call."),
      onRegistered: () => updateCall("idle", "Extension 6300 registered. Waiting for a gate call."),
      onServerDisconnect: (error) => {
        if (error) void registrationFailed(registration, "Gateway connection lost. Enter the pilot password to reconnect.");
      },
    },
  });
  client = registration;
  password.value = "";
  try {
    await registration.connect();
    await registration.register({
      requestDelegate: {
        onReject: (response) => {
          void registrationFailed(registration, `Gateway rejected registration (${response.message.statusCode}).`);
        },
      },
    });
  } catch (error) {
    await registrationFailed(registration, `Could not register: ${error.message}`);
  }
});

answer.addEventListener("click", async () => {
  if (!client || callState !== "ringing") return;
  const registration = client;
  updateCall("connecting", "Answering. Allow microphone access if prompted.");
  try {
    await registration.answer({ sessionDescriptionHandlerModifiers: [receiveGateVideo] });
  } catch (error) {
    if (callState === "connecting") updateCall("ringing", `Could not answer: ${error.message}`);
  }
});

end.addEventListener("click", async () => {
  if (!client || !["active", "ringing"].includes(callState)) return;
  try {
    await (callState === "ringing" ? client.decline() : client.hangup());
  } catch (error) {
    status.textContent = `Could not end the call: ${error.message}`;
  }
});

video.addEventListener("resize", () => {
  if (callState === "active") showMedia(client?.remoteMediaStream);
});
connect.disabled = false;
