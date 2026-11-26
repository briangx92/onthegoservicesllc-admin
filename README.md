# On The Go Services LLC — Owner portal (staging)

Staging build of the On The Go Services admin portal, adapted from the
717 Digital Studio client portal pattern with On The Go's own shops,
people, services, and wording. Front end only; no backend is wired yet.

**Live preview:** https://briangx92.github.io/onthegoservicesllc-admin/

## Staging sign-in

| Username  | Password    | Lands in |
|-----------|-------------|----------|
| `carlos`  | `staging123` | Owner view |
| `thomas`  | `staging123` | Owner view |
| `pascual` | `staging123` | Service advisor view |

Sign-in is answered locally by `admin/js/staging-auth.js`, a staging-only
shim that gets deleted when the real server step lands.

Build notes, verification evidence, and follow-ups: [SUMMARY.md](SUMMARY.md).
Screenshots from the verification walk: `shots/`.
