import os,uuid,sqlite3,re,math
from functools import wraps
from flask import Flask,request,jsonify,send_from_directory
from flask_cors import CORS
from flask_jwt_extended import JWTManager,create_access_token,jwt_required,get_jwt_identity,get_jwt
import mysql.connector
from PIL import Image,UnidentifiedImageError
from werkzeug.security import generate_password_hash,check_password_hash
from werkzeug.utils import secure_filename
from dotenv import load_dotenv
from db import db
from ai_service import Classifier,DEPTS
load_dotenv()
app=Flask(__name__); app.config['JWT_SECRET_KEY']=os.getenv('SECRET_KEY','dev-only-change-me'); app.config['MAX_CONTENT_LENGTH']=8*1024*1024
frontend_origins=[origin.strip() for origin in os.getenv('FRONTEND_ORIGINS',os.getenv('FRONTEND_ORIGIN','')).split(',') if origin.strip()]
frontend_origins.extend(['http://localhost:5173','http://127.0.0.1:5173','http://localhost:8080','http://127.0.0.1:8080'])
lan_frontend_origin=re.compile(r'^http://(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):(?:5173|8080)$')
CORS(app,origins=frontend_origins+[lan_frontend_origin]); JWTManager(app)
UPLOAD=os.path.join(os.path.dirname(__file__),os.getenv('UPLOAD_FOLDER','uploads')); os.makedirs(UPLOAD,exist_ok=True)
ai=Classifier(os.path.join(os.path.dirname(__file__),os.getenv('MODEL_PATH','saved_model/civic_cnn.keras')))
ALLOWED={'png','jpg','jpeg','webp'}
def user():
 identity=get_jwt_identity()
 if isinstance(identity,dict): return identity
 return {'id':int(identity),'role':get_jwt().get('role')}
@app.errorhandler(mysql.connector.Error)
@app.errorhandler(sqlite3.Error)
def database_error(error):
 app.logger.error('Database request failed: %s',error)
 return jsonify(error='Database unavailable. Check the MySQL connection settings in backend/.env.'),503
def admin(fn):
 @wraps(fn)
 @jwt_required()
 def wrapped(*a,**k):
  if user()['role']!='admin': return jsonify(error='Admin only'),403
  return fn(*a,**k)
 return wrapped
def save_image(f):
 if not f or not f.filename: return None
 if '.' not in f.filename or f.filename.rsplit('.',1)[1].lower() not in ALLOWED: raise ValueError('Use PNG, JPG or WEBP')
 try:
  f.stream.seek(0)
  with Image.open(f.stream) as image: image.verify()
  f.stream.seek(0)
 except (UnidentifiedImageError,OSError,SyntaxError,Image.DecompressionBombError) as error:
  raise ValueError('The selected file is not a valid image') from error
 name=uuid.uuid4().hex+'_'+secure_filename(f.filename); f.save(os.path.join(UPLOAD,name)); return name
def coordinate_value(value,label,minimum,maximum):
 if value is None or value.strip()=='': return None
 try: number=float(value)
 except ValueError as error: raise ValueError(label+' must be a number') from error
 if not math.isfinite(number) or not minimum<=number<=maximum: raise ValueError(label+' is outside the valid range')
 return number
@app.get('/api/health')
def health(): return jsonify(status='ok')
@app.get('/api/ai/status')
def ai_status(): return jsonify(ready=ai.model is not None,mode='trained' if ai.model else 'unavailable',message=ai.message)
@app.post('/api/auth/register')
def register():
 d=request.get_json() or {}
 if not d.get('full_name') or not d.get('email') or len(d.get('password',''))<8: return jsonify(error='Name, email and password of at least 8 characters are required'),400
 c=db(); q=c.cursor()
 try:
  q.execute('INSERT INTO users(full_name,email,mobile,password_hash) VALUES(%s,%s,%s,%s)',(d['full_name'],d['email'].lower(),d.get('mobile'),generate_password_hash(d['password']))); c.commit()
 except (mysql.connector.IntegrityError,sqlite3.IntegrityError): c.rollback(); return jsonify(error='Email may already exist'),409
 finally: q.close(); c.close()
 return jsonify(message='Registered'),201
@app.post('/api/auth/login')
def login():
 d=request.get_json() or {}; c=db(); q=c.cursor(dictionary=True); q.execute('SELECT id,full_name,email,mobile,password_hash,role FROM users WHERE email=%s',(d.get('email','').lower(),)); u=q.fetchone(); q.close(); c.close()
 if not u or not check_password_hash(u['password_hash'],d.get('password','')): return jsonify(error='Invalid credentials'),401
 token=create_access_token(identity=str(u['id']),additional_claims={'role':u['role']}); u.pop('password_hash')
 return jsonify(access_token=token,user=u)
