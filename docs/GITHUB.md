# GitHub repository and submission handoff

## Repository metadata

Suggested name: **eventora**

Description (copy into GitHub's About field):

```text
Multi-tenant MERN event platform with a visual landing-page builder, dynamic registration forms, free ticketing, QR tickets, analytics and role-based administration.
```

Topics (add individually):

```text
mern javascript react nodejs express mongodb vite event-management event-registration landing-page-builder form-builder multi-tenant saas rbac qr-code playwright
```

Homepage: leave unset until an actual deployment exists. Do not use a localhost address as the repository homepage. A deployment is recommended by the assignment, not mandatory.

## Exact remaining submission steps

1. Confirm the intended repository, visibility and reviewer access. This checkout already has an `origin` remote; reuse it if it is the submission repository. Choose public visibility, or invite the reviewer GitHub ID supplied in the assignment email if private. Add the description and topics above. Remote visibility and reviewer access were not rechecked during the scoped correction pass.
2. Publish the reviewed local corrections. The current branch is `main` and `origin` is configured. Check its destination before pushing:

   ```powershell
   git status --short
   git remote get-url origin
   git push -u origin main
   ```

   These commands are prepared for the repository owner; no push has been performed. Preserve the existing commit history.

3. Upload `.local/eventora-demo.webm` to Loom or unlisted YouTube. Verify the resulting link from a signed-out browser and confirm the full 3:40 playback and readable captions. See [DEMO.md](DEMO.md).
4. Add the actual repository URL and hosted video URL to the submission materials. Replace `<provided-repository-url>` in [SUBMISSION.md](SUBMISSION.md) and add the video link to README.md. Commit and push only those documentation updates. Include a live deployment URL only if one actually exists.
5. Review the GitHub rendering of README.md: screenshots and Mermaid diagrams must load; relative documentation links must work. Check hosted CI results after publication. A local pass does not establish hosted CI success.
6. Confirm reviewer access. Use the documented local setup to generate organization/admin passwords; working passwords, environment files and private uploads must stay out of Git. If providing a hosted demo, share dedicated reviewer access through the submission channel rather than committing its password.
7. Submit through the form link in the assignment email with the repository URL, video URL, optional deployment URL and credential/setup instructions. Check the actual deadline and reviewer identity from that email. No email, invitation or form submission has been sent by this preparation.

## Prepared and verified

README.md includes product screenshots, feature highlights, architecture and database diagrams, installation, generated demo accounts, actual test results, assumptions and limitations. Both generated local account logins and complete video playback were checked during submission preparation. Application code and dependencies were preserved. The final development audit remains [VERIFICATION.md](VERIFICATION.md); it was not repeated as another development cycle.

Git tracking checks found no prohibited artifacts or configured secrets in tracked files. Public Markdown and report files contain no machine-specific absolute paths. Private local files remain ignored, including the temporary reviewer checkout; its services are stopped. No deployment, repository publication or video upload has been performed.
