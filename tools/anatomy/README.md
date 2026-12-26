# Patient model pipeline

These scripts rebuild the two files in `assets/`. You only need them to change the models.

Download the three npm packages into `sources/` and unpack them under these names:

```bash
mkdir -p sources && cd sources
for p in open-anatomy-3d@0.1.0 abussola-med-models@1.2.0 @authorod/svitylo-3d-anatomy-data@1.2.0; do
  n=${p#@authorod/}; d=pk_${n%@*}; mkdir -p "$d"
  tar xzf "$(npm pack --silent "$p")" -C "$d"
done
```

Then, from `tools/anatomy`:

```bash
npm install && npm run build
```

Set `ANATOMY_SRC` to keep the sources somewhere else. `skin.mjs` extracts the outer skin surface, `stage1.mjs` aligns the sources to each body, and `stage2.mjs` adds clothing, simplifies and writes the GLB.
