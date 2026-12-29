from functools import lru_cache
from io import BytesIO
import os
from pathlib import Path
from threading import Lock

from fastapi import HTTPException

MODEL = os.getenv('POOLOMKOO_MODEL', 'lombalo')
CACHE = Path(__file__).resolve().parents[1] / '.models'
LOCK = Lock()
TINYASR_MODELS = {
    'lombalo': ('lombalo/persian-lombalo', '9c1657431fe71192a6e04d017cd11fd3cd75a010', 'en-fa.tzf'),
    'shenava': ('Reza2kn/Shenava-Rizeh-v1.6', 'ba40e475ebb59484ef5ffbfdd7cb030848525e34',
                'shenava-rizeh-v1.6.tzf'),
}


def tinyasr_files(*, download=False):
    from huggingface_hub import hf_hub_download
    repo, revision, weights = TINYASR_MODELS[MODEL]
    return tuple(
        hf_hub_download(repo, name, revision=revision, cache_dir=CACHE,
                        token=False, local_files_only=not download)
        for name in (weights, 'silero_vad.onnx')
    )


@lru_cache(maxsize=1)
def model():
    if MODEL in TINYASR_MODELS:
        from tinyasr import Model
        weights, vad = tinyasr_files()
        return Model(weights, vad=vad, offline=True, threads=4)

    from faster_whisper import WhisperModel
    return WhisperModel(MODEL, device='cpu', compute_type='int8', download_root=str(CACHE),
                        local_files_only=True, cpu_threads=4)


def decode(data):
    import av
    import numpy as np
    resampler = av.AudioResampler(format='s16', layout='mono', rate=16000)
    frames = []
    length = 0
    with av.open(BytesIO(data), options={'protocol_whitelist': 'pipe'}) as container:
        for frame in container.decode(audio=0):
            for pcm in resampler.resample(frame):
                length += pcm.samples
                if length > 16000 * 40:
                    raise HTTPException(413, 'clip too long')
                frames.append(pcm.to_ndarray().ravel())
    if length < 4000:
        raise ValueError('empty audio')
    return np.concatenate(frames)


def tinyasr_text(recognizer, samples):
    from tinyasr import Commit, Piece, Result

    # The stream API accepts up to one second of mono 16 kHz PCM per call.
    # Only committed words are final. Partial events replace earlier guesses.
    pieces = []
    with recognizer.stream(language='fa') as stream:
        def collect(events):
            pieces.extend(Piece('fa', e.words) for e in events if isinstance(e, Commit))

        for pos in range(0, len(samples), 16000):
            collect(stream.push(samples[pos:pos + 16000].astype('<i2', copy=False).tobytes()))
        collect(stream.finish())
    return Result(tuple(pieces)).text.strip()


def transcribe(data: bytes):
    try:
        samples = decode(data)
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(400, 'invalid audio') from error
    with LOCK:
        try:
            recognizer = model()
        except Exception as error:
            raise HTTPException(503, 'model unavailable') from error
        if MODEL in TINYASR_MODELS:
            text = tinyasr_text(recognizer, samples)
        else:
            segments, _ = recognizer.transcribe(
                samples.astype('float32') / 32768, language='fa', task='transcribe',
                beam_size=5, vad_filter=True, condition_on_previous_text=False,
            )
            text = ' '.join(s.text.strip() for s in segments).strip()
    if not text:
        raise HTTPException(422, 'no speech')
    return {'text': text, 'language': 'fa', 'model': MODEL}


if __name__ == '__main__':
    if MODEL in TINYASR_MODELS:
        from importlib.util import find_spec
        if find_spec('tinyasr') is None:
            raise SystemExit('Install server/requirements.txt on a platform supported by TinyASR.')
        tinyasr_files(download=True)
        languages = model().languages
    else:
        from faster_whisper.utils import download_model
        download_model(MODEL, cache_dir=str(CACHE))
        languages = model().supported_languages
    if 'fa' not in languages:
        raise SystemExit('Choose a model that supports Persian.')
    print(f'{MODEL} is ready for Persian transcription.')
