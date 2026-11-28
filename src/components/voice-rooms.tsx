"use client";

// Voice rooms: talk about ideas or look for a co-founder. Sound goes live through
// LiveKit; this app records nothing. People join with the microphone off.
import { useCallback, useEffect, useRef, useState } from "react";
import { HeadphonesIcon, MicIcon, MicOffIcon, PhoneOffIcon, Volume2Icon } from "lucide-react";
import type { Room } from "livekit-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VOICE_ROOMS, participantFor, roomName, type VoiceRoomId } from "@/lib/voice/rooms";
import { voiceSettings } from "@/lib/voice/settings";
import { initials } from "@/lib/event-presentation";
import { cn } from "@/lib/utils";

// Next.js copies these into the browser code, so they are public by design.
const settings = voiceSettings(
  process.env.NEXT_PUBLIC_LIVEKIT_TOKEN_SERVER_ID ?? "",
  process.env.NEXT_PUBLIC_LIVEKIT_TOKEN_URL ?? "",
);

interface Person {
  id: string;
  name: string;
  you: boolean;
  speaking: boolean;
  muted: boolean;
}

type Status = "idle" | "connecting" | "connected" | "reconnecting";

export function VoiceRooms({ name }: { name: string }) {
  const [active, setActive] = useState<VoiceRoomId | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [people, setPeople] = useState<Person[]>([]);
  const [micOn, setMicOn] = useState(false);
  const [needsSound, setNeedsSound] = useState(false);
  const [problem, setProblem] = useState("");
  const room = useRef<Room | null>(null);
  const speakers = useRef<HTMLDivElement>(null);
  // Counts join attempts, so a slow older one cannot take over.
  const attempt = useRef(0);

  const reset = useCallback(() => {
    room.current = null;
    speakers.current?.replaceChildren();
    setActive(null);
    setStatus("idle");
    setPeople([]);
    setMicOn(false);
    setNeedsSound(false);
  }, []);

  const leave = useCallback(() => {
    attempt.current += 1;
    void room.current?.disconnect();
    reset();
  }, [reset]);

  // Leaving the page (or logging out) ends the call and frees the microphone.
  useEffect(
    () => () => {
      attempt.current += 1;
      void room.current?.disconnect();
    },
    [],
  );

  async function join(id: VoiceRoomId) {
    if (settings.source === "off") return;
    leave();
    const mine = attempt.current;
    setProblem("");
    setActive(id);
    setStatus("connecting");
    let joining: Room | null = null;
    try {
      // Loaded only when someone wants to talk.
      const { Room: LiveKitRoom, RoomEvent, Track, TokenSource } = await import("livekit-client");
      const source =
        settings.source === "development"
          ? TokenSource.developmentTokenServer(settings.id)
          : TokenSource.endpoint(settings.url);
      const { serverUrl, participantToken } = await source.fetch({
        roomName: roomName(id),
        ...participantFor(name, crypto.getRandomValues(new Uint32Array(3)).join("")),
      });
      if (mine !== attempt.current) return;

      const current = new LiveKitRoom();
      joining = current;
      const refresh = () => {
        if (mine !== attempt.current) return;
        setPeople(
          [current.localParticipant, ...current.remoteParticipants.values()].map((p) => ({
            id: p.identity,
            name: p.name || "Guest",
            you: p === current.localParticipant,
            speaking: p.isSpeaking,
            muted: !p.isMicrophoneEnabled,
          })),
        );
        setMicOn(current.localParticipant.isMicrophoneEnabled);
      };
      for (const event of [
        RoomEvent.ParticipantConnected,
        RoomEvent.ParticipantDisconnected,
        RoomEvent.ParticipantNameChanged,
        RoomEvent.ActiveSpeakersChanged,
        RoomEvent.TrackMuted,
        RoomEvent.TrackUnmuted,
        RoomEvent.TrackPublished,
        RoomEvent.TrackUnpublished,
        RoomEvent.LocalTrackPublished,
        RoomEvent.LocalTrackUnpublished,
      ]) {
        current.on(event, refresh);
      }
      current
        .on(RoomEvent.TrackSubscribed, (track) => {
          // Only sound is played, even if someone else's app sends video.
          if (track.kind === Track.Kind.Audio) speakers.current?.append(track.attach());
          refresh();
        })
        .on(RoomEvent.TrackUnsubscribed, (track) => {
          for (const element of track.detach()) element.remove();
          refresh();
        })
        .on(RoomEvent.AudioPlaybackStatusChanged, () => setNeedsSound(!current.canPlaybackAudio))
        .on(RoomEvent.Reconnecting, () => setStatus("reconnecting"))
        .on(RoomEvent.Reconnected, () => setStatus("connected"))
        .on(RoomEvent.Disconnected, () => {
          if (mine !== attempt.current) return;
          setProblem("The connection to the room ended.");
          reset();
        });

      await current.connect(serverUrl, participantToken);
      if (mine !== attempt.current) {
        void current.disconnect();
        return;
      }
      room.current = current;
      setStatus("connected");
      setNeedsSound(!current.canPlaybackAudio);
      refresh();
    } catch (error) {
      console.error(error);
      void joining?.disconnect();
      if (mine !== attempt.current) return;
      reset();
      setProblem("Could not join the room. Check your connection and the voice settings, then try again.");
    }
  }

  async function toggleMic() {
    const current = room.current;
    if (!current) return;
    setProblem("");
    try {
      await current.localParticipant.setMicrophoneEnabled(!micOn);
      setMicOn(current.localParticipant.isMicrophoneEnabled);
    } catch (error) {
      console.error(error);
      setProblem("The microphone could not be turned on. Allow it for this page in your browser, then try again.");
    }
  }

  return (
    <section aria-labelledby="voice-rooms" className="space-y-4">
      <div>
        <h2 id="voice-rooms" className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <HeadphonesIcon className="size-6 text-primary" aria-hidden />
          Voice rooms
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Talk about a new idea or find a founding member. Your voice is sent live to everyone in the room through
          LiveKit; this app does not record it. You join with your microphone off.
        </p>
      </div>

      {settings.source === "off" ? (
        <p role="status" className="rounded-2xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
          Voice rooms are switched off. {settings.problem ?? "They need a LiveKit setting, described in LIVEKIT.md."}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        {VOICE_ROOMS.map((option) => {
          const here = active === option.id;
          return (
            <Card key={option.id} className={cn("rounded-2xl", here && "ring-2 ring-primary")}>
              <CardContent className="flex h-full flex-col gap-3">
                <h3 className="text-lg font-bold">{option.name}</h3>
                <p className="flex-1 text-sm text-muted-foreground">{option.about}</p>
                {here ? (
                  <Button variant="outline" className="h-11 rounded-full" onClick={leave}>
                    <PhoneOffIcon />
                    {status === "connecting" ? "Cancel" : "Leave room"}
                  </Button>
                ) : (
                  <Button
                    className="h-11 rounded-full"
                    disabled={settings.source === "off" || status === "connecting"}
                    aria-label={`Join ${option.name}`}
                    onClick={() => join(option.id)}
                  >
                    <HeadphonesIcon />
                    Join
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {problem ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {problem}
        </p>
      ) : null}

      {active ? (
        <Card className="rounded-2xl">
          <CardContent className="space-y-4">
            <p role="status" className="font-semibold">
              {status === "connecting"
                ? "Joining…"
                : status === "reconnecting"
                  ? "Reconnecting…"
                  : `${VOICE_ROOMS.find((r) => r.id === active)?.name}: ${people.length} ${people.length === 1 ? "person" : "people"} here`}
            </p>
            <ul className="flex flex-wrap gap-3">
              {people.map((person) => (
                <li
                  key={person.id}
                  className={cn(
                    "flex items-center gap-2 rounded-full border py-1.5 pr-4 pl-1.5 text-sm transition-shadow",
                    person.speaking && "border-primary shadow-[0_0_0_3px] shadow-primary/40",
                  )}
                >
                  <span className="avatar ring-0" aria-hidden>
                    {initials(person.name)}
                  </span>
                  <span>
                    {person.name}
                    {person.you ? " (you)" : ""}
                    <span className="sr-only">{person.speaking ? ", speaking" : ""}</span>
                  </span>
                  {person.muted ? (
                    <MicOffIcon className="size-4 text-muted-foreground" aria-label="microphone off" />
                  ) : (
                    <MicIcon className="size-4 text-primary" aria-label="microphone on" />
                  )}
                </li>
              ))}
            </ul>
            {status === "connected" ? (
              <div className="flex flex-wrap gap-2">
                <Button className="h-11 rounded-full" aria-pressed={micOn} onClick={toggleMic}>
                  {micOn ? <MicOffIcon /> : <MicIcon />}
                  {micOn ? "Turn microphone off" : "Turn microphone on"}
                </Button>
                {needsSound ? (
                  <Button
                    variant="outline"
                    className="h-11 rounded-full"
                    onClick={() => void room.current?.startAudio().then(() => setNeedsSound(false))}
                  >
                    <Volume2Icon />
                    Turn sound on
                  </Button>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      {/* The other people's audio players live here. */}
      <div ref={speakers} hidden />
    </section>
  );
}
