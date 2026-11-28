# START Hub: two-minute pitch

## The business

**START Nuremberg**, a student start-up initiative. START Hub is our hackathon prototype,
not an official START service.

## The admin job

Creating an event and announcing it: one event, written up as a WhatsApp message, an email
and a social caption. We have not measured how often this happens or how long it takes.

## The helper

**An admin pastes event notes, checks the facts and flagged gaps, publishes, and copies all
three messages.** It is a simulated helper with no live AI.

Live: <https://prathameshcoder.github.io/innohack-start/>

_Demo: Admin → More → Event helper → Use sample notes → Read notes → Publish event._

Around it:

- People enrol and add events to their calendar.
- **Run it again** carries lessons into the next event.
- **Pitch room** and **Ask and offer** help teams practise and find missing skills.
- **Find events** shows over 2,800 upcoming events from three free sources.

## How we know it works

- **Real cases confirmed by START: none yet.** The starter kit's four painting examples
  still run. Our own samples are labelled unconfirmed: 12 sets of event notes, 315 checks.
- **A failure we fixed:** the helper missed a time on the date line and read "24/7" as a
  date. Now a permanent sample.
- **Only a version that passes every check goes live:**
  [our pipeline](https://github.com/PrathameshCoder/innohack-start/actions/workflows/pipeline.yml).

## What it does not do yet

- Demo logins protect nothing, and data stays in your browser.
- Emails are simulated. Role permissions are our assumption.
- Find events had nothing in Nuremberg when we checked, and its sources have not settled
  whether we may republish their data.
- Voice rooms need extra setup.

**What we need next:** real event notes from START, with answers they confirm.
