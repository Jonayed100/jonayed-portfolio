"""
Jonayed Hossain — Portfolio
Flask application that renders a single-page, animated portfolio site.

All content (profile, skills, projects, publications, contact links) is
defined in Python below and passed into the Jinja2 template — edit the
data in this file to update the site; you shouldn't need to touch the
HTML for routine content changes.

Run:
    python app.py
Then open:
    http://127.0.0.1:5000
"""

from __future__ import annotations

import json
from datetime import datetime

from flask import Flask, render_template

app = Flask(__name__)


# --------------------------------------------------------------------------
# Content — edit this section to update the site.
# --------------------------------------------------------------------------

PROFILE = {
    "name": "Jonayed Hossain",
    "title": "AI/ML Engineer",
    "nav_logo": "JONAYED HOSSAIN",
    "tagline": "Skilled in SQL, Excel &amp; Python · RAG, LLM, AI &amp; ML Practitioner",
    "headline_line1": "Building systems that understand,",
    "headline_line2_prefix": "not just",
    "headline_highlight": "compute",
    "bio_short": (
        "Computer Science &amp; Engineering graduate from Dhaka, Bangladesh, "
        "and founder of Project Aethrix."
    ),
    "bio_paragraphs": [
        "I'm Jonayed Hossain. I completed SSC from Mowna High School, and "
        "completed HSC from B.N College, Dhaka. Now I'm a Computer Science "
        "&amp; Engineering graduate from <strong>North South University</strong>, "
        "Dhaka, with specialization in <strong>Artificial Intelligence and "
        "Machine Learning</strong>.",

        "I founded <strong>Project Aethrix</strong>, an IT startup that builds "
        "websites, apps and AI chatbots for clients, and I completed the "
        "<strong>NexLevr internship</strong> as an Agentic AI Developer Intern "
        "(November&ndash;December 2026). I also work with data &mdash; SQL, Excel "
        "and Python &mdash; because my AI and Machine Learning projects showed me "
        "how much good data matters.",

        "Outside code I make 3D films in <strong>Blender</strong>: a monsoon "
        "village at night starring Bezo, a rigged 3D scan of me, and a drone film "
        "of Uttara Center Metro Station in Dhaka.",

        "My recent projects include a <strong>Document Intelligence System</strong>, "
        "a fully local <strong>LLM chatbot</strong>, and <strong>BE</strong>, my own "
        "Banglish programming language. Before that I built a Healthcare Chatbot "
        "For Diabetes Mellitus (Hybrid Model), a University AI Chatbot, a School "
        "Management System and a Bus-Ticket App. I've also published two "
        "conference papers &mdash; <em>Compact Vision Transformers For BFMRX Bone "
        "Fracture Detection</em> and <em>Blockchain Based Document Verification "
        "System Using Ethereum Smart Contracts and Cryptographic Hashing</em> "
        "&mdash; in SaTC 2026. I care about systems that are explainable, "
        "efficient, and genuinely useful &mdash; not just accurate on a benchmark.",

        "I'm a huge Barcelona fan. A Messi fanboy.",
    ],
    "founder_of": "Project Aethrix",
    "founder_url": "https://project-aethrix.onrender.com",
    "founder_instagram": "https://www.instagram.com/project_aethrix/",
    "founder_text": (
        "My IT startup in Dhaka. We build websites, apps and AI chatbots for clients, "
        "and show our Blender 3D work. Clients can sign up, order a project and follow "
        "every step from their own dashboard."
    ),
    "clock_city": "Dhaka",
    "clock_timezone": "Asia/Dhaka",
    "footer_city": "Dhaka",
    "contact_headline_prefix": "More Updates",
    "contact_headline_highlight": "Are",
    "contact_headline_suffix": "Coming.",
}

TYPED_PHRASES = [
    "I build RAG and LLM based systems.",
    "I work on AI and Machine Learning.",
    "I analyze data with SQL, Excel and Python.",
    "I founded Project Aethrix.",
    "I created my own programming language, BE.",
    "I make 3D films in Blender.",
]

