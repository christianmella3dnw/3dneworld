# Email Migration Notes

Primary path: IMAP-to-IMAP migration from the current Namecheap mailboxes to Zoho Mail. PST export is optional as an offline backup, not the main migration path.

Required before choosing the final Zoho plan:

- Record current server-side mailbox usage for `ventas@3dneworld.com`.
- Record current server-side mailbox usage for `chris@3dneworld.com`.
- Record current server-side mailbox usage for the third active mailbox if it exists.
- Confirm aliases and old addresses that must continue receiving mail.
- Configure catch-all delivery to `ventas@3dneworld.com`.

Cutover sequence:

1. Create Zoho users, aliases, catch-all, SPF, DKIM, and DMARC.
2. Run the first IMAP migration while Namecheap mail is still active.
3. Change MX records to Zoho.
4. Run a final IMAP delta sync after DNS propagation.
5. Keep Namecheap mail active for a short validation window before cancelling Stellar.
