# Turno de noche

A 3D browser game for learning medical Spanish. You are the doctor on a night shift in the emergency department. At each step of the history and physical you choose what to say in Spanish, and the patient's body shows what the phrase means.

## Run it

The page loads its code and models over HTTP, so opening `index.html` directly will not work. Start a local server:

```bash
npm start
```

Then open http://localhost:8124. There is no build step and nothing to install beyond Python 3. Any static host works too.

## What is in it

- Eight patients, about 20 turns each: chest pain, appendicitis, gallstones, kidney stone, stroke, GI bleed, pneumonia and a bike crash. Every visit goes from greeting to goodbye through eight stages.
- Three kinds of turn. You choose the phrase to say, click the body part the patient names, or work out what a colloquial answer means.
- A quick drill that brings back the phrases you miss.
- A body atlas with skin, organs, bones, muscles and vessels. Pick a body part and a symptom to hear the sentence a patient would say.
- A phrasebook of 123 phrases with standard, everyday and regional alternatives.

Every line is recorded in `audio/`: one voice for the doctor (male or female, as you choose) and a different voice for each patient. The voices are synthetic. A line without a recording falls back to the Spanish voice in your browser. Progress is saved in the browser.

Drag to look around and scroll to zoom. Keys 1 to 4 choose an answer, H gives a hint and Enter continues.

## Change the content

| File | Contents |
| --- | --- |
| `js/phrases.js` | Stages, phrases, alternatives, wrong-answer explanations, and the visual for each phrase |
| `js/cases.js` | Patients, their answers and the order of turns |
| `js/body.js` | Body regions and organs with standard, clinical and everyday names |
| `js/scene.js` | 3D scene, highlights, particles, instruments and picking |
| `js/main.js` | Screens and game flow |

After changing any Spanish, record it again with the scripts in `tools/voice`.

`tests/audio.cjs` plays clips in every voice and checks that every line has a recording. `tests/playthrough.cjs` plays all eight visits, a drill, the atlas and the phrasebook in a headless browser. Both need Playwright, and the server must be running.

## Limits

No native speaker or certified medical translator has reviewed the Spanish. Have one check it before you rely on it with patients. The game teaches phrases and does not replace a qualified medical interpreter. The patients are fictional.

Model sources and licenses are in [ATTRIBUTION.md](ATTRIBUTION.md).
