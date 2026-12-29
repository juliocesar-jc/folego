# Passo 2: tira do modelo os pedaços que o português não usa e parte o arquivo em dois, porque a hospedagem aceita até 25 MB cada.
# uso: python3 podar.py <model_quantized.onnx> <pedacos.json> <public/coach>   (precisa de onnx e numpy)
import json, sys
import numpy as np, onnx
from onnx import numpy_helper
model, pieces, out = sys.argv[1:4]
d = json.load(open(pieces, encoding='utf-8'))
m = onnx.load(model)
name = 'embeddings.word_embeddings.weight_quantized'
for t in m.graph.initializer:
    if t.name == name:
        t.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(t)[np.array(d['ids'])], name))
raw = m.SerializeToString()
half = len(raw) // 2
open(f'{out}/modelo-1.bin', 'wb').write(raw[:half])
open(f'{out}/modelo-2.bin', 'wb').write(raw[half:])
json.dump({'pieces': d['pieces'], 'scores': d['scores']}, open(f'{out}/pedacos.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(round(len(raw) / 1e6, 1), 'MB')
