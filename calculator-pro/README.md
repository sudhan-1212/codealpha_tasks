A professional, fully responsive calculator built with pure HTML5, CSS3 & Vanilla JavaScript

HTML5
CSS3
JavaScript
License: MIT

Live Demo · Report Bug · Request Feature

📋 Table of Contents
About The Project
Screenshots
Features
Technologies Used
Project Structure
Installation
Usage & Keyboard Shortcuts
Architecture & Design Decisions
Git Commit History
Future Improvements
Author
License
🎯 About The Project

Calculator Pro is a production-quality, single-page web application that demonstrates core frontend engineering skills:

Semantic, accessible HTML5 with ARIA attributes for screen-reader compatibility
Modern CSS3 featuring custom properties (design tokens), CSS Grid, Glassmorphism, clamp() for fluid typography, and backdrop-filter
Clean, modular JavaScript (ES2020) following a MVC-lite architecture — STATE → ENGINE → UI → EVENTS — with zero eval() usage and no external dependencies

Built as a portfolio piece to demonstrate real-world frontend craftsmanship beyond the typical tutorial calculator.

📸 Screenshots

Add screenshots here after taking them. Tools: browser DevTools → Device Toolbar, or Responsively App.

Desktop View	Mobile View
(screenshot)	(screenshot)
✨ Features
Category	Feature
Core Math	Addition, Subtraction, Multiplication, Division
Input	Decimal numbers, Percentage (%), operator chaining
Display	Dual-line display (expression + result), auto-shrinking text
Controls	AC (clear all), ⌫ (delete last character)
UX	Keyboard support (numbers, operators, Enter, Backspace, Escape, %)
Safety	Division-by-zero guard, floating-point rounding correction, max digit limit
Design	Glassmorphism card, animated background orbs, ripple click effect
Accessibility	ARIA live regions, focus-visible ring, prefers-reduced-motion
Responsive	Mobile-first: works on 320 px phones → 4K desktops, landscape mode
🛠 Technologies Used
Technology	Purpose
HTML5	Semantic structure, ARIA, <meta> SEO tags
CSS3	Custom properties, Grid layout, backdrop-filter, clamp(), animations
Vanilla JS (ES2020)	Calculator logic, DOM updates, keyboard events, ES module (type="module")
Google Fonts (Inter)	Professional, modern typography

Zero external frameworks. No React, Vue, jQuery, Bootstrap, or Tailwind.

📁 Project Structure
calculator-pro/
├── index.html              # App shell — semantic markup, ARIA attributes
├── css/
│   └── style.css           # All styling — tokens, layout, animations, responsive
├── js/
│   └── calculator.js       # Logic — state, engine, UI, event wiring (ES module)
├── assets/
│   └── icons/              # Placeholder for future icons / PWA assets
└── README.md               # You are here