TERMINAL_LINES = [
    # [text, style] — style is one of: c (comment), v (value), kv (key:value), status
    ["$ whoami", "c"],
    ["jonayed_hossain", "v"],
    ["", ""],
    ["degree      : B.Sc. CSE, NSU (2026)", "kv"],
    ["focus       : RAG · LLMs · AI & ML · Data", "kv"],
    ["stack       : Python · SQL · FastAPI · Django", "kv"],
    ["founder     : Project Aethrix", "kv"],
    ["internship  : NexLevr · Agentic AI Dev", "kv"],
    ["3d          : Blender films", "kv"],
    ["publications: 2 × IEEE", "kv"],
    ["location    : Dhaka, BD", "kv"],
    ["status      : open_to_work", "status"],
]

STATS = [
    {"count": 2, "value": None, "label": "IEEE Publications"},
    {"count": 8, "value": None, "label": "Projects Built"},
    {"count": None, "value": "AI & ML", "label": "Specialization"},
    {"count": None, "value": "Dhaka", "label": "Based in Bangladesh"},
]

# Certificates. "image" is the small picture on the card and "full" the big one
# that opens when you tap it (both in static/achievements/).
ACHIEVEMENTS = [
    {"title": "NexLevr Internship — Agentic AI Developer Intern",
     "issuer": "NexLevr · Certificate of Completion",
     "date": "November 15 – December 15, 2026 · ID NEX2601376",
     "image": "achievements/nexlevr-thumb.webp", "full": "achievements/nexlevr.webp"},
    {"title": "Compact Vision Transformers for BFMRX Bone-Fracture Detection",
     "issuer": "IEEE SaTC 2026 · Certificate of Participation (paper presented)",
     "date": "Houston, Texas, USA · March 24–26, 2026",
     "image": "achievements/satc-vit-thumb.webp", "full": "achievements/satc-vit.webp"},
    {"title": "Blockchain-Based Document Verification System Using Ethereum Smart Contracts and Cryptographic Hashing",
     "issuer": "IEEE SaTC 2026 · Certificate of Participation (paper presented)",
     "date": "Houston, Texas, USA · March 24–26, 2026",
     "image": "achievements/satc-blockchain-thumb.webp", "full": "achievements/satc-blockchain.webp"},
    {"title": "SQL for Data Analysis",
     "issuer": "Simplilearn SkillUp · Certificate of Completion",
     "date": "September 5, 2026 · Code 10696643",
     "image": "achievements/sql-thumb.webp", "full": "achievements/sql.webp"},
    {"title": "Introduction to Data Analytics",
     "issuer": "Simplilearn SkillUp · Certificate of Completion",
     "date": "August 23, 2026 · Code 10640308",
     "image": "achievements/data-analytics-thumb.webp", "full": "achievements/data-analytics.webp"},
]

