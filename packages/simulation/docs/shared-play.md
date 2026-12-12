<!-- Written by the framework's docs tool from its shared page shared-play.md: edit that page and write it again, not this file. -->

# Trying simulation edits together

**Shared Play** lets one host change simulated code while everyone plays the same match.
Save a method body on the host and each paired coworker builds the edit locally. Undo and
save to go back. The coworker's project files stay unchanged.

Start on the same project revision, engine frontend and Purr version. Use a private match.
Give each coworker a separate invitation through a private channel. **Only follow someone
you trust to run code on your machine.** Pair again for each session.

## Pair before playing

Both machines need Node.js 24 on PATH. The host chooses a LAN or VPN IPv4 address
coworkers can reach and an unused TCP port, for example `192.168.1.5:7810`. Use a private
network. Pairing uses this connection even when the game goes through a relay.
Invite only the people who will play and have everyone pair before the first edit.

Run `npx purr-play` in the host's Vite project. Enter the host address and port and copy
one invitation per coworker. Once the host is listening, each coworker runs the same command
and pastes their invitation. Open one game tab per dev server and join the same room.

**Web reconnects after each edit.** The host restores its world from a checkpoint and opens
a new room. Paired browsers automatically join it. The room code and player IDs can change.
Your join and leave handlers can run again. Stop the dev servers to end sharing.

## What to change

Try changing a speed calculation or a command's effect. Keep the same state layout, scripts,
scene, packages and assets. View code stays local. For structural changes, sync the project
and start a new session. Use version control to keep an edit.

A compile error or a different simulation build on a coworker's machine stops the edit before
the switch. Check both editors and save again. If a connection drops during the switch, stop
and pair again. Shared Play is absent from exported games and development players.
