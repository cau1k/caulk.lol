# The skill shelf

`catalog.ts` owns the curated entries. Both views and the reader use it. Add a
reviewed skill there with attribution and a pinned raw Markdown URL. The install
button only copies a command; it never installs anything in the visitor's project.

The route stores the view in `?view=plain` or `?view=scene`, including browser
history. The build prerenders both documents; `lib/prerender.ts` selects the
plaintext artifact before hydration. The skills route has its own header/footer
and excludes the site's shooting-star canvas, so plaintext stays plain.

The existing TanStack Start patch also makes its prerender crawler preserve query
values when adding a trailing slash (`ufo.withTrailingSlash`'s second argument).
`test/start-prerender.test.mjs` exercises the installed crawler and its output.

The reader uses native `dialog.showModal()` for focus trapping, Escape, and focus
restoration. Pointer depth and floating dust are disabled for reduced motion.
Browser coverage lives in `scripts/browser/skills.test.mjs`.

## References

- Scene interaction: <https://skills.kitlangton.com>
- First skill: <https://gist.github.com/Maharshi-Pandya/a20082812fef32fc2dc7c50990cf74fb>
- Pinned revision: `58981024afd777873c14361f65c631cc9b97d47c`

## Artwork

Built-in imagegen generated `apps/blog/public/media/skills/library.webp`, converted
from its original PNG to WebP (quality 88). No runtime image service or new package.

Generation prompt:

> Use case: stylized-concept. Asset type: full-bleed background artwork for caulk.lol skills page, NOT a screenshot or UI. Create an exquisite cinematic 3D rendered moonlit reading room, an intimate old stone library opening into a lush emerald forest through tall graceful classical arches, ancient pale limestone, a carved stone writing desk across the lower foreground, a small brass reading lamp on the right, one closed dark green leather book on the desk near 68 percent across and 64 percent down, subtle gilt page edges, atmospheric pale green moonlight through the arch, deep shadow on the LEFT 40 percent so cream website typography can sit clearly on it. Wide landscape 3:2 composition, rich tactile wood and book cloth, art-directed low-key lighting, sophisticated high-end fantasy adventure game environment, quiet, contemplative, inviting, beautiful restrained emerald and charcoal palette with warm ivory highlights, subtle film grain, realistic miniature diorama detail, 35mm camera at desk height. Background should stay legible and atmospheric rather than too dark. The book and lamp are the focal point on right half. No people. No text, no lettering, no UI, no logos, no frames, no watermark.