# Blender 3D work: each has the finished film and a breakdown (static/work/).
WORKS_3D = [
    {
        "title": "Allianz Arena, Munich",
        "tag": "Blender 3D · FPV drone film + breakdown",
        "description": (
            "A one-minute FPV film of the Allianz Arena in one continuous flight. "
            "It starts with the whole stadium glowing red at sunset, follows the "
            "façade and crosses the roof, then drops inside: along the stands, past "
            "the big screens, right under the roof lights and low over the grass to "
            "the goal. The model has 72,495 individual seats and 2,808 roof and "
            "façade cushions. The breakdown shows it built up from wireframe to "
            "final render."
        ),
        "details": ["Blender", "Cycles path tracing", "Python scripting", "OpenCV compositing"],
        "credits": ("3D film by Jonayed Hossain · Unofficial fan film, not made for or endorsed by "
                    "FC Bayern München or Allianz"),
        "videos": [
            {"label": "Final film", "src": "work/allianz-arena.mp4", "poster": "work/allianz-arena.webp"},
            {"label": "Breakdown", "src": "work/allianz-arena-breakdown.mp4", "poster": "work/allianz-arena-breakdown.webp"},
        ],
    },
    {
        "title": "Rooppur Nuclear Power Plant & Hardinge Bridge",
        "tag": "Blender 3D · Night FPV drone film",
        "description": (
            "A 41-second night FPV film on the Padma. It starts on the steel "
            "trusses of Hardinge Bridge and flies over the river and the road "
            "bridge with buses and trucks, then on to Rooppur Nuclear Power Plant: "
            "workers on the road, up the lit cooling towers and over the reactor "
            "domes, ending on the plant and the moon reflected in the river. "
            "Path-traced in Cycles at 60 fps."
        ),
        "details": ["Blender 5.3", "Cycles path tracing", "Python scripting", "Compositing"],
        "credits": ("3D film by Jonayed Hossain · Textures: Poly Haven · Models: Sketchfab (CC BY) · "
                    "Map data: OpenStreetMap · Rendered on Apple M1"),
        "videos": [
            {"label": "Night film", "src": "work/rooppur.mp4", "poster": "work/rooppur.webp"},
        ],
    },
    {
        "title": "Terminal 3, Hazrat Shahjalal International Airport",
        "tag": "Blender 3D · Architecture & night drone film",
        "description": (
            "A 30-second night film of Terminal 3 at Dhaka's Hazrat Shahjalal "
            "International Airport. A drone shot over the whole terminal and the "
            "city lights, then an FPV flight down to the wet forecourt, under the "
            "tree-shaped columns of the departures canopy and along the kerb with "
            "cars and travellers. Rendered with path-traced light in Cycles."
        ),
        "details": ["Blender 5.3", "Cycles", "Python (bpy) build", "Shader nodes & compositor"],
        "credits": "3D film by Jonayed Hossain · Open 3D models: Rocketbox, Gazebo, FlightGear",
        "videos": [
            {"label": "Night film", "src": "work/terminal3.mp4", "poster": "work/terminal3.webp"},
        ],
    },
    {
        "title": "Bezo — Monsoon Village",
        "tag": "Blender 3D · Character & environment",
        "description": (
            "A night in a rural Bangladeshi river village during the monsoon, with "
            "banana trees, a wooden ferry jetty and lantern light. The star is Bezo, "
            "a rigged 3D scan of me. The breakdown shows the wireframe and clay passes "
            "behind the final shots."
        ),
        "details": ["Blender 5.3", "Rigged 3D scan", "Night lighting", "Wireframe & clay breakdown"],
        "credits": ("Models: 1.Quad, evolveduk, xamir, stealth86, enormous (Sketchfab, CC BY 4.0) · "
                    "Textures: Poly Haven (CC0)"),
        "videos": [
            {"label": "Final film", "src": "work/bezo-village.mp4", "poster": "work/bezo-village.webp"},
            {"label": "Breakdown", "src": "work/bezo-village-breakdown.mp4", "poster": "work/bezo-village-breakdown.webp"},
        ],
    },
    {
        "title": "Uttara Center Metro Station, Dhaka",
        "tag": "Blender 3D · Architecture & drone film",
        "description": (
            "A drone film of Uttara Center Metro Station on Dhaka's MRT Line 6: the "
            "station building, ticket hall and platforms with Bangla and English "
            "signs, the elevated track and bridge, trains and the roads around it. "
            "The breakdown goes from wireframe to grey model, building the parts, "
            "and colours and materials."
        ),
        "details": ["Blender", "3D model and film", "Bangla & English signage", "4-step breakdown"],
        "credits": "3D model and film by Jonayed Hossain",
        "videos": [
            {"label": "Drone film", "src": "work/uttara-metro.mp4", "poster": "work/uttara-metro.webp"},
            {"label": "Breakdown", "src": "work/uttara-metro-breakdown.mp4", "poster": "work/uttara-metro-breakdown.webp"},
        ],
    },
]

GITHUB = "https://github.com/Jonayed100"

