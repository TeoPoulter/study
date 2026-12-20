# whisper-base-ar-quran (browser copy)

ONNX copy of [tarteel-ai/whisper-base-ar-quran](https://huggingface.co/tarteel-ai/whisper-base-ar-quran)
(Apache License 2.0), a Whisper base model fine-tuned by Tarteel on Qur'an recitation. Prepared on
11 December 2026 for the Qur'an Reader's "follow my recitation" mode (../../listen-worker.js).

- `onnx/encoder_q8.onnx`, `onnx/encoder_fp16.onnx`: the encoder exported with a variable number of
  frames (positional embeddings sliced to the input), so a few seconds of audio are encoded as a few
  seconds rather than a padded 30 s. 8-bit dynamic weights for the CPU; half precision for WebGPU.
  On sampled recitation windows the transcripts match the padded model's closely.
- `onnx/decoder_q8.onnx`: Optimum's merged decoder (with and without past key values), 8-bit dynamic
  weights; the output projection reuses the quantised token-embedding table (the weights are tied).
  In the cached branch the encoder key/value outputs are placeholders: keep the first step's.
- `mel_filters.json`: Whisper's 80 mel filters (non-zero ranges only); `vocab.json`: the byte-level
  BPE vocabulary used to turn token ids back into text.
