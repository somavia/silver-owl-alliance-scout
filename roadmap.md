# Current work

- [x] Inspect existing app architecture and connected database.
- [x] Confirm scout access: active scouts can read all shared events.
- [x] Apply tournament foundation migration with protected roles and shared directories.
- [ ] Address three SECURITY DEFINER exposure warnings and query-performance warnings; paused per owner's stop-on-issue instruction, awaiting permission to continue.
- [ ] Verify schema, access rules, signup trigger, and constraints with retained database tests after warnings are resolved.
- [x] Report successful migration and remaining security/setup work.
- [x] Inspect the existing signup trigger, profile policies, and role policies; no authentication migration is needed.
- [x] Add email/password sign-in, registration, and password recovery without self-selected roles.
- [x] Add a protected account workspace using the existing profiles and user_roles records.
- [x] Add authentication tests and verify loading, errors, guards, and mobile layouts.
- [ ] Exercise live registration and recovery with a real email address; no test users will be created automatically.
