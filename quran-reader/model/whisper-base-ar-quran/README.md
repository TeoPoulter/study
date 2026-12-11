# whisper-base-ar-quran (browser copy)

ONNX copy of [tarteel-ai/whisper-base-ar-quran](https://huggingface.co/tarteel-ai/whisper-base-ar-quran)
(Apache License 2.0), a Whisper base model fine-tuned by Tarteel on Qur'an recitation.

Converted for the Qur'an Reader's "follow my recitation" mode on 11 December 2026:

- exported with Optimum (opset 17, merged decoder with past key values);
- `encoder_model_quantized.onnx` and `decoder_model_merged_quantized.onnx`: dynamic 8-bit weights;
  the decoder's output projection shares the quantised token-embedding table (the weights are tied),
  which halves its size;
- `encoder_model_fp16.onnx`: half precision, used on devices with WebGPU and `shader-f16`;
- `generation_config.json` is openai/whisper-base's, which carries the language and task tokens.
