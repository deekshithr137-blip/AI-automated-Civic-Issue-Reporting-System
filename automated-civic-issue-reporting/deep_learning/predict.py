import argparse,numpy as np,json
from PIL import Image
from keras.models import load_model
p=argparse.ArgumentParser(); p.add_argument('model'); p.add_argument('image'); a=p.parse_args()
m=load_model(a.model); x=np.asarray(Image.open(a.image).convert('RGB').resize((224,224)),dtype=np.float32)/255
v=m.predict(x[None,...],verbose=0)[0]; names=json.load(open('saved_model/class_names.json')); i=int(v.argmax()); print(names[i],float(v[i]))
