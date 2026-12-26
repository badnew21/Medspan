# Recording the voices

`make.py` speaks every line in the game with Supertonic 3, transcribes the result with Whisper to catch misread words, and packs the clips into `audio/`. You need Python 3, Node and ffmpeg.

Set these to folders you have downloaded:

- `VOICE_TTS`: Supertonic 3 in sherpa-onnx format (`duration_predictor.onnx`, `text_encoder.onnx`, `vector_estimator.onnx`, `vocoder.onnx`, `tts.json`, `unicode_indexer.bin`, `voice.bin`)
- `VOICE_ASR`: Whisper small in CTranslate2 format, for faster-whisper

```bash
pip install sherpa-onnx faster-whisper soundfile numpy
mkdir -p work && node lines.mjs > work/lines.json
python make.py gen
python make.py check
python make.py gen
python make.py check
python make.py pack
```

The second `gen` records failed lines again. Repeat `gen` and `check` until the list stops shrinking, then look through what is left: Whisper often misspells rare words that were spoken correctly.

Lines already in `work/` are skipped, so a small text change only records the new lines. `VOICE` in `make.py` assigns the speakers, and `SPOKEN` holds respellings for things like numbers.
