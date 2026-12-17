# Jonayed Hossain — Portfolio (Flask)

A single-page, animated portfolio site with a 3D background built in code
with [three.js](https://threejs.org): a transforming machine. The "JH"
monogram is built from gunmetal armour panels with bolts, vents, glowing
slits and spinning gears, over a green energy core that shows through the
seams. When the page opens the parts fly in and lock together with sparks;
when you scroll into a section the panels pop out, flip and slam into a new
shape (AI, a star, </>, 3D, a magnifier, then JH again). It has a film look:
low sun, warm rim light, lens flares, bloom, film grain and camera shake. On
top sit glass panels with the content, a custom cursor, glitch text, a
command palette (⌘K) and 3D-tilt cards.

All the content lives in Python (`app.py`), not in the markup.

```
portfolio-flask/
├── app.py                 # Flask app — all site content lives here
├── requirements.txt
├── templates/
│   └── index.html         # Jinja2 template (structure only, no hardcoded content)
├── build.py               # Saves the page as a static site in public/
├── static/
│   ├── css/style.css       # All styling
│   ├── js/main.js          # Interactivity (cursor, palette, typing, tilt…)
│   ├── js/scene.js         # The 3D transforming machine (three.js)
│   ├── js/mech-shapes.js   # The shapes it turns into, cut into armour panels
│   └── vendor/             # three.js r160 + its post-processing add-ons (MIT licence)
├── .vscode/
│   ├── launch.json          # Run/debug config for VS Code
│   └── settings.json
└── .gitignore
```

## Run it in VS Code

1. **Open the folder** — `File → Open Folder…` → select `portfolio-flask/`.

2. **Install the Python extension** (if you don't have it) — search
   "Python" by Microsoft in the Extensions panel (`Ctrl+Shift+X` /
   `Cmd+Shift+X`).

3. **Create a virtual environment** (recommended). Open a terminal in VS
   Code (`` Ctrl+` ``) and run:

   ```bash
   python -m venv .venv
   ```

   VS Code should prompt you to select it as the workspace interpreter —
   click "Yes." If it doesn't, open the Command Palette (`Ctrl+Shift+P`),
   run `Python: Select Interpreter`, and pick `.venv`.

4. **Install dependencies:**

   ```bash
   # macOS/Linux
   source .venv/bin/activate
   # Windows
   .venv\Scripts\activate

   pip install -r requirements.txt
   ```

5. **Run it:**

   - Press `F5` (uses the included `launch.json`), **or**
   - In the terminal: `python app.py`

6. Open **http://127.0.0.1:5000** in your browser.

The app runs with `debug=True`, so editing `app.py`, the template, or the
static files auto-reloads the server.

## Editing content

Everything you'd normally want to change — name, bio, skills, projects,
publications, contact links — is defined as plain Python data structures
at the top of `app.py` (`PROFILE`, `SKILLS`, `PROJECTS`, `PUBLICATIONS`,
`CONTACT_LINKS`, etc.). Edit those and refresh the page; you shouldn't
need to touch `templates/index.html` or the CSS/JS for routine updates.

Projects can have a `github` and a `live` link. Certificates go in
`ACHIEVEMENTS`, with a small picture (`image`) and a big one (`full`) in
`static/achievements/`; tapping a certificate opens the big picture.
Blender films go in `WORKS_3D`, each with its film and breakdown video and a
poster picture in `static/work/` (MP4/H.264 with `+faststart`, so they start
playing straight away).
Contact links are in `CONTACT_LINKS`.

The 3D scene works on phones too: it renders fewer pixels when a device is
slow, pauses when the tab is hidden, has no rain or lightning for people who
turn on "reduce motion", and falls back to a plain night-sky gradient where
WebGL isn't available.

## Deploying (static site — always online)

The site is a single page with no forms, so it is published as a
**static site**: `build.py` asks the Flask app for its page once and saves
it, with the CSS and JS, into `public/`. A static host serves that folder
straight from a CDN, so the page opens instantly at any time — there is no
server that has to wake up first, and on Render a static site is free and
doesn't use any of the free instance hours.

Build it yourself:

```bash
pip install -r requirements.txt
python build.py
python -m http.server 8000 --directory public   # open http://localhost:8000
```

Render settings (**New → Static Site**, connect this repo):

| Setting           | Value                                             |
|-------------------|---------------------------------------------------|
| Build command     | `pip install -r requirements.txt && python build.py` |
| Publish directory | `public`                                          |

Every push to `main` rebuilds the site, so editing the content in `app.py`
is still all you need to do.

`app.py` still runs as a normal Flask app (`python app.py`, or
`gunicorn app:app` on a server) if you ever need that.
