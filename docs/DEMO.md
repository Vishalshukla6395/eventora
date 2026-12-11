# Demo walkthrough

The completed recording is **3 minutes 40 seconds** (219.8 seconds), captioned without audio, at 1440x1000 resolution. The local file is `.local/eventora-demo.webm`; it remains ignored by Git. A hosted link is the remaining video deliverable.

## Required workflow coverage

The recorded flow includes every required stage, in order:

1. Organization signup and entry into its private workspace.
2. Event creation with the three-step wizard, schedule, venue and organizer details.
3. Landing-page customization: template, theme, hero, speaker section and section order.
4. Dynamic form construction with a required custom rule and a private file field.
5. General and Student ticket categories with category and event capacity.
6. Publication and the anonymous public event link.
7. Visitor registration, confirmation and downloadable QR ticket.
8. Organizer participant details, submitted custom answers and file metadata.
9. CSV export and registration analytics.

Sampled frames across the recording were visually reviewed against these stages. Chromium played the complete file to its ended state at 8x speed with no decode error. Playback duration, dimensions and verification are recorded in [demo-recording.json](demo-recording.json). The player check used the existing file; the recording was not regenerated.

The captions accurately state that external SMTP is disabled. The confirmation shows retryable email unavailability while preserving the registration. Dedicated browser tests cover admin moderation, gallery behavior and other bonus features; the core walkthrough does not claim to demonstrate every bonus.

## Publication

1. Open the local recording in a video player and make a final presentation check. It contains fictional demo data and a fictional private QR ticket; share it only as the intended demonstration.
2. Host it on Loom or unlisted YouTube, as requested by the assignment.
3. Check the hosted link in a signed-out browser: access, playback, captions and complete duration.
4. Add the real hosted link to README.md and the submission form. No link has been invented or published.

The recording contains no narrated audio. Its on-screen captions explain the workflow; narration is optional. It does not expose environment files, generated passwords or actual participant information.

`scripts/record-demo.js` documents the capture workflow, but no new recording or development work is required for this handoff. Repository publication and the exact remaining steps are in [GITHUB.md](GITHUB.md).
