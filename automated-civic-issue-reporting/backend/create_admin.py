import os
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash
from db import db
load_dotenv(); email=os.getenv('ADMIN_EMAIL'); password=os.getenv('ADMIN_PASSWORD')
if not email or not password or password.startswith('ChangeThis'): raise SystemExit('Set ADMIN_EMAIL and a strong ADMIN_PASSWORD in .env')
c=db(); q=c.cursor(); q.execute('SELECT id FROM users WHERE email=%s',(email,)); existing=q.fetchone()
if existing:
 q.execute("UPDATE users SET password_hash=%s,role='admin' WHERE id=%s",(generate_password_hash(password),existing[0]))
else:
 q.execute("INSERT INTO users(full_name,email,password_hash,role) VALUES('System Admin',%s,%s,'admin')",(email,generate_password_hash(password)))
c.commit(); q.close(); c.close(); print('Admin created')
