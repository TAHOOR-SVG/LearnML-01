# LearnML — About Page Content Inventory

All content on `/about` (`src/pages/AboutPage.tsx`) follows a light editorial storytelling layout with zero invented testimonials, user counts, or third-party sponsor framing.

1. **Split Hero (`ABOUT LEARNML`)**
   - Headline: `Making Machine Learning make sense.`
   - Actions: `Start Learning` (`/signup` or `/learn`) and `Discover Our Approach` (`#our-approach`)
   - Visual: Interactive `AboutEcosystemIllustration` SVG (`Data → Pattern → Model → Prediction`) with replay button (respects `prefers-reduced-motion`).

2. **The Story (`Why I built LearnML.`)**
   - Narrative explaining why disconnected tutorials and equations create friction for beginners, and how LearnML turns concepts into visual intuition and hands-on experiments.

3. **The Learning Experience (`From curiosity to creation.`)**
   - Five connected stages linking directly (or via `/login` with preserved destination for visitors):
     - `01 LEARN` (`/learn`)
     - `02 VISUALISE` (`/visualise`)
     - `03 EXPERIMENT` (`/experiments`)
     - `04 CODE` (`/build/python`)
     - `05 BUILD` (`/studio`)

4. **Platform Showcase (`Everything you need to get started.`)**
   - Nine balanced cards describing the actual platform modules, with live counts computed dynamically via `getPlatformStats()`.

5. **What Makes LearnML Different (`Built around how you learn.`)**
   - Four philosophy pillars: See it before you code it, Learn by experimenting, Beginner-friendly explanations, Practical hands-on workflows.

6. **Meet the Developer (`Meet the developer.`)**
   - Illustrated `TM` monogram (no fake photos).
   - **Mulla Tahoor Irfan** (display name: **Tahoor Mulla**) — Third Year – Electronics & Computer Science, Anjuman-I-Islam's Kalsekar Technical Campus, University of Mumbai.
   - Verified Links:
     - GitHub Profile: `https://github.com/TAHOOR-SVG`
     - Project Repository: `https://github.com/TAHOOR-SVG/LearnML-01`
     - Optional expandable QR codes for live app (`https://ml-learn.netlify.app/`) and GitHub repository.

7. **Project Origin (`Where it began.`)**
   - Subtle, respectful origin note crediting the internship journey with InAmigos Foundation without portraying the foundation as current owner or sponsor.

8. **Technology & Transparency (`Behind the experience.`)**
   - Expandable verified technical stack (matching `package.json`).
   - Expandable dataset citations & limitations (MNIST, UCI SMS Spam Collection, MovieLens, and clearly labeled synthetic educational datasets).

9. **Final CTA Band (`Ready to explore Machine Learning?`)**
   - Pastel mint band with subtle graph-paper grid texture and a single primary CTA.
