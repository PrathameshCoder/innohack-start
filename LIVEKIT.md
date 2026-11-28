# Voice rooms with LiveKit

The Community page has three voice rooms. They stay switched off until the app is told
where to get a **token**: a short-lived slip that lets a browser join a room. Signing a
token needs a secret key, so a static site such as this one cannot do it by itself.

## Do we need Docker?

No.

| Way                           | Server to run              | Docker   | Good for                                    |
| ----------------------------- | -------------------------- | -------- | ------------------------------------------- |
| **A. LiveKit Cloud**          | none                       | no       | the hackathon demo, including the live site |
| **B. On your computer**       | `livekit-server` program   | no       | trying it without an account, one computer  |
| **C. Your own public server** | Linux server with a domain | optional | later, if START hosts it                    |

GitHub Pages only serves files. It cannot run LiveKit or a token server.

## A. LiveKit Cloud (recommended for the demo)

1. Create a free account and a project at [cloud.livekit.io](https://cloud.livekit.io).
2. Open the project's **Settings** page and switch on **Development token server**.
3. Copy the **Token server ID** shown below the switch.
4. Locally, put it in `.env.local` and restart `npm run dev`:

   ```
   NEXT_PUBLIC_LIVEKIT_TOKEN_SERVER_ID=
   ```

5. For the published site: on GitHub open **Settings**, **Secrets and variables**,
   **Actions**, tab **Variables**, add `NEXT_PUBLIC_LIVEKIT_TOKEN_SERVER_ID`, then run the
   **Pipeline** again.

Do not copy the API key or API secret anywhere in this project.

**Warning, from LiveKit's own documentation:** the development token server is for testing
only. Anyone who has the ID can request a token with any permissions. The ID is visible in
the published app, so anyone who finds the site can join the rooms and use your free
allowance. **Switch it off after the demo.**

## B. On your computer, without Docker or an account

1. Download `livekit-server` for your system from
   [the LiveKit releases page](https://github.com/livekit/livekit/releases/latest) and unzip
   it. (macOS: `brew install livekit`. Linux: see LiveKit's "Running locally" page.)
2. Start it in a first terminal:

   ```
   livekit-server --dev
   ```

3. Start the token server in a second terminal, in this project folder:

   ```
   node tools/voice-token-server.mjs
   ```

4. In `.env.local`:

   ```
   NEXT_PUBLIC_LIVEKIT_TOKEN_URL=http://localhost:8787/token
   ```

5. Run `npm run dev` and open the app in two browser tabs.

This works on that one computer only. `--dev` uses LiveKit's published development keys,
and the token server answers only pages opened on the same computer.

## C. A public server of your own

You need a Linux server with a public address, a domain name and TLS certificates, open
ports (443 and 7881 TCP, 3478 UDP, 50000 to 60000 UDP; 80 to issue certificates), and a
token server with a real login in front of it. LiveKit's documented route uses Docker
Compose; you can also run the program directly and set up TLS and TURN yourself. Hosts
that do not allow UDP ports are a poor fit. Check
[LiveKit's deployment guide](https://docs.livekit.io/transport/self-hosting/deployment/)
before you start.

## Privacy

- Voice is personal data. It travels live through LiveKit (or your server). This app does
  not record it, but others in the room hear it and could record it themselves.
- People join with the microphone off and turn it on themselves.
- There is no moderation: nobody can be removed from a room in the app.
- Leaving the Community page ends the call.
