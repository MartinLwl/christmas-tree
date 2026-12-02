# Birthday Galaxy preview

This directory reproduces the static web release of [yanami-sec/birthday-galaxy](https://github.com/yanami-sec/birthday-galaxy).

- Upstream commit: `2947bccf4b32b983291eca13828a6dcca6713659`
- Upstream license: MIT; original copyright and license are retained in `LICENSE`.
- Three.js license and attribution: `vendor/THREE-LICENSE.txt` and `THIRD-PARTY.md`.
- `index.html`: original interactive birthday greeting, without modifications.
- `demo.html`: a lightweight preview player added for this deployment.
- `media/birthday-desktop.mp4` and `media/birthday-mobile.mp4`: upstream `demo-v1` release videos, unchanged and without music.
- `media/demo-*.jpg`: upstream demo cover images.

The original implementation requires no remote runtime libraries or backend. Enter a recipient name and birth date to begin; the entry is a greeting interaction, not account authentication. Birth dates are not submitted to a server. The preview videos use the upstream demonstration person, not the repository owner's identity.
