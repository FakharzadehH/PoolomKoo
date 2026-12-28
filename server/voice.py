from functools import lru_cache
from io import BytesIO
import os
from pathlib import Path
from threading import Lock

from fastapi import HTTPException

MODEL = os.getenv('POOLOMKOO_MODEL', 'turbo')
CACHE = Path(__file__).resolve().parents[1] / '.models'
LOCK = Lock()


@lru_cache(maxsize=1)
def model():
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
    return np.concatenate(frames).astype('float32') / 32768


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
        segments, _ = recognizer.transcribe(samples, language='fa', task='transcribe', beam_size=5,
                                            vad_filter=True, condition_on_previous_text=False)
        text = ' '.join(s.text.strip() for s in segments).strip()
    if not text:
        raise HTTPException(422, 'no speech')
    return {'text': text, 'language': 'fa', 'model': MODEL}


if __name__ == '__main__':
    from faster_whisper.utils import download_model
    download_model(MODEL, cache_dir=str(CACHE))
    if 'fa' not in model().supported_languages:
        raise SystemExit('Choose a multilingual Whisper model for Persian.')
    print(f'Whisper {MODEL} is ready for Persian transcription.')
