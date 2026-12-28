# Persian speech recognition in PoolomKoo

For short Persian transactions on a supported CPU, try [Shenava Rizeh v1.6](https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6). It tied for first on exact amounts in the local test. Its model card documents the training data, evaluation and optional language model separately. PoolomKoo uses the 34.6 MB Zipformer2 weights and a 2.2 MB Silero voice detector, with no additional language model.

## Local comparison

The test used 32 synthetic WAV clips from two Persian Piper voices, Amir and Ganji, reading 17 different sentences. Examples included a taxi fare, salary, grocery purchases, a bonus and an internet bill in rials. Each transcript went through the same [amount parser](../src/finance.js). A match required the exact expected integer amount in rials. A missing amount counted as a miss.

| Model | Exact amounts | Median time per clip |
| --- | ---: | ---: |
| [Shenava Rizeh v1.6](https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6) | 31/32 | 0.23 s |
| [Persian Lombalo](https://huggingface.co/lombalo/persian-lombalo) | 31/32 | 0.23 s |
| [TinyASR Persian](https://huggingface.co/TelegramMessenger/TinyASR) | 29/32 | 0.40 s |
| [Whisper large-v3-turbo](https://huggingface.co/openai/whisper-large-v3-turbo) | 18/32 | 4.14 s |

Times are approximate wall-clock measurements on one Apple Silicon Mac using four CPU threads. The first three models used the [TinyASR Python bindings](https://github.com/yshalsager/tinyasr-python) in streaming mode with one-second chunks. Whisper used faster-whisper with int8, beam size 5 and voice activity detection. Timing included audio decoding. Whisper loaded on the first call of each batch, while the TinyASR models were already loaded. The browser sends the clip when recording stops.

Both leaders missed the same phrase, «پریروز سه میلیون و دویست هزار تومان پاداش گرفتم». The resulting amount was 200,000 tomans instead of 3,200,000. Always review the amount, especially when the speaker uses a mix of millions and thousands. Two synthetic voices give limited evidence about accents, background noise and real microphones.

## How the public evidence compares

- The [PESTE benchmark](https://github.com/ArmanJR/PESTE-Benchmark/blob/main/docs/full-leaderboard.md) reports 15.55% word error for Shenava Rizeh **v1.0** and 20.27% for Whisper Turbo on 871 Persian FLEURS recordings. The character error rates were close. This benchmark covers an earlier Shenava model.
- The [TinyASR project benchmark](https://dkaraush.github.io/tinyasr/benchmark.html) reports 5.48% word error for its own Persian model and 18.12% for Whisper Turbo on its FLEURS subset. This is a separate evaluation with different samples and scoring.
- The [Shenava developer’s post on X](https://x.com/iamRezaSayar/status/2130380142245740601) points to the v1.6 release. The [Nava announcement](https://x.com/mirzaei_mani/status/2127842753346523594) describes another Persian option. [Nava](https://huggingface.co/Nimruz/Nava) is a Whisper Turbo fine-tune and was outside this comparison.

## Running the models

Follow the [installation guide](../README.md#install) to download a model once. Set `POOLOMKOO_MODEL=shenava` on startup to use Shenava. The server loads weights from the pinned revision in [server/voice.py](../server/voice.py) and keeps the audio in memory. Leaving the variable unset selects Whisper Turbo. TinyASR Persian and Lombalo were comparison models only.

The [Shenava weights](https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6#license-and-credits) and [TinyASR runtime](https://github.com/dkaraush/tinyasr) use GPL-3.0-or-later. Review those terms before redistributing a combined build. The repository contains no model weights, bank data or audio samples.