@app.get('/api/auth/me')
@jwt_required()
def me():
 c=db(); q=c.cursor(dictionary=True); q.execute('SELECT id,full_name,email,mobile,role FROM users WHERE id=%s',(user()['id'],)); r=q.fetchone(); q.close(); c.close(); return jsonify(r or {})
@app.get('/api/departments')
def departments():
 c=db(); q=c.cursor(dictionary=True); q.execute('SELECT * FROM departments'); r=q.fetchall(); q.close(); c.close(); return jsonify(r)
@app.post('/api/ai/predict')
@jwt_required()
def predict():
 if ai.model is None: return jsonify(error=ai.message),503
 try: name=save_image(request.files.get('image'))
 except ValueError as e: return jsonify(error=str(e)),400
 if not name: return jsonify(error='Image required'),400
 path=os.path.join(UPLOAD,name)
 try:
  result=ai.predict(path)
 except (UnidentifiedImageError,OSError):
  return jsonify(error='The selected file is not a valid image'),400
 finally:
  if os.path.exists(path): os.remove(path)
 return jsonify(result)
@app.post('/api/complaints')
@jwt_required()
def create():
 d=request.form
 if not d.get('title') or not d.get('category'): return jsonify(error='Title and category required'),400
 try:
  latitude=coordinate_value(d.get('latitude'),'Latitude',-90,90)
  longitude=coordinate_value(d.get('longitude'),'Longitude',-180,180)
 except ValueError as e: return jsonify(error=str(e)),400
 if (latitude is None)!=(longitude is None): return jsonify(error='Enter both latitude and longitude, or leave both empty'),400
 try: image=save_image(request.files.get('image'))
 except ValueError as e: return jsonify(error=str(e)),400
 dept=d.get('department') or DEPTS.get(d.get('category'),'General Maintenance')
 c=db(); q=c.cursor()
 q.execute('SELECT id FROM departments WHERE name=%s',(dept,)); dr=q.fetchone()
 code='CIV-'+uuid.uuid4().hex[:10].upper()
 q.execute('INSERT INTO complaints(complaint_code,user_id,title,description,category,image_path,latitude,longitude,address,confidence,ai_mode,department_id) VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)',(code,user()['id'],d['title'],d.get('description'),d['category'],image,latitude,longitude,d.get('address'),d.get('confidence') or None,d.get('ai_mode','unavailable'),dr[0] if dr else None))
 cid=q.lastrowid; q.execute("INSERT INTO complaint_status_history(complaint_id,changed_by,new_status,remarks) VALUES(%s,%s,'Submitted','Complaint submitted')",(cid,user()['id'])); c.commit(); q.close(); c.close()
 return jsonify(message='Submitted',complaint_code=code),201
def get_complaints(where='',params=(),include_archived=False):
 if not include_archived:
  where += ' AND c.is_archived=0' if where else 'WHERE c.is_archived=0'
 c=db(); q=c.cursor(dictionary=True); q.execute('SELECT c.*,u.full_name,d.name department_name FROM complaints c JOIN users u ON u.id=c.user_id LEFT JOIN departments d ON d.id=c.department_id '+where+' ORDER BY c.created_at DESC',params); rows=q.fetchall()
 for r in rows:
  r['image_url']='/uploads/'+r['image_path'] if r['image_path'] else None
  for k in ('created_at','updated_at'):
   if r.get(k) and hasattr(r[k],'isoformat'): r[k]=r[k].isoformat()
 q.close(); c.close(); return rows
@app.get('/api/complaints')
@jwt_required()
def complaints():
 current_user=user()
 is_admin=current_user['role']=='admin'
 include_archived=is_admin and request.args.get('include_archived')=='true'
 show_all=is_admin or request.args.get('all')=='true'
 if show_all:
  return jsonify(get_complaints(include_archived=include_archived))
 return jsonify(get_complaints('WHERE c.user_id=%s',(current_user['id'],)))
@app.patch('/api/admin/complaints/<code>')
@admin
def update(code):
 d=request.get_json() or {}; valid=['Submitted','Verified','Assigned','In Progress','Resolved','Rejected']
 if d.get('status') not in valid: return jsonify(error='Invalid status'),400
 c=db(); q=c.cursor(); q.execute('SELECT id,status,user_id FROM complaints WHERE complaint_code=%s',(code,)); row=q.fetchone()
 if not row: q.close(); c.close(); return jsonify(error='Not found'),404
 cid,old,uid=row
 q.execute('UPDATE complaints SET status=%s,resolution_remarks=%s,updated_at=CURRENT_TIMESTAMP WHERE id=%s',(d['status'],d.get('remarks'),cid))
 q.execute('INSERT INTO complaint_status_history(complaint_id,changed_by,old_status,new_status,remarks) VALUES(%s,%s,%s,%s,%s)',(cid,user()['id'],old,d['status'],d.get('remarks')))
 q.execute('INSERT INTO notifications(user_id,complaint_id,message) VALUES(%s,%s,%s)',(uid,cid,'Complaint '+code+' updated to '+d['status']))
 c.commit(); q.close(); c.close(); return jsonify(message='Updated')
