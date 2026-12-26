"""Train on simulated transfers. Recreates the offline model and check values."""
import json, math, sklearn
from pathlib import Path
import numpy as np
from sklearn.ensemble import IsolationForest
root=Path(__file__).resolve().parents[1]
rng=np.random.default_rng(26012)
volume=np.clip(rng.normal(4.0,0.85,1500),1.3,7)
flow=np.clip(rng.normal(.20,.022,len(volume)),.10,.30)
X=np.column_stack([volume,volume/flow,flow])
forest=IsolationForest(n_estimators=48, max_samples=128, contamination=.025, random_state=482)
forest.fit(X)
def corrected(n):
    if n<=1: return 0
    if n==2: return 1
    return 2*(math.log(n-1)+np.euler_gamma)-2*(n-1)/n
def encode(t):
    def visit(i,depth):
        if t.children_left[i]==-1:
            return round(depth+corrected(t.n_node_samples[i]),9)
        return [int(t.feature[i]),round(t.threshold[i],9),visit(t.children_left[i],depth+1),visit(t.children_right[i],depth+1)]
    return visit(0,0)
result=dict(trees=[encode(e.tree_) for e in forest.estimators_],normalizer=corrected(forest.max_samples_),threshold=-forest.offset_,n=len(X),version=sklearn.__version__)
(root/'dist/forest.js').write_text("const WATER_MODEL="+json.dumps(result,separators=(',',':'))+";\nif(typeof module!=='undefined'&&module.exports)module.exports=WATER_MODEL;\n")
tests=np.array([[v,t,v/t] for v,t in [(4,20),(4,2),(4,90),(6,28),(3,16),(8,10),(2,7)]])
(root/'lab/model_check.json').write_text(json.dumps({'input':tests.tolist(),'scores':(-forest.score_samples(tests)).tolist()},indent=2))
(root/'lab/requirements.txt').write_text('scikit-learn=='+sklearn.__version__+'\nnumpy=='+np.__version__+'\n')
print('sklearn',sklearn.__version__,'threshold',-forest.offset_, 'tests',-forest.score_samples(tests))