PROJECTS = [
    {
        "title": "Document Intelligence System",
        "description": (
            "Reads invoices, receipts, scanned PDFs, photos and spreadsheets, "
            "turns every invoice into structured data with a confidence score, "
            "checks it for mistakes and sends problems to a human review queue. "
            "99.8% field accuracy on 110 labelled invoices."
        ),
        "tags": ["AI", "OCR", "FastAPI", "PostgreSQL"],
        "github": GITHUB + "/document-intelligence-system",
    },
    {
        "title": "Local LLM Chatbot",
        "description": (
            "A private AI chatbot that runs fully on your own computer with "
            "Ollama (Llama 3.2, Qwen). Works offline, streams replies word by "
            "word, remembers the conversation and shows how fast every answer was."
        ),
        "tags": ["LLM", "Ollama", "Offline AI"],
        "github": GITHUB + "/local-llm-chatbot",
    },
    {
        "title": "BE – Banglish Programming Language",
        "description": (
            "My own programming language: Bangla words typed in English letters "
            "(dhoro, dekhao, jodi), with a Python engine, friendly error messages, "
            "a browser code editor, a VS Code extension and 14 lessons."
        ),
        "tags": ["Programming Language", "Python", "Developer Tools"],
        "github": GITHUB + "/Banglish-BE",
    },
    {
        "title": "Project Aethrix",
        "description": (
            "The website of my IT startup, built with Django and PostgreSQL: "
            "client sign-up and ordering, separate admin and founder dashboards, "
            "and live demo projects. Online 24/7."
        ),
        "tags": ["Django", "PostgreSQL", "Startup"],
        "live": "https://project-aethrix.onrender.com",
        "github": GITHUB + "/aethrix-website",
    },
    {
        "title": "Healthcare Chatbot For Diabetes Mellitus (Hybrid Model)",
        "description": (
            "A hybrid-model healthcare chatbot for diabetes mellitus questions, "
            "using RAG with Llama 3 and a Random Forest Classifier for risk "
            "assessment. My senior project at North South University."
        ),
        "tags": ["Healthcare AI", "RAG", "Hybrid Model"],
        "github": GITHUB + "/healthcare-chatbot-diabetes",
    },
    {
        "title": "University AI Chatbot",
        "description": (
            "An AI-powered chatbot built to answer university-related queries "
            "for students and visitors."
        ),
        "tags": ["AI", "Chatbot"],
    },
    {
        "title": "School Management System",
        "description": (
            "A system for managing student records, attendance, results and "
            "administrative workflows for a school."
        ),
        "tags": ["Web App", "Database"],
    },
    {
        "title": "Bus-Ticket App",
        "description": (
            "An application for browsing routes, booking seats, and managing "
            "bus ticket purchases."
        ),
        "tags": ["Booking System", "Web App"],
    },
]

PUBLICATIONS = [
    {
        "title": "Compact Vision Transformers For BFMRX Bone Fracture Detection",
        "venue": "IEEE SaTC 2026 · Presented in Houston, Texas, USA",
        "description": (
            "A compact vision transformer approach for bone fracture detection "
            "from medical imaging."
        ),
        "url": "https://ieeexplore.ieee.org/document/11542386",
    },
    {
        "title": (
            "Blockchain Based Document Verification System Using Ethereum "
            "Smart Contracts and Cryptographic Hashing"
        ),
        "venue": "IEEE SaTC 2026 · Presented in Houston, Texas, USA",
        "description": (
            "A document verification framework using Ethereum smart contracts "
            "and cryptographic hashing to establish tamper-proof, "
            "decentralized validation of documents."
        ),
        "url": "https://ieeexplore.ieee.org/document/11542278",
    },
]

# Contact links.
CONTACT_LINKS = [
    {
        "label": "Email",
        "hint": "SEND A MESSAGE",
        "url": "mailto:linkedinn05@gmail.com"
    },
    {
        "label": "LinkedIn",
        "hint": "CONNECT",
        "url": "https://www.linkedin.com/in/jonayed-hossain-1b0321390",
    },
    {
        "label": "GitHub",
        "hint": "SEE MY CODE",
        "url": GITHUB,
    },
    {
        "label": "Project Aethrix",
        "hint": "MY STARTUP",
        "url": "https://project-aethrix.onrender.com",
    },
]

NAV_SECTIONS = [
    {"label": "About", "id": "#about"},
    {"label": "Achievements", "id": "#achievements"},
    {"label": "Work", "id": "#work"},
    {"label": "3D Work", "id": "#three-d"},
    {"label": "Research", "id": "#research"},
    {"label": "Contact", "id": "#contact"},
]


# --------------------------------------------------------------------------
# Route
# --------------------------------------------------------------------------

@app.route("/")
def index():
    # Data passed straight to the client-side JS (typing effect, clock,
    # command palette, radar chart) as a single JSON blob.
    site_data = {
        "typed_phrases": TYPED_PHRASES,
        "clock_city": PROFILE["clock_city"],
        "clock_timezone": PROFILE["clock_timezone"],
        "nav_sections": NAV_SECTIONS,
    }

    return render_template(
        "index.html",
        profile=PROFILE,
        stats=STATS,
        achievements=ACHIEVEMENTS,
        projects=PROJECTS,
        works_3d=WORKS_3D,
        publications=PUBLICATIONS,
        contact_links=CONTACT_LINKS,
        current_year=datetime.now().year,
        terminal_lines_json=json.dumps(TERMINAL_LINES),
        site_data_json=json.dumps(site_data),
    )


if __name__ == "__main__":
    app.run(debug=True)