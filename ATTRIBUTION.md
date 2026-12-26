# Attribution

`assets/patient-male.glb` and `assets/patient-female.glb` are adapted works made from the sources below. Because they include Z-Anatomy material, both files are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Keep these credits if you redistribute them.

- BodyParts3D, © The Database Center for Life Science, CC BY 4.0. Most of the internal anatomy, by way of the two packages below.
- Human Reference Atlas 3D Reference Organs, HuBMAP, CC BY 4.0. Female organs.
- MakeHuman, CC0. Female body surface.
- [open-anatomy-3d](https://github.com/MervinR07/open-anatomy-3d) 0.1.0, CC BY 4.0. Base male and female models.
- [abussola-med-models](https://www.npmjs.com/package/abussola-med-models) 1.2.0, CC BY 4.0. Finer organ meshes, prepared by A Bússola MED from [human-atlas](https://github.com/ashemag/human-atlas).
- [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy), the libre 3D atlas of anatomy, CC BY-SA 4.0, by way of [@authorod/svitylo-3d-anatomy-data](https://www.npmjs.com/package/@authorod/svitylo-3d-anatomy-data) 1.2.0. Male skin, hair, brows and lung lobes.

Changes: the meshes were aligned to common male and female bodies, warped to fit, simplified, recolored, given gowns and blankets, and compressed. The scripts are in `tools/anatomy`.

The recordings in `audio/` were made with [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) by Supertone Inc. The model is under the OpenRAIL-M license, whose use restrictions apply. The voices are computer generated.

[three.js](https://threejs.org) r180 is included in `vendor/three` under the MIT license. The page loads the Overpass font from Google Fonts (SIL Open Font License).
