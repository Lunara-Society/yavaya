"""The model says where each sentence points. About 45 minutes with four processors."""
import json
import sys
import time
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


class Model:
    def __init__(self, folder):
        self.tokenizer = Tokenizer.from_file(str(folder / 'tokenizer.json'))
        self.tokenizer.enable_truncation(128)
        self.tokenizer.enable_padding(pad_id=1, pad_token='<pad>')
        self.session = ort.InferenceSession(str(folder / 'model_quantized.onnx'), providers=['CPUExecutionProvider'])

    def __call__(self, texts, batch=96):
        out = np.zeros((len(texts), 768), np.float32)
        order = np.argsort([len(t) for t in texts], kind='stable')
        for a in range(0, len(texts), batch):
            at = order[a:a + batch]
            # The model was trained with this word before what somebody looks for.
            read = self.tokenizer.encode_batch([f'query: {texts[i]}' for i in at])
            ids = np.array([r.ids for r in read], np.int64)
            mask = np.array([r.attention_mask for r in read], np.int64)
            hidden = self.session.run(None, {'input_ids': ids, 'attention_mask': mask})[0]
            mean = (hidden * mask[..., None]).sum(1) / mask.sum(1, keepdims=True)
            out[at] = mean / np.linalg.norm(mean, axis=1, keepdims=True)
        return out


if __name__ == '__main__':
    work = Path(sys.argv[1])
    texts = [read for _, _, read in json.loads((work / 'corpus.json').read_text())]
    model, out, start = Model(work / 'model'), np.zeros((len(texts), 768), np.float16), time.time()
    for a in range(0, len(texts), 8_192):
        out[a:a + 8_192] = model(texts[a:a + 8_192])
        print(a, round(time.time() - start), 's', flush=True)
    np.save(work / 'teacher.npy', out)