def set_complaint_archived(code,archived):
 c=db(); q=c.cursor()
 q.execute('SELECT id FROM complaints WHERE complaint_code=%s',(code,)); row=q.fetchone()
 if not row: q.close(); c.close(); return jsonify(error='Not found'),404
 q.execute('UPDATE complaints SET is_archived=%s,updated_at=CURRENT_TIMESTAMP WHERE id=%s',(archived,row[0]))
 c.commit(); q.close(); c.close()
 return jsonify(message='Report archived' if archived else 'Report restored')
@app.delete('/api/admin/complaints/<code>')
@admin
def archive_complaint(code): return set_complaint_archived(code,True)
@app.post('/api/admin/complaints/<code>/restore')
@admin
def restore_complaint(code): return set_complaint_archived(code,False)
@app.get('/api/analytics')
@jwt_required()
def analytics():
 c=db(); q=c.cursor(dictionary=True)
 q.execute("SELECT COUNT(*) total,SUM(status='Resolved') resolved,SUM(status IN ('Submitted','Verified','Assigned')) pending,SUM(status='In Progress') in_progress FROM complaints WHERE is_archived=0"); totals=q.fetchone()
 q.execute('SELECT category,COUNT(*) count FROM complaints WHERE is_archived=0 GROUP BY category'); cats=q.fetchall()
 q.execute("SELECT DATE_FORMAT(created_at,'%Y-%m') month,COUNT(*) count FROM complaints WHERE is_archived=0 GROUP BY month ORDER BY month"); months=q.fetchall()
 q.close(); c.close(); return jsonify(totals=totals,categories=cats,monthly=months)
@app.get('/api/map/complaints')
@jwt_required()
def map_data():
 rows=get_complaints('WHERE c.latitude IS NOT NULL AND c.longitude IS NOT NULL')
 return jsonify([{'complaint_code':r['complaint_code'],'title':r['title'],'category':r['category'],'status':r['status'],'latitude':float(r['latitude']),'longitude':float(r['longitude'])} for r in rows])
@app.get('/api/complaints/<code>')
@jwt_required()
def complaint_detail(code):
 c=db(); q=c.cursor(dictionary=True)
 q.execute('SELECT c.*,u.full_name,d.name department_name FROM complaints c JOIN users u ON u.id=c.user_id LEFT JOIN departments d ON d.id=c.department_id WHERE c.complaint_code=%s',(code,))
 row=q.fetchone()
 if not row:
  q.close(); c.close(); return jsonify(error='Complaint not found'),404
 if row['is_archived'] and user()['role']!='admin':
  q.close(); c.close(); return jsonify(error='Complaint not found'),404
 q.execute('SELECT old_status,new_status,remarks,created_at FROM complaint_status_history WHERE complaint_id=%s ORDER BY created_at ASC',(row['id'],))
 history=q.fetchall()
 q.close(); c.close()
 if row.get('created_at') and hasattr(row['created_at'],'isoformat'): row['created_at']=row['created_at'].isoformat()
 if row.get('updated_at') and hasattr(row['updated_at'],'isoformat'): row['updated_at']=row['updated_at'].isoformat()
 row['image_url']='/uploads/'+row['image_path'] if row['image_path'] else None
 for item in history:
  if item.get('created_at') and hasattr(item['created_at'],'isoformat'): item['created_at']=item['created_at'].isoformat()
 return jsonify(complaint=row,history=history)
@app.get('/api/notifications')
@jwt_required()
def notifications():
 c=db(); q=c.cursor(dictionary=True)
 q.execute('SELECT id,complaint_id,message,is_read,created_at FROM notifications WHERE user_id=%s ORDER BY created_at DESC LIMIT 20',(user()['id'],))
 rows=q.fetchall()
 q.execute('SELECT COUNT(*) unread FROM notifications WHERE user_id=%s AND is_read=FALSE',(user()['id'],))
 unread=q.fetchone()['unread']
 q.close(); c.close()
 for r in rows:
  if r.get('created_at') and hasattr(r['created_at'],'isoformat'): r['created_at']=r['created_at'].isoformat()
 return jsonify(notifications=rows,unread=unread)
@app.patch('/api/notifications/read')
@jwt_required()
def read_notifications():
 c=db(); q=c.cursor(); q.execute('UPDATE notifications SET is_read=TRUE WHERE user_id=%s',(user()['id'],)); c.commit(); q.close(); c.close()
 return jsonify(message='Notifications marked as read')
@app.get('/uploads/<path:name>')
def uploads(name): return send_from_directory(UPLOAD,name)
if __name__=='__main__':
 app.run(host=os.getenv('HOST','0.0.0.0'),port=int(os.getenv('PORT','5000')),debug=os.getenv('FLASK_DEBUG','false').lower()=='true')
