# Persian speech recognition in PoolomKoo

PoolomKoo uses [Persian Lombalo](https://huggingface.co/lombalo/persian-lombalo) by default. It runs offline with 34.6 MB of Zipformer2 weights and a 2.2 MB Silero voice detector. The server uses the same TinyASR runtime for [Shenava Rizeh v1.6](https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6).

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

## Public Persian recordings

Lombalo’s [published comparison](https://huggingface.co/lombalo/persian-lombalo#benchmark-results) used Shenava v1.5. A separate check on this project compared the two installed models on 160 public recordings. Both used the same 16 kHz streaming decoder and Persian language setting.

| Sample | Lombalo word error rate | Shenava v1.6 word error rate |
| --- | ---: | ---: |
| 80 [Neyshekar](https://huggingface.co/datasets/shekar-ai/Neyshekar) test clips | 4.02% | 8.33% |
| 80 [VisualEars](https://huggingface.co/datasets/Reza2kn/visualears-golden-6669) test clips | 8.14% | 11.98% |

Each sample used eight evenly spaced blocks of ten clips. Scoring normalized Arabic letter variants and replaced punctuation and half-spaces with spaces. These small samples measure transcription errors. Use the financial test above to compare exact amounts.

## Other benchmarks

- The [PESTE benchmark](https://github.com/ArmanJR/PESTE-Benchmark/blob/main/docs/full-leaderboard.md) reports 15.55% word error for Shenava Rizeh **v1.0** and 20.27% for Whisper Turbo on 871 Persian FLEURS recordings. The character error rates were close. This benchmark covers an earlier Shenava model.
- The [TinyASR project benchmark](https://dkaraush.github.io/tinyasr/benchmark.html) reports 5.48% word error for its own Persian model and 18.12% for Whisper Turbo on its FLEURS subset. This is a separate evaluation with different samples and scoring.
- The [Shenava developer’s post on X](https://x.com/iamRezaSayar/status/2130380142245740601) points to the v1.6 release. The [Nava announcement](https://x.com/mirzaei_mani/status/2127842753346523594) describes another Persian option. [Nava](https://huggingface.co/Nimruz/Nava) is a Whisper Turbo fine-tune and was outside this comparison.

## Running the models

Follow the [installation guide](../README.md#install) to download the selected model once. Leaving `POOLOMKOO_MODEL` unset selects Lombalo. Set it to `shenava` for Shenava Rizeh or install the optional Whisper runtime and choose `turbo` or `small`. Use the same setting for the model download and server startup. The TinyASR models use pinned revisions in [server/voice.py](../server/voice.py). The server processes recordings in memory.

The [Lombalo weights](https://huggingface.co/lombalo/persian-lombalo), [Shenava weights](https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6#license-and-credits) and [TinyASR runtime](https://github.com/dkaraush/tinyasr) use GPL-3.0-or-later. Review those terms before redistributing a combined build. The repository contains no model weights, bank data or audio samples.
