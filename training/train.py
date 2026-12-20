# Run from project root with NumPy, scikit-learn and threadpoolctl.
from pathlib import Path
import csv,io,json,zipfile,urllib.request,re,numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import accuracy_score,confusion_matrix,precision_recall_fscore_support
from threadpoolctl import threadpool_limits
threadpool_limits(2)
def get(name,url):
 p=Path('training')/name
 if not p.exists():urllib.request.urlretrieve(url,p)
 return p
out=Path('public/models')
out.mkdir(parents=True,exist_ok=True)
def save(n,obj):
 (out/(n+'.json')).write_text(json.dumps(obj,separators=(',',':')))
def stats(y,p,n):
 a=accuracy_score(y,p)
 print(n,len(y),a,flush=True)
 return dict(train=n,test=len(y),accuracy=a,matrix=confusion_matrix(y,p).tolist(),metrics=precision_recall_fscore_support(y,p,average='binary' if max(y)==1 else 'macro')[:3])
sms=zipfile.ZipFile(get('sms.zip','https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip'))
rows={}
for l in sms.read('SMSSpamCollection').decode().splitlines():
 if '\t' in l:
  label,text=l.split('\t',1);rows[' '.join(re.findall('[a-z0-9]+',text.lower()))]=int(label=='spam')
rows.pop('',None)
x,t,y,u=train_test_split(list(rows),list(rows.values()),random_state=42,stratify=list(rows.values()),test_size=.2)
v=TfidfVectorizer(token_pattern=r'[a-z0-9]+')
m=MultinomialNB(alpha=.12).fit(v.fit_transform(x),y)
save('sms',dict(vocab={k:[v.idf_[i],m.feature_log_prob_[1,i]-m.feature_log_prob_[0,i]] for k,i in v.vocabulary_.items()},bias=np.diff(m.class_log_prior_)[0],stats=stats(u,m.predict(v.transform(t)),len(y))))
z=zipfile.ZipFile(get('movies.zip','https://files.grouplens.org/datasets/movielens/ml-latest-small.zip'))
(out/'MovieLens.txt').write_bytes(z.read('ml-latest-small/README.txt'))
def read(name):return csv.DictReader(io.StringIO(z.read('ml-latest-small/'+name+'.csv').decode()))
from collections import Counter
counts=Counter(i['movieId'] for i in read('ratings'))
movies=[[i['title'],i['genres'].split('|'),counts[i['movieId']]] for i in read('movies') if i['genres']!='(no genres listed)']
save('films',sorted(movies,key=lambda m:-m[2]))
d=np.load(get('mnist.npz','https://storage.googleapis.com/tensorflow/tf-keras-datasets/mnist.npz'))
x=d['x_train'].reshape(-1,784).astype('f')/255
t=d['x_test'].reshape(-1,784).astype('f')/255
m=MLPClassifier((96,48),random_state=42,max_iter=17,batch_size=256,verbose=True).fit(x,d['y_train'])
for a in m.coefs_+m.intercepts_:np.round(a,6,out=a)
save('digits',dict(layers=[[w.astype(float).round(6).tolist(),b.astype(float).round(6).tolist()] for w,b in zip(m.coefs_,m.intercepts_)],stats=stats(d['y_test'],m.predict(t),len(x))))